/** Consultas de lectura de torneos (panel y página pública). */
import "server-only";
import { and, asc, desc, eq, gte, inArray, ne, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  avisos,
  bloqueos,
  canchas,
  equipos,
  inscripciones,
  jugadores,
  partidos,
  type FasePartido,
  type TipoCancha,
  torneos,
} from "@/lib/db/schema";
import { hoy, normalizarHora } from "@/lib/turnos/horarios";
import { ESTADOS_CON_FIXTURE_PUBLICO } from "./config";
import { etiquetasDePartidos } from "./fixture";

export type Torneo = typeof torneos.$inferSelect;

export type EquipoResumen = { id: number; nombre: string };

export type PartidoVista = {
  id: number;
  numero: number;
  etiqueta: string;
  fase: FasePartido;
  grupo: string | null;
  ronda: number | null;
  posicion: number | null;
  equipo1: EquipoResumen | null;
  equipo2: EquipoResumen | null;
  /** Solo en el americano: el compañero de cada lado. */
  companero1: EquipoResumen | null;
  companero2: EquipoResumen | null;
  games1: number | null;
  games2: number | null;
  fecha: string | null;
  hora: string | null;
  resultado: string | null;
  ganadorId: number | null;
  empate: boolean;
};

// ---------------------------------------------------------------------------
// Listados
// ---------------------------------------------------------------------------

export async function listarTorneos() {
  const filas = await db
    .select({ torneo: torneos, tipoCancha: canchas.tipoCancha })
    .from(torneos)
    .innerJoin(canchas, eq(canchas.id, torneos.canchaId))
    .orderBy(desc(torneos.fechaTorneo), desc(torneos.id));

  const conteos = filas.length
    ? await db
        .select({ torneoId: inscripciones.torneoId, estado: inscripciones.estado })
        .from(inscripciones)
        .where(inArray(inscripciones.torneoId, filas.map((f) => f.torneo.id)))
    : [];

  return filas.map(({ torneo, tipoCancha }) => {
    const propias = conteos.filter((c) => c.torneoId === torneo.id);
    return {
      ...torneo,
      tipoCancha,
      inscriptos: propias.filter((c) => c.estado !== "rechazada").length,
      aceptados: propias.filter((c) => c.estado === "aceptada").length,
      pendientes: propias.filter((c) => c.estado === "pendiente").length,
    };
  });
}

/** En la web se ven todos los torneos, salvo los que siguen con la inscripción abierta y ya pasó la fecha. */
const visibleEnLaWeb = () => or(ne(torneos.estado, "inscripcion_abierta"), gte(torneos.fechaTorneo, hoy()));

export async function listarTorneosPublicos() {
  return db
    .select({ torneo: torneos, tipoCancha: canchas.tipoCancha })
    .from(torneos)
    .innerJoin(canchas, eq(canchas.id, torneos.canchaId))
    .where(visibleEnLaWeb())
    .orderBy(desc(torneos.fechaTorneo));
}

// ---------------------------------------------------------------------------
// Detalle
// ---------------------------------------------------------------------------

/** Partidos del torneo con los nombres de los equipos y la etiqueta de cada uno. */
export async function obtenerPartidos(torneoId: number): Promise<PartidoVista[]> {
  const filas = await db
    .select()
    .from(partidos)
    .where(eq(partidos.torneoId, torneoId))
    .orderBy(asc(partidos.numero));

  const ids = [...new Set(filas.flatMap((p) => [p.equipo1Id, p.equipo2Id, p.companero1Id, p.companero2Id]).filter((x) => x !== null))];
  const nombres = new Map(
    ids.length
      ? (await db.select({ id: equipos.id, nombre: equipos.nombreEquipo }).from(equipos).where(inArray(equipos.id, ids))).map(
          (e) => [e.id, e.nombre] as const,
        )
      : [],
  );
  const equipo = (id: number | null) => (id === null ? null : { id, nombre: nombres.get(id) ?? "?" });
  const etiquetas = etiquetasDePartidos(filas);

  return filas.map((p) => ({
    id: p.id,
    numero: p.numero,
    etiqueta: etiquetas.get(p.id) ?? "",
    fase: p.fase,
    grupo: p.grupo,
    ronda: p.ronda,
    posicion: p.posicion,
    equipo1: equipo(p.equipo1Id),
    equipo2: equipo(p.equipo2Id),
    companero1: equipo(p.companero1Id),
    companero2: equipo(p.companero2Id),
    games1: p.games1,
    games2: p.games2,
    fecha: p.fechaPartido,
    hora: p.horaPartido ? normalizarHora(p.horaPartido) : null,
    resultado: p.resultado,
    ganadorId: p.ganadorId,
    empate: p.empate,
  }));
}

export type InscripcionVista = {
  id: number;
  estado: "pendiente" | "aceptada" | "rechazada";
  fechaInscripcion: Date;
  equipo: {
    id: number;
    nombre: string;
    telefono: string;
    categoria: string;
    jugadores: { dni: string; nombre: string }[];
  };
};

