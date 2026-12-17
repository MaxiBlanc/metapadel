/**
 * Operaciones sobre bloqueos de horario (CU5): crear, modificar y eliminar.
 * Usan la misma técnica que los turnos (transacción + bloqueo de la fila de la cancha)
 * para que no se cuele una reserva mientras se carga el bloqueo.
 */
import "server-only";
import { and, asc, eq, gt, lt } from "drizzle-orm";
import { enTransaccion, type Tx } from "@/lib/db";
import { bloqueos, canchas, turnos, usuarios } from "@/lib/db/schema";
import { ErrorDeNegocio } from "@/lib/errores";
import { HORA_APERTURA, HORA_CIERRE, PASO_BLOQUEO_MINUTOS } from "@/lib/turnos/config";
import { aMinutos, esFechaValida, esHoraValida, hoy, normalizarHora } from "@/lib/turnos/horarios";

export type DatosBloqueo = {
  canchaId: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  motivo: string;
};

function validarDatos(d: DatosBloqueo) {
  if (!esFechaValida(d.fecha)) throw new ErrorDeNegocio("La fecha no es válida.");
  if (d.fecha < hoy()) throw new ErrorDeNegocio("No se puede bloquear una fecha pasada.");
  if (!esHoraValida(d.horaInicio) || !esHoraValida(d.horaFin)) {
    throw new ErrorDeNegocio("Completá la hora de inicio y de fin.");
  }
  if (aMinutos(d.horaFin) <= aMinutos(d.horaInicio)) {
    throw new ErrorDeNegocio("La hora de fin tiene que ser posterior a la de inicio.");
  }
  if (aMinutos(d.horaInicio) < aMinutos(HORA_APERTURA) || aMinutos(d.horaFin) > aMinutos(HORA_CIERRE)) {
    throw new ErrorDeNegocio(`El bloqueo tiene que estar entre las ${HORA_APERTURA} y las ${HORA_CIERRE}.`);
  }
  if (
    aMinutos(d.horaInicio) % PASO_BLOQUEO_MINUTOS !== 0 ||
    aMinutos(d.horaFin) % PASO_BLOQUEO_MINUTOS !== 0
  ) {
    throw new ErrorDeNegocio(`Los horarios van de a ${PASO_BLOQUEO_MINUTOS} minutos (ej. 14:00, 14:30).`);
  }
  if (!d.motivo) throw new ErrorDeNegocio("Indicá el motivo del bloqueo.");
}

/** Bloquea la fila de la cancha y verifica que no haya turnos vigentes en el rango. */
async function verificarSinTurnos(tx: Tx, d: DatosBloqueo) {
  const [cancha] = await tx
    .select({ id: canchas.id })
    .from(canchas)
    .where(eq(canchas.id, d.canchaId))
    .for("update");
  if (!cancha) throw new ErrorDeNegocio("La cancha elegida no existe.");

  const conflictos = await tx
    .select({ inicio: turnos.horaInicio, fin: turnos.horaFin, cliente: usuarios.nombre })
    .from(turnos)
    .leftJoin(usuarios, eq(usuarios.id, turnos.usuarioId))
    .where(
      and(
        eq(turnos.canchaId, d.canchaId),
        eq(turnos.fechaTurno, d.fecha),
        eq(turnos.estado, true),
        lt(turnos.horaInicio, d.horaFin),
        gt(turnos.horaFin, d.horaInicio),
      ),
    )
    .orderBy(asc(turnos.horaInicio));

  if (conflictos.length > 0) {
    const detalle = conflictos
      .map(
        (t) =>
          `${normalizarHora(t.inicio)} a ${normalizarHora(t.fin)} (${t.cliente ?? "sin cliente"})`,
      )
      .join(", ");
    throw new ErrorDeNegocio(
      `No se puede bloquear: se superpone con ${conflictos.length === 1 ? "el turno reservado" : "los turnos reservados"} de ${detalle}. Cancelá o mové ${conflictos.length === 1 ? "ese turno" : "esos turnos"} primero.`,
    );
  }
}

async function bloqueoEditable(tx: Tx, id: number) {
  const [actual] = await tx.select().from(bloqueos).where(eq(bloqueos.id, id));
  if (!actual) throw new ErrorDeNegocio("El bloqueo no existe.");
  if (actual.partidoId !== null || actual.torneoId !== null) {
    throw new ErrorDeNegocio("Este bloqueo pertenece a un torneo y se administra desde el torneo.");
  }
  return actual;
}

export async function crearBloqueo(d: DatosBloqueo) {
  validarDatos(d);
  await enTransaccion(async (tx) => {
    await verificarSinTurnos(tx, d);
    await tx.insert(bloqueos).values({
      canchaId: d.canchaId,
      fecha: d.fecha,
      horaInicio: d.horaInicio,
      horaFin: d.horaFin,
      motivo: d.motivo,
    });
  });
}

export async function modificarBloqueo(id: number, d: DatosBloqueo) {
  validarDatos(d);
  await enTransaccion(async (tx) => {
    await bloqueoEditable(tx, id);
    await verificarSinTurnos(tx, d);
    await tx
      .update(bloqueos)
      .set({
        canchaId: d.canchaId,
        fecha: d.fecha,
        horaInicio: d.horaInicio,
        horaFin: d.horaFin,
        motivo: d.motivo,
      })
      .where(eq(bloqueos.id, id));
  });
}

/** Cancelar un bloqueo = borrarlo: el horario vuelve a quedar disponible. */
export async function eliminarBloqueo(id: number) {
  await enTransaccion(async (tx) => {
    await bloqueoEditable(tx, id);
    await tx.delete(bloqueos).where(eq(bloqueos.id, id));
  });
}
