/**
 * Turnos y bloqueos fijos: se repiten todas las semanas (ej. "martes de 11:00 a 12:30"), sin
 * fecha de fin, hasta que el admin los elimina.
 *
 * CÓMO FUNCIONA
 * Cada semana es un turno o un bloqueo común (con fijoId), así la agenda, la disponibilidad,
 * los recordatorios y las finanzas funcionan igual que siempre. Las semanas se crean por
 * adelantado, hasta VENTANA_DIAS días desde hoy: al cargar el fijo y después cada vez que
 * corre el cron (/api/recordatorios), que va sumando las semanas nuevas.
 *
 * Si una semana el horario ya está ocupado (otro turno, un bloqueo o un torneo), esa semana
 * se saltea y se informa.
 */
import "server-only";
import { and, eq, gte, inArray, isNull, lt, or } from "drizzle-orm";
import { db, enTransaccion, type Tx } from "@/lib/db";
import { bloqueos, fijos, movimientosFinancieros, turnos, usuarios, type TipoFijo } from "@/lib/db/schema";
import { ErrorDeNegocio } from "@/lib/errores";
import { HORA_APERTURA, HORA_CIERRE, MAX_DIAS_ANTICIPACION_PUBLICA, PASO_BLOQUEO_MINUTOS } from "@/lib/turnos/config";
import { aMinutos, buscarFranja, esFechaValida, esHoraValida, hoy, sumarDias, yaPaso } from "@/lib/turnos/horarios";
import { bloquearCancha, buscarConflicto, guardarCliente, insertarTurno } from "@/lib/turnos/servicio";
import type { DatosCliente } from "@/lib/turnos/validacion";

/**
 * Hasta cuántos días adelante se crean las semanas: lo mismo que puede reservar un cliente
 * desde la web, así el horario fijo ya figura ocupado antes de que alguien lo pueda pedir.
 */
export const VENTANA_DIAS = MAX_DIAS_ANTICIPACION_PUBLICA;

export type DatosFijo = {
  tipo: TipoFijo;
  canchaId: number;
  /** 0 = domingo ... 6 = sábado */
  diaSemana: number;
  horaInicio: string;
  /** Solo bloqueo: en un turno, el fin lo da la duración del turno de la cancha. */
  horaFin?: string;
  desde: string;
  /** Solo turno */
  cliente?: DatosCliente;
  /** Solo bloqueo */
  motivo?: string;
};

export type ResultadoFijo = { creadas: number; salteadas: string[] };

type Fijo = typeof fijos.$inferSelect;

/** Día de la semana de una fecha "YYYY-MM-DD" (0 = domingo). */
export function diaDeLaFecha(fecha: string): number {
  return new Date(`${fecha}T00:00:00Z`).getUTCDay();
}

/** Las fechas de ese día de la semana entre `desde` y `hasta` (incluidas). */
export function fechasDelDia(diaSemana: number, desde: string, hasta: string): string[] {
  const fechas: string[] = [];
  let fecha = sumarDias(desde, (diaSemana - diaDeLaFecha(desde) + 7) % 7);
  while (fecha <= hasta) {
    fechas.push(fecha);
    fecha = sumarDias(fecha, 7);
  }
  return fechas;
}

function validarBloqueo(inicio: string, fin: string) {
  if (!esHoraValida(inicio) || !esHoraValida(fin)) throw new ErrorDeNegocio("Completá la hora de inicio y de fin.");
  if (aMinutos(fin) <= aMinutos(inicio)) throw new ErrorDeNegocio("La hora de fin tiene que ser posterior a la de inicio.");
  if (aMinutos(inicio) < aMinutos(HORA_APERTURA) || aMinutos(fin) > aMinutos(HORA_CIERRE)) {
    throw new ErrorDeNegocio(`El bloqueo tiene que estar entre las ${HORA_APERTURA} y las ${HORA_CIERRE}.`);
  }
  if (aMinutos(inicio) % PASO_BLOQUEO_MINUTOS !== 0 || aMinutos(fin) % PASO_BLOQUEO_MINUTOS !== 0) {
    throw new ErrorDeNegocio(`Los horarios van de a ${PASO_BLOQUEO_MINUTOS} minutos (ej. 14:00, 14:30).`);
  }
}

