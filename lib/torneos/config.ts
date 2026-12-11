/** Textos y reglas de los torneos. */
import type { EstadoInscripcion, EstadoTorneo, FormatoTorneo } from "@/lib/db/schema";

export const NOMBRE_FORMATO: Record<FormatoTorneo, string> = {
  eliminacion_directa: "Eliminación directa",
  grupos_eliminacion: "Grupos + eliminación",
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

/** Estados en los que el torneo se ve en la página pública. */
export const ESTADOS_PUBLICOS: EstadoTorneo[] = ["publicado", "finalizado"];

/** Estados en los que todavía se pueden cambiar los datos y el formato del torneo. */
export const ESTADOS_ANTES_DEL_FIXTURE: EstadoTorneo[] = ["inscripcion_abierta", "inscripcion_cerrada"];

export const MIN_JUGADORES_POR_EQUIPO = 2;
export const MAX_JUGADORES_POR_EQUIPO = 12;
export const MAX_EQUIPOS_POR_TORNEO = 64;
