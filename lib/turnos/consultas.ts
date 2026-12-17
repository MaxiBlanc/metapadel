/**
 * Consultas de lectura: canchas, disponibilidad de un día y agenda de varios días.
 */
import "server-only";
import { and, asc, between, eq, gte, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { bloqueos, canchas, type TipoCancha, turnos, usuarios } from "@/lib/db/schema";
import { franjasDelDia, normalizarHora, seSuperponen, yaPaso } from "./horarios";

export type Cancha = typeof canchas.$inferSelect;

export async function listarCanchas(): Promise<Cancha[]> {
  return db.select().from(canchas).orderBy(asc(canchas.id));
}

export async function buscarCanchaPorTipo(tipo: TipoCancha): Promise<Cancha | undefined> {
  const [cancha] = await db.select().from(canchas).where(eq(canchas.tipoCancha, tipo));
  return cancha;
}

// ---------------------------------------------------------------------------
// Disponibilidad de una cancha en un día (CU2)
// ---------------------------------------------------------------------------

export type EstadoFranja = "libre" | "ocupado" | "pasado";
export type FranjaConEstado = { inicio: string; fin: string; estado: EstadoFranja };

/**
 * Turnos posibles de la cancha en esa fecha, cada uno marcado como libre, ocupado
 * (por un turno vigente o un bloqueo) o pasado.
 * `excluirTurnoId` sirve al editar un turno: su propio horario no cuenta como ocupado.
 */
export async function obtenerDisponibilidad(
  cancha: Cancha,
  fecha: string,
  excluirTurnoId?: number,
): Promise<FranjaConEstado[]> {
  const [ocupados, bloqueados] = await Promise.all([
    db
      .select({ inicio: turnos.horaInicio, fin: turnos.horaFin })
      .from(turnos)
      .where(
        and(
          eq(turnos.canchaId, cancha.id),
          eq(turnos.fechaTurno, fecha),
          eq(turnos.estado, true), // los cancelados no ocupan
          excluirTurnoId ? ne(turnos.id, excluirTurnoId) : undefined,
        ),
      ),
    db
      .select({ inicio: bloqueos.horaInicio, fin: bloqueos.horaFin })
      .from(bloqueos)
      .where(and(eq(bloqueos.canchaId, cancha.id), eq(bloqueos.fecha, fecha))),
  ]);
  const rangosOcupados = [...ocupados, ...bloqueados];
  const ahora = new Date();

  return franjasDelDia(cancha.tipoCancha).map((franja) => {
    let estado: EstadoFranja = "libre";
    if (rangosOcupados.some((r) => seSuperponen(franja.inicio, franja.fin, r.inicio, r.fin))) {
      estado = "ocupado";
    } else if (yaPaso(fecha, franja.inicio, ahora)) {
      estado = "pasado";
    }
    return { ...franja, estado };
  });
}

// ---------------------------------------------------------------------------
// Agenda para el panel (CU3): turnos y bloqueos de un rango de fechas
// ---------------------------------------------------------------------------

export type TurnoAgenda = {
  id: number;
  canchaId: number;
  fecha: string;
  inicio: string;
  fin: string;
  vigente: boolean;
  cobroPendiente50: boolean;
  fechaCancelacion: Date | null;
  cliente: { nombre: string; telefono: string; gmail: string | null } | null;
};

export type BloqueoAgenda = {
  id: number;
  canchaId: number;
  fecha: string;
  inicio: string;
  fin: string;
  motivo: string;
  partidoId: number | null;
  /** Si es de un torneo, se administra desde la pantalla del torneo. */
  torneoId: number | null;
};

export async function obtenerAgenda(desde: string, hasta: string) {
  const [filasTurnos, filasBloqueos] = await Promise.all([
    db
      .select({ turno: turnos, cliente: usuarios })
      .from(turnos)
      .leftJoin(usuarios, eq(usuarios.id, turnos.usuarioId))
      .where(between(turnos.fechaTurno, desde, hasta))
      .orderBy(asc(turnos.fechaTurno), asc(turnos.horaInicio)),
    db
      .select()
      .from(bloqueos)
      .where(between(bloqueos.fecha, desde, hasta))
      .orderBy(asc(bloqueos.fecha), asc(bloqueos.horaInicio)),
  ]);

  const turnosAgenda: TurnoAgenda[] = filasTurnos.map(({ turno, cliente }) => ({
    id: turno.id,
    canchaId: turno.canchaId,
    fecha: turno.fechaTurno,
    inicio: normalizarHora(turno.horaInicio),
    fin: normalizarHora(turno.horaFin),
    vigente: turno.estado,
    cobroPendiente50: turno.cobroPendiente50,
    fechaCancelacion: turno.fechaCancelacion,
    cliente: cliente && {
      nombre: cliente.nombre,
      telefono: cliente.telefono,
      gmail: cliente.gmail,
    },
  }));

  const bloqueosAgenda: BloqueoAgenda[] = filasBloqueos.map(aBloqueoAgenda);
  return { turnos: turnosAgenda, bloqueos: bloqueosAgenda };
}

// ---------------------------------------------------------------------------
// Turnos y bloqueos individuales
// ---------------------------------------------------------------------------

export async function obtenerTurno(id: number) {
  const [fila] = await db
    .select({ turno: turnos, cliente: usuarios, cancha: canchas })
    .from(turnos)
    .innerJoin(canchas, eq(canchas.id, turnos.canchaId))
    .leftJoin(usuarios, eq(usuarios.id, turnos.usuarioId))
    .where(eq(turnos.id, id));
  return fila;
}

function aBloqueoAgenda(b: typeof bloqueos.$inferSelect): BloqueoAgenda {
  return {
    id: b.id,
    canchaId: b.canchaId,
    fecha: b.fecha,
    inicio: normalizarHora(b.horaInicio),
    fin: normalizarHora(b.horaFin),
    motivo: b.motivo,
    partidoId: b.partidoId,
    torneoId: b.torneoId,
  };
}

export async function obtenerBloqueo(id: number): Promise<BloqueoAgenda | undefined> {
  const [b] = await db.select().from(bloqueos).where(eq(bloqueos.id, id));
  return b && aBloqueoAgenda(b);
}

/** Bloqueos desde una fecha en adelante, para el listado del panel. */
export async function listarBloqueosDesde(fecha: string): Promise<BloqueoAgenda[]> {
  const filas = await db
    .select()
    .from(bloqueos)
    .where(gte(bloqueos.fecha, fecha))
    .orderBy(asc(bloqueos.fecha), asc(bloqueos.horaInicio));
  return filas.map(aBloqueoAgenda);
}
