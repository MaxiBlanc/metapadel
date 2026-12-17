/** Textos y reglas de los torneos. */
import type { EstadoInscripcion, EstadoTorneo, FormatoTorneo } from "@/lib/db/schema";

export const NOMBRE_FORMATO: Record<FormatoTorneo, string> = {
  eliminacion_directa: "Eliminación directa",
  grupos_eliminacion: "Grupos + eliminación",
  americano: "Americano (8 jugadores)",
};

export const NOMBRE_ESTADO_TORNEO: Record<EstadoTorneo, string> = {
  inscripcion_abierta: "Inscripción abierta",
  inscripcion_cerrada: "Inscripción cerrada",
  fixture_generado: "Fixture generado",
  publicado: "Publicado",
  finalizado: "Finalizado",
};

export const NOMBRE_ESTADO_INSCRIPCION: Record<EstadoInscripcion, string> = {
  pendiente: "Pendiente",
  aceptada: "Aceptada",
  rechazada: "Rechazada",
};

/** Estados en los que el fixture se ve en la página pública (antes, solo se ven los datos del torneo). */
export const ESTADOS_CON_FIXTURE_PUBLICO: EstadoTorneo[] = ["publicado", "finalizado"];

/** Estados en los que todavía se pueden cambiar los datos y el formato del torneo. */
export const ESTADOS_ANTES_DEL_FIXTURE: EstadoTorneo[] = ["inscripcion_abierta", "inscripcion_cerrada"];

/** ¿Se anotan jugadores sueltos (americano) en vez de equipos? */
export function esIndividual(torneo: { formato: FormatoTorneo | null }): boolean {
  return torneo.formato === "americano";
}

export const MIN_JUGADORES_POR_EQUIPO = 2;
export const MAX_JUGADORES_POR_EQUIPO = 12;
export const MAX_EQUIPOS_POR_TORNEO = 64;

/** La web acepta solicitudes si la inscripción está abierta y la fecha del torneo no pasó. */
export function recibeSolicitudes(torneo: { estado: EstadoTorneo; fechaTorneo: string }, hoy: string): boolean {
  return torneo.estado === "inscripcion_abierta" && torneo.fechaTorneo >= hoy;
}
