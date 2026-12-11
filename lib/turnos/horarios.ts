/**
 * Funciones puras para trabajar con fechas y horarios (sin base de datos).
 *
 * Formatos usados en todo el sistema:
 *   - fecha: "YYYY-MM-DD"  (ej. "2026-12-15")
 *   - hora:  "HH:MM"       (ej. "18:30")
 * Postgres devuelve las horas como "HH:MM:SS"; `normalizarHora` las pasa a "HH:MM".
 */
import type { TipoCancha } from "@/lib/db/schema";
import {
  DURACION_TURNO_MINUTOS,
  HORA_APERTURA,
  HORA_CIERRE,
  NOMBRE_CANCHA,
  OFFSET_ZONA_HORARIA,
  ZONA_HORARIA,
} from "./config";

// ---------------------------------------------------------------------------
// Horas
// ---------------------------------------------------------------------------

/** "18:30" → 1110 (minutos desde las 00:00). */
export function aMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

/** 1110 → "18:30". */
export function aHora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** "18:30:00" → "18:30". */
export function normalizarHora(hora: string): string {
  return hora.slice(0, 5);
}

export function esHoraValida(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

/** ¿Los rangos [inicioA, finA) y [inicioB, finB) se pisan? */
export function seSuperponen(inicioA: string, finA: string, inicioB: string, finB: string) {
  return aMinutos(inicioA) < aMinutos(finB) && aMinutos(inicioB) < aMinutos(finA);
}

// ---------------------------------------------------------------------------
// Turnos posibles de cada cancha
// ---------------------------------------------------------------------------

export type Franja = { inicio: string; fin: string };

/**
 * Todos los turnos posibles de un día para un tipo de cancha.
 * Ej. pádel (90 min): 11:00-12:30, 12:30-14:00, ..., 21:30-23:00.
 */
export function franjasDelDia(tipo: TipoCancha): Franja[] {
  const duracion = DURACION_TURNO_MINUTOS[tipo];
  const cierre = aMinutos(HORA_CIERRE);
  const franjas: Franja[] = [];
  for (let inicio = aMinutos(HORA_APERTURA); inicio + duracion <= cierre; inicio += duracion) {
    franjas.push({ inicio: aHora(inicio), fin: aHora(inicio + duracion) });
  }
  return franjas;
}

/** Devuelve la franja que empieza a esa hora, o undefined si no es un inicio válido. */
export function buscarFranja(tipo: TipoCancha, horaInicio: string): Franja | undefined {
  return franjasDelDia(tipo).find((f) => f.inicio === horaInicio);
}

// ---------------------------------------------------------------------------
// Fechas (siempre en hora de Argentina, aunque el servidor esté en otra zona)
// ---------------------------------------------------------------------------

export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const d = new Date(`${fecha}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(fecha);
}

/** Fecha de hoy en Argentina, "YYYY-MM-DD". */
export function hoy(): string {
  // El formato en-CA es justamente YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(new Date());
}

/** Suma (o resta) días a una fecha "YYYY-MM-DD". */
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Cantidad de días entre dos fechas (b - a). */
export function diferenciaDias(a: string, b: string): number {
  return Math.round(
    (new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000,
  );
}

/** Momento exacto (Date) de una fecha + hora de Argentina. */
export function momento(fecha: string, hora: string): Date {
  return new Date(`${fecha}T${normalizarHora(hora)}:00${OFFSET_ZONA_HORARIA}`);
}

/** ¿Ese horario ya pasó (o está empezando ahora)? */
export function yaPaso(fecha: string, hora: string, ahora = new Date()): boolean {
  return momento(fecha, hora).getTime() <= ahora.getTime();
}

// ---------------------------------------------------------------------------
// Textos para mostrar
// ---------------------------------------------------------------------------

/** "2026-12-15" → "15/12" */
export function fechaCorta(fecha: string): string {
  const [, m, d] = fecha.split("-");
  return `${d}/${m}`;
}

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** "2026-12-15" → "Martes 15 de diciembre" */
export function fechaLarga(fecha: string): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  const mes = new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" }).format(d);
  return `${diaDeLaSemana(fecha)} ${d.getUTCDate()} de ${mes}`;
}

/** "2026-12-15" → "Martes" */
export function diaDeLaSemana(fecha: string): string {
  const dia = new Intl.DateTimeFormat("es-AR", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${fecha}T00:00:00Z`),
  );
  return conMayuscula(dia);
}

export function formatearPrecio(monto: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(monto);
}

/** Descripción del ingreso de un turno. Ej: "Turno pádel 15/12 18:00hs - Juan Pérez". */
export function descripcionIngresoTurno(
  tipo: TipoCancha,
  fecha: string,
  hora: string,
  cliente: string,
): string {
  return `Turno ${NOMBRE_CANCHA[tipo].toLowerCase()} ${fechaCorta(fecha)} ${normalizarHora(hora)}hs - ${cliente}`;
}