async function obtenerInscripciones(torneoId: number): Promise<InscripcionVista[]> {
  const filas = await db
    .select({ inscripcion: inscripciones, equipo: equipos })
    .from(inscripciones)
    .innerJoin(equipos, eq(equipos.id, inscripciones.equipoId))
    .where(eq(inscripciones.torneoId, torneoId))
    .orderBy(asc(inscripciones.fechaInscripcion));

  const listaJugadores = filas.length
    ? await db
        .select()
        .from(jugadores)
        .where(inArray(jugadores.equipoId, filas.map((f) => f.equipo.id)))
        .orderBy(asc(jugadores.id))
    : [];

  return filas.map(({ inscripcion, equipo }) => ({
    id: inscripcion.id,
    estado: inscripcion.estado,
    fechaInscripcion: inscripcion.fechaInscripcion,
    equipo: {
      id: equipo.id,
      nombre: equipo.nombreEquipo,
      telefono: equipo.telefono,
      categoria: equipo.categoria,
      jugadores: listaJugadores
        .filter((j) => j.equipoId === equipo.id)
        .map((j) => ({ dni: j.dni, nombre: j.nombre })),
    },
  }));
}

async function obtenerTorneoConCancha(id: number) {
  // Una dirección como /admin/torneos/abc no tiene un id válido: se trata como "no existe".
  if (!Number.isSafeInteger(id)) return undefined;
  const [fila] = await db
    .select({ torneo: torneos, tipoCancha: canchas.tipoCancha })
    .from(torneos)
    .innerJoin(canchas, eq(canchas.id, torneos.canchaId))
    .where(eq(torneos.id, id));
  return fila;
}

export type HorarioTorneo = { id: number; fecha: string; inicio: string; fin: string; deUnPartido: boolean };

/** Horarios de cancha bloqueados para el torneo, en orden cronológico. */
async function obtenerHorariosDelTorneo(torneoId: number): Promise<HorarioTorneo[]> {
  const filas = await db
    .select()
    .from(bloqueos)
    .where(eq(bloqueos.torneoId, torneoId))
    .orderBy(asc(bloqueos.fecha), asc(bloqueos.horaInicio));
  return filas.map((b) => ({
    id: b.id,
    fecha: b.fecha,
    inicio: normalizarHora(b.horaInicio),
    fin: normalizarHora(b.horaFin),
    deUnPartido: b.partidoId !== null,
  }));
}

/**
 * Resumen para la web: los horarios seguidos del mismo día se juntan en una franja.
 * Ej.: 14:00–15:30 y 15:30–17:00 → "14:00 a 17:00".
 */
export function resumirHorarios(lista: HorarioTorneo[]): { fecha: string; inicio: string; fin: string }[] {
  const resumen: { fecha: string; inicio: string; fin: string }[] = [];
  for (const h of lista) {
    const ultimo = resumen.at(-1);
    if (ultimo && ultimo.fecha === h.fecha && ultimo.fin === h.inicio) ultimo.fin = h.fin;
    else resumen.push({ fecha: h.fecha, inicio: h.inicio, fin: h.fin });
  }
  return resumen;
}

/** Todo lo que necesita la pantalla del torneo en el panel. */
export async function obtenerTorneoAdmin(id: number) {
  const fila = await obtenerTorneoConCancha(id);
  if (!fila) return undefined;
  const [lista, listaPartidos, [aviso], horarios] = await Promise.all([
    obtenerInscripciones(id),
    obtenerPartidos(id),
    db.select().from(avisos).where(eq(avisos.torneoId, id)),
    obtenerHorariosDelTorneo(id),
  ]);
  return {
    torneo: fila.torneo,
    tipoCancha: fila.tipoCancha as TipoCancha,
    inscripciones: lista,
    partidos: listaPartidos,
    aviso,
    horarios,
  };
}

/**
 * Torneo para la página pública. El fixture solo se incluye si ya se publicó, y de los
 * equipos aceptados se muestra únicamente el nombre (nunca teléfonos ni DNI).
 */
export async function obtenerTorneoPublico(id: number) {
  if (!Number.isSafeInteger(id)) return undefined;
  const [fila] = await db
    .select({ torneo: torneos, tipoCancha: canchas.tipoCancha })
    .from(torneos)
    .innerJoin(canchas, eq(canchas.id, torneos.canchaId))
    .where(and(eq(torneos.id, id), visibleEnLaWeb()));
  if (!fila) return undefined;
  const fixturePublicado = ESTADOS_CON_FIXTURE_PUBLICO.includes(fila.torneo.estado);
  const [listaPartidos, equiposAceptados, horarios] = await Promise.all([
    fixturePublicado ? obtenerPartidos(id) : [],
    db
      .select({ id: equipos.id, nombre: equipos.nombreEquipo })
      .from(inscripciones)
      .innerJoin(equipos, eq(equipos.id, inscripciones.equipoId))
      .where(and(eq(inscripciones.torneoId, id), eq(inscripciones.estado, "aceptada")))
      .orderBy(asc(equipos.nombreEquipo)),
    fixturePublicado ? obtenerHorariosDelTorneo(id) : [],
  ]);
  return {
    torneo: fila.torneo,
    tipoCancha: fila.tipoCancha as TipoCancha,
    fixturePublicado,
    partidos: listaPartidos,
    equiposAceptados,
    /** Días y horarios en que se juega, con los horarios seguidos juntos. */
    horarios: resumirHorarios(horarios),
  };
}
