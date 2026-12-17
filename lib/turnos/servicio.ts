/**
 * Operaciones que modifican turnos (reservar, modificar, cancelar).
 *
 * CÓMO SE EVITA LA DOBLE RESERVA (condición de carrera)
 * Cada operación corre dentro de una transacción que:
 *   1. Bloquea la fila de la cancha (SELECT ... FOR UPDATE). Si otra persona está
 *      reservando en la misma cancha en ese mismo instante, esta transacción espera a que
 *      la otra termine.
 *   2. Recién entonces vuelve a verificar que el horario siga libre (ya viendo lo que la
 *      otra transacción haya guardado) y, si lo tomaron, aborta con un error claro.
 *   3. Inserta/actualiza el turno.
 * Además, el índice único "turnos_sin_doble_reserva_idx" de la base actúa como última red
 * de seguridad.
 */
import "server-only";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { enTransaccion, type Tx } from "@/lib/db";
import { bloqueos, canchas, movimientosFinancieros, turnos, usuarios } from "@/lib/db/schema";
import { ErrorDeNegocio, esViolacionUnica } from "@/lib/errores";
import { registrarAvisoNuevaReserva } from "@/lib/notificaciones/servicio";
import {
  HORAS_MINIMAS_CANCELACION_SIN_CARGO,
  MAX_DIAS_ANTICIPACION_PUBLICA,
  NOMBRE_CANCHA,
} from "./config";
import {
  buscarFranja,
  descripcionIngresoTurno,
  diferenciaDias,
  esFechaValida,
  type Franja,
  hoy,
  momento,
  yaPaso,
} from "./horarios";
import type { DatosCliente } from "./validacion";

type Cancha = typeof canchas.$inferSelect;

/** El ingreso que generó el sistema al reservar el turno (no los movimientos cargados a mano). */
function ingresoAutomaticoDe(turnoId: number) {
  return and(eq(movimientosFinancieros.turnoId, turnoId), eq(movimientosFinancieros.automatico, true));
}

export type ResumenTurno = {
  id: number;
  cancha: string;
  fecha: string;
  inicio: string;
  fin: string;
  precio: number;
  cliente: string;
};

// ---------------------------------------------------------------------------
// Helpers usados dentro de las transacciones
// ---------------------------------------------------------------------------

/** Paso 1: trae la cancha y bloquea su fila hasta el fin de la transacción. */
export async function bloquearCancha(tx: Tx, canchaId: number) {
  const [cancha] = await tx
    .select()
    .from(canchas)
    .where(eq(canchas.id, canchaId))
    .for("update");
  if (!cancha) throw new ErrorDeNegocio("La cancha elegida no existe.");
  return cancha;
}

/**
 * ¿Con qué se pisa el rango [inicio, fin) de esa cancha y fecha? Devuelve "turno", "bloqueo"
 * o null si está libre. La usan también los torneos al programar partidos.
 */
export async function buscarConflicto(
  tx: Tx,
  canchaId: number,
  fecha: string,
  inicio: string,
  fin: string,
  excluirTurnoId?: number,
): Promise<"turno" | "bloqueo" | null> {
  const [turnoEnConflicto] = await tx
    .select({ id: turnos.id })
    .from(turnos)
    .where(
      and(
        eq(turnos.canchaId, canchaId),
        eq(turnos.fechaTurno, fecha),
        eq(turnos.estado, true),
        lt(turnos.horaInicio, fin),
        gt(turnos.horaFin, inicio),
        excluirTurnoId ? ne(turnos.id, excluirTurnoId) : undefined,
      ),
    )
    .limit(1);
  if (turnoEnConflicto) return "turno";

  const [bloqueo] = await tx
    .select({ motivo: bloqueos.motivo })
    .from(bloqueos)
    .where(
      and(
        eq(bloqueos.canchaId, canchaId),
        eq(bloqueos.fecha, fecha),
        lt(bloqueos.horaInicio, fin),
        gt(bloqueos.horaFin, inicio),
      ),
    )
    .limit(1);
  return bloqueo ? "bloqueo" : null;
}

/** Paso 2: verifica que [inicio, fin) no se pise con turnos vigentes ni bloqueos. */
async function verificarHorarioLibre(
  tx: Tx,
  canchaId: number,
  fecha: string,
  inicio: string,
  fin: string,
  excluirTurnoId?: number,
) {
  const conflicto = await buscarConflicto(tx, canchaId, fecha, inicio, fin, excluirTurnoId);
  if (conflicto === "turno") {
    throw new ErrorDeNegocio(
      `El horario de las ${inicio} ya fue reservado por otra persona. Elegí otro horario.`,
    );
  }
  if (conflicto === "bloqueo") {
    throw new ErrorDeNegocio(`El horario de las ${inicio} no está disponible. Elegí otro horario.`);
  }
}

