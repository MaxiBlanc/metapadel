/** Validación del formulario de movimientos financieros (CU6). */
import { TIPOS_MOVIMIENTO, type TipoMovimiento } from "@/lib/db/schema";
import { leerTexto } from "@/lib/turnos/validacion";

export const MONTO_MAXIMO = 9_999_999_999;
export const LARGO_MAXIMO_DESCRIPCION = 300;

export type DatosMovimiento = {
  tipo: TipoMovimiento;
  monto: number;
  descripcion: string;
  turnoId: number | null;
};
export type ErroresMovimiento = Partial<Record<keyof DatosMovimiento, string>>;

/**
 * Lee el monto escrito por el admin. Acepta coma o punto para los centavos
 * ("1500", "1500,50", "1500.5"). Devuelve null si no es un número válido.
 */
export function leerMonto(texto: string): number | null {
  const limpio = texto.replace(/\s|\$/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  return Number(limpio);
}

export function validarMovimiento(formData: FormData):
  | { ok: true; datos: DatosMovimiento }
  | { ok: false; errores: ErroresMovimiento } {
  const tipo = leerTexto(formData, "tipo") as TipoMovimiento;
  const montoTexto = leerTexto(formData, "monto");
  const descripcion = leerTexto(formData, "descripcion").replace(/\s+/g, " ");
  const turnoTexto = leerTexto(formData, "turnoId");
  const errores: ErroresMovimiento = {};

  if (!TIPOS_MOVIMIENTO.includes(tipo)) errores.tipo = "Elegí si es un ingreso o un egreso.";

  const monto = leerMonto(montoTexto);
  if (!montoTexto) errores.monto = "Ingresá el monto.";
  else if (monto === null || monto <= 0) {
    errores.monto = "El monto tiene que ser un número mayor a 0 (sin signos, ej. 15000 o 15000,50).";
  } else if (monto > MONTO_MAXIMO) errores.monto = "El monto es demasiado grande.";

  if (!descripcion) errores.descripcion = "La descripción es obligatoria.";
  else if (descripcion.length > LARGO_MAXIMO_DESCRIPCION) {
    errores.descripcion = `La descripción puede tener hasta ${LARGO_MAXIMO_DESCRIPCION} caracteres.`;
  }

  const turnoId = turnoTexto ? Number(turnoTexto) : null;
  if (turnoId !== null && (!Number.isInteger(turnoId) || turnoId <= 0)) errores.turnoId = "Elegí un turno válido.";

  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, datos: { tipo, monto: monto!, descripcion, turnoId } };
}
