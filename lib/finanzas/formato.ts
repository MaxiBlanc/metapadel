/** Formatos para mostrar montos y meses en la pantalla de finanzas. */
import { OFFSET_ZONA_HORARIA, ZONA_HORARIA } from "@/lib/turnos/config";

/** "$ 15.000" o "$ 15.000,50" (muestra centavos solo si los hay). */
export function formatearMonto(monto: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: Number.isInteger(monto) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(monto);
}

/** ¿Es un mes válido con formato "YYYY-MM"? */
export function esMesValido(mes: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(mes);
}

/** Mes actual ("YYYY-MM") en la hora de Argentina. */
export function mesActual(ahora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA, year: "numeric", month: "2-digit" })
    .format(ahora)
    .slice(0, 7);
}

/** Desde (inclusive) y hasta (exclusive) del mes, en hora de Argentina. */
export function rangoDelMes(mes: string): { desde: Date; hasta: Date } {
  const [anio, m] = mes.split("-").map(Number);
  const siguiente = m === 12 ? `${anio + 1}-01` : `${anio}-${String(m + 1).padStart(2, "0")}`;
  return {
    desde: new Date(`${mes}-01T00:00:00${OFFSET_ZONA_HORARIA}`),
    hasta: new Date(`${siguiente}-01T00:00:00${OFFSET_ZONA_HORARIA}`),
  };
}

/** "Diciembre 2026" */
export function nombreMes(mes: string): string {
  const texto = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${mes}-15T12:00:00Z`))
    .replace(" de ", " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Fecha y hora de un movimiento: "11/12/2026 18:30". */
export function fechaHoraMovimiento(fecha: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(fecha)
    .replace(",", "");
}