/** Crea el cliente o, si el gmail ya existe, lo reutiliza actualizando nombre y teléfono. */
/**
 * Crea el turno y su ingreso automático. La usan la reserva común y los turnos fijos
 * (estos guardan además el fijo y registran el ingreso en la fecha del turno).
 */
export async function insertarTurno(
  tx: Tx,
  d: {
    cancha: Cancha;
    fecha: string;
    franja: Franja;
    usuarioId: number;
    nombreCliente: string;
    fijoId?: number;
  },
) {
  const [turno] = await tx
    .insert(turnos)
    .values({
      canchaId: d.cancha.id,
      usuarioId: d.usuarioId,
      fechaTurno: d.fecha,
      horaInicio: d.franja.inicio,
      horaFin: d.franja.fin,
      precio: d.cancha.precioTurno,
      estado: true,
      fijoId: d.fijoId,
    })
    .returning({ id: turnos.id, precio: turnos.precio })
    .catch(errorDobleReserva);

  // Ingreso automático por el valor del turno (no se cobra online: queda registrado).
  await tx.insert(movimientosFinancieros).values({
    tipo: "ingreso",
    automatico: true,
    monto: turno.precio,
    descripcion: descripcionIngresoTurno(d.cancha.tipoCancha, d.fecha, d.franja.inicio, d.nombreCliente),
    turnoId: turno.id,
    // Un turno fijo genera muchas semanas por adelantado: cada ingreso va en el día que se juega.
    ...(d.fijoId !== undefined && { fecha: momento(d.fecha, d.franja.inicio) }),
  });
  return turno;
}

export async function guardarCliente(tx: Tx, cliente: DatosCliente): Promise<number> {
  const [usuario] = await tx
    .insert(usuarios)
    .values(cliente)
    .onConflictDoUpdate({
      target: usuarios.gmail,
      set: { nombre: cliente.nombre, telefono: cliente.telefono },
    })
    .returning({ id: usuarios.id });
  return usuario.id;
}

/** Validaciones de fecha/hora que no necesitan la base de datos. */
function validarFechaYHorario(fecha: string, hora: string, origen: "publico" | "admin") {
  if (!esFechaValida(fecha)) throw new ErrorDeNegocio("La fecha no es válida.");
  if (fecha < hoy() || yaPaso(fecha, hora)) {
    throw new ErrorDeNegocio("Ese horario ya pasó. Elegí un horario futuro.");
  }
  if (origen === "publico" && diferenciaDias(hoy(), fecha) > MAX_DIAS_ANTICIPACION_PUBLICA) {
    throw new ErrorDeNegocio(
      `Se puede reservar con hasta ${MAX_DIAS_ANTICIPACION_PUBLICA} días de anticipación.`,
    );
  }
}

function errorDobleReserva(error: unknown): never {
  if (esViolacionUnica(error, "turnos_sin_doble_reserva_idx")) {
    throw new ErrorDeNegocio("Ese horario ya fue reservado por otra persona. Elegí otro horario.");
  }
  throw error;
}

// ---------------------------------------------------------------------------
// CU1 / CU4a - Reservar (o cargar) un turno
// ---------------------------------------------------------------------------

export async function reservarTurno(input: {
  canchaId: number;
  fecha: string;
  horaInicio: string;
  cliente: DatosCliente;
  origen: "publico" | "admin";
}): Promise<ResumenTurno> {
  validarFechaYHorario(input.fecha, input.horaInicio, input.origen);

  return enTransaccion(async (tx) => {
    const cancha = await bloquearCancha(tx, input.canchaId);
    const franja = buscarFranja(cancha.tipoCancha, input.horaInicio);
    if (!franja) throw new ErrorDeNegocio("El horario elegido no es un turno válido.");

    await verificarHorarioLibre(tx, cancha.id, input.fecha, franja.inicio, franja.fin);
    const usuarioId = await guardarCliente(tx, input.cliente);

    const turno = await insertarTurno(tx, {
      cancha,
      fecha: input.fecha,
      franja,
      usuarioId,
      nombreCliente: input.cliente.nombre,
    });

    // CU9: el aviso al admin queda registrado junto con la reserva; se envía después.
    await registrarAvisoNuevaReserva(tx, turno.id);

    return {
      id: turno.id,
      cancha: NOMBRE_CANCHA[cancha.tipoCancha],
      fecha: input.fecha,
      inicio: franja.inicio,
      fin: franja.fin,
      precio: turno.precio,
      cliente: input.cliente.nombre,
    };
  });
}