/**
 * Crea las semanas que faltan del fijo, hasta `hasta`. Las que chocan con algo ya cargado
 * (o que ya pasaron) se saltean. Se llama dentro de una transacción con la cancha bloqueada.
 */
async function crearSemanas(tx: Tx, fijo: Fijo, hasta: string): Promise<ResultadoFijo> {
  const cancha = await bloquearCancha(tx, fijo.canchaId);
  const inicio = fijo.horaInicio.slice(0, 5);
  const fin = fijo.horaFin.slice(0, 5);
  const primera = [fijo.desde, fijo.generadoHasta ? sumarDias(fijo.generadoHasta, 1) : fijo.desde, hoy()].sort().at(-1)!;
  const resultado: ResultadoFijo = { creadas: 0, salteadas: [] };

  let cliente: { id: number; nombre: string } | undefined;
  if (fijo.tipo === "turno") {
    const [u] = fijo.usuarioId === null ? [] : await tx.select().from(usuarios).where(eq(usuarios.id, fijo.usuarioId));
    if (!u) throw new ErrorDeNegocio("El cliente del turno fijo ya no existe.");
    cliente = { id: u.id, nombre: u.nombre };
  }

  for (const fecha of fechasDelDia(fijo.diaSemana, primera, hasta)) {
    if (yaPaso(fecha, inicio)) continue;
    if (await buscarConflicto(tx, cancha.id, fecha, inicio, fin)) {
      resultado.salteadas.push(fecha);
      continue;
    }
    if (fijo.tipo === "turno") {
      const franja = buscarFranja(cancha.tipoCancha, inicio)!;
      await insertarTurno(tx, { cancha, fecha, franja, usuarioId: cliente!.id, nombreCliente: cliente!.nombre, fijoId: fijo.id });
    } else {
      await tx.insert(bloqueos).values({
        canchaId: cancha.id,
        fecha,
        horaInicio: inicio,
        horaFin: fin,
        motivo: fijo.motivo!,
        fijoId: fijo.id,
      });
    }
    resultado.creadas++;
  }
  if (!fijo.generadoHasta || hasta > fijo.generadoHasta) {
    await tx.update(fijos).set({ generadoHasta: hasta }).where(eq(fijos.id, fijo.id));
  }
  return resultado;
}

/** Cargar un turno o bloqueo fijo y crear sus semanas de los próximos VENTANA_DIAS días. */
export async function crearFijo(d: DatosFijo): Promise<ResultadoFijo & { id: number }> {
  if (!Number.isInteger(d.diaSemana) || d.diaSemana < 0 || d.diaSemana > 6) throw new ErrorDeNegocio("Elegí el día de la semana.");
  if (!esFechaValida(d.desde)) throw new ErrorDeNegocio("La fecha de inicio no es válida.");
  if (d.desde < hoy()) throw new ErrorDeNegocio("La fecha de inicio no puede ser pasada.");
  if (d.tipo === "bloqueo") {
    validarBloqueo(d.horaInicio, d.horaFin ?? "");
    if (!d.motivo) throw new ErrorDeNegocio("Indicá el motivo del bloqueo.");
  } else if (!d.cliente) {
    throw new ErrorDeNegocio("Completá los datos del cliente.");
  }

  return enTransaccion(async (tx) => {
    const cancha = await bloquearCancha(tx, d.canchaId);
    let horaFin = d.horaFin ?? "";
    let usuarioId: number | null = null;
    if (d.tipo === "turno") {
      const franja = buscarFranja(cancha.tipoCancha, d.horaInicio);
      if (!franja) throw new ErrorDeNegocio("El horario elegido no es un turno válido para esa cancha.");
      horaFin = franja.fin;
      usuarioId = await guardarCliente(tx, d.cliente!);
    }
    const [fijo] = await tx
      .insert(fijos)
      .values({
        tipo: d.tipo,
        canchaId: cancha.id,
        diaSemana: d.diaSemana,
        horaInicio: d.horaInicio,
        horaFin,
        usuarioId,
        motivo: d.tipo === "bloqueo" ? d.motivo! : null,
        desde: d.desde,
      })
      .returning();
    const resultado = await crearSemanas(tx, fijo, sumarDias(hoy(), VENTANA_DIAS));
    if (resultado.creadas === 0 && resultado.salteadas.length > 0) {
      throw new ErrorDeNegocio("Ese horario está ocupado en todas las semanas de los próximos dos meses. No se guardó el fijo.");
    }
    return { id: fijo.id, ...resultado };
  });
}

