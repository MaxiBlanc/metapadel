/**
 * Reglas de negocio de los turnos. Si cambia algo del funcionamiento de las canchas,
 * este es el único archivo que hay que tocar.
 */
import type { TipoCancha } from "@/lib/db/schema";

/** Horario de funcionamiento de ambas canchas, todos los días. */
export const HORA_APERTURA = "11:00";
export const HORA_CIERRE = "23:00";

/** Duración fija de cada turno, en minutos, según la cancha. */
export const DURACION_TURNO_MINUTOS: Record<TipoCancha, number> = {
  padel: 90, // 11:00, 12:30, 14:00 ... 21:30
  futbol: 60, // 11:00, 12:00, 13:00 ... 22:00
};

/** Hasta cuántos días adelante puede reservar un cliente desde la página pública. */
export const MAX_DIAS_ANTICIPACION_PUBLICA = 60;

/** Si se cancela con menos de estas horas de anticipación, corresponde cobrar el 50%. */
export const HORAS_MINIMAS_CANCELACION_SIN_CARGO = 24;

/** Los bloqueos se cargan en múltiplos de estos minutos (ej. 14:00, 14:30). */
export const PASO_BLOQUEO_MINUTOS = 30;

/** Zona horaria del negocio (Argentina no tiene horario de verano: siempre UTC-3). */
export const ZONA_HORARIA = "America/Argentina/Buenos_Aires";
export const OFFSET_ZONA_HORARIA = "-03:00";

export const NOMBRE_CANCHA: Record<TipoCancha, string> = {
  padel: "Pádel",
  futbol: "Fútbol 5",
};