// ---------------------------------------------------------------------------
// CU4b - Modificar un turno (día, horario y/o datos del cliente)
// ---------------------------------------------------------------------------

export async function modificarTurno(
  turnoId: number,
  input: { fecha: string; horaInicio: string; cliente: DatosCliente },
): Promise<void> {
  validarFechaYHorario(input.fecha, input.horaInicio, "admin");

  await enTransaccion(async (tx) => {
    const [actual] = await tx.select().from(turnos).where(eq(turnos.id, turnoId));
    if (!actual) throw new ErrorDeNegocio("El turno no existe.");
    if (!actual.estado) throw new ErrorDeNegocio("No se puede modificar un turno cancelado.");
    if (yaPaso(actual.fechaTurno, actual.horaInicio)) {
      throw new ErrorDeNegocio("No se puede modificar un turno que ya ocurrió.");
    }

    const cancha = await bloquearCancha(tx, actual.canchaId);
    const franja = buscarFranja(cancha.tipoCancha, input.horaInicio);
    if (!franja) throw new ErrorDeNegocio("El horario elegido no es un turno válido.");

    await verificarHorarioLibre(tx, cancha.id, input.fecha, franja.inicio, franja.fin, turnoId);
    const usuarioId = await guardarCliente(tx, input.cliente);

    await tx
      .update(turnos)
      .set({ fechaTurno: input.fecha, horaInicio: franja.inicio, horaFin: franja.fin, usuarioId })
      .where(eq(turnos.id, turnoId))
      .catch(errorDobleReserva);

    // El ingreso asociado se mantiene, con la descripción actualizada.
    await tx
      .update(movimientosFinancieros)
      .set({
        descripcion: descripcionIngresoTurno(
          cancha.tipoCancha,
          input.fecha,
          franja.inicio,
          input.cliente.nombre,
        ),
      })
      .where(ingresoAutomaticoDe(turnoId));
  });
}

// ---------------------------------------------------------------------------
// CU4c / CU4d - Cancelar un turno
// ---------------------------------------------------------------------------

/** ¿Faltan menos de 24hs para el turno? (cancelación tardía) */
export function esCancelacionTardia(fecha: string, horaInicio: string, ahora = new Date()) {
  const horasRestantes = (momento(fecha, horaInicio).getTime() - ahora.getTime()) / 3_600_000;
  return horasRestantes < HORAS_MINIMAS_CANCELACION_SIN_CARGO;
}

export async function cancelarTurno(turnoId: number): Promise<{ tardia: boolean }> {
  return enTransaccion(async (tx) => {
    const [turno] = await tx.select().from(turnos).where(eq(turnos.id, turnoId)).for("update");
    if (!turno) throw new ErrorDeNegocio("El turno no existe.");
    if (!turno.estado) throw new ErrorDeNegocio("El turno ya estaba cancelado.");

    const ahora = new Date();
    if (yaPaso(turno.fechaTurno, turno.horaInicio, ahora)) {
      throw new ErrorDeNegocio("No se puede cancelar un turno que ya ocurrió.");
    }
    const tardia = esCancelacionTardia(turno.fechaTurno, turno.horaInicio, ahora);

    // No se borra el turno: se marca como cancelado y el horario queda libre.
    await tx
      .update(turnos)
      .set({ estado: false, fechaCancelacion: ahora, cobroPendiente50: tardia })
      .where(eq(turnos.id, turnoId));

    const [ingreso] = await tx
      .select()
      .from(movimientosFinancieros)
      .where(ingresoAutomaticoDe(turnoId));

    if (ingreso) {
      if (tardia) {
        // Corresponde cobrar el 50%: el ingreso queda por la mitad.
        await tx
          .update(movimientosFinancieros)
          .set({
            monto: Math.round(ingreso.monto / 2),
            descripcion: `Cancelación tardía (50%) - ${ingreso.descripcion}`,
          })
          .where(eq(movimientosFinancieros.id, ingreso.id));
      } else {
        // Cancelado a tiempo: no corresponde cobrar nada.
        await tx.delete(movimientosFinancieros).where(eq(movimientosFinancieros.id, ingreso.id));
      }
    }
    return { tardia };
  });
}