/**
 * Suma las semanas nuevas de todos los fijos activos (las que entran en la ventana desde la
 * última vez). La llama el cron: se puede llamar las veces que sea, no duplica nada.
 */
export async function extenderFijos(): Promise<{ fijos: number; creadas: number; salteadas: number }> {
  const hasta = sumarDias(hoy(), VENTANA_DIAS);
  const pendientes = await db
    .select({ id: fijos.id })
    .from(fijos)
    .where(and(eq(fijos.activo, true), or(lt(fijos.generadoHasta, hasta), isNull(fijos.generadoHasta))));
  const total = { fijos: 0, creadas: 0, salteadas: 0 };
  for (const { id } of pendientes) {
    try {
      const r = await enTransaccion(async (tx) => {
        const [fijo] = await tx.select().from(fijos).where(eq(fijos.id, id)).for("update");
        if (!fijo?.activo) return { creadas: 0, salteadas: [] };
        return crearSemanas(tx, fijo, hasta);
      });
      total.fijos++;
      total.creadas += r.creadas;
      total.salteadas += r.salteadas.length;
    } catch (error) {
      // Un fijo con problemas no frena a los demás.
      console.error(`[fijos] No se pudo extender el fijo ${id}:`, error);
    }
  }
  return total;
}

/**
 * Eliminar un fijo: no se crean más semanas y se borran las que todavía no pasaron (los
 * turnos se cancelan sin cargo y se quita su ingreso). Las semanas ya jugadas quedan.
 */
export async function eliminarFijo(id: number): Promise<{ canceladas: number }> {
  return enTransaccion(async (tx) => {
    const [fijo] = await tx.select().from(fijos).where(eq(fijos.id, id)).for("update");
    if (!fijo || !fijo.activo) throw new ErrorDeNegocio("El fijo no existe o ya fue eliminado.");
    await tx.update(fijos).set({ activo: false }).where(eq(fijos.id, id));

    const ahora = new Date();
    if (fijo.tipo === "turno") {
      const futuros = (
        await tx
          .select()
          .from(turnos)
          .where(and(eq(turnos.fijoId, id), eq(turnos.estado, true), gte(turnos.fechaTurno, hoy())))
      ).filter((t) => !yaPaso(t.fechaTurno, t.horaInicio, ahora));
      if (futuros.length === 0) return { canceladas: 0 };
      const idsTurnos = futuros.map((t) => t.id);
      await tx.update(turnos).set({ estado: false, fechaCancelacion: ahora }).where(inArray(turnos.id, idsTurnos));
      await tx
        .delete(movimientosFinancieros)
        .where(and(inArray(movimientosFinancieros.turnoId, idsTurnos), eq(movimientosFinancieros.automatico, true)));
      return { canceladas: futuros.length };
    }
    const futuros = (
      await tx.select().from(bloqueos).where(and(eq(bloqueos.fijoId, id), gte(bloqueos.fecha, hoy())))
    ).filter((b) => !yaPaso(b.fecha, b.horaInicio, ahora));
    if (futuros.length > 0) await tx.delete(bloqueos).where(inArray(bloqueos.id, futuros.map((b) => b.id)));
    return { canceladas: futuros.length };
  });
}
