/** Validación del formulario de avisos (CU7). */
import { leerTexto } from "@/lib/turnos/validacion";

export const LARGO_MAXIMO_TITULO = 120;
export const LARGO_MAXIMO_DESCRIPCION = 2000;

export type DatosAviso = { titulo: string; descripcion: string };
export type ErroresAviso = Partial<Record<keyof DatosAviso, string>>;

export function validarAviso(formData: FormData):
  | { ok: true; datos: DatosAviso }
  | { ok: false; errores: ErroresAviso } {
  const titulo = leerTexto(formData, "titulo").replace(/\s+/g, " ");
  // En la descripción se respetan los saltos de línea; solo se recortan los bordes.
  const descripcion = String(formData.get("descripcion") ?? "").replace(/\r\n/g, "\n").trim();
  const errores: ErroresAviso = {};

  if (titulo.length < 3) errores.titulo = "Ingresá un título (al menos 3 letras).";
  else if (titulo.length > LARGO_MAXIMO_TITULO) errores.titulo = `El título puede tener hasta ${LARGO_MAXIMO_TITULO} caracteres.`;
  if (!descripcion) errores.descripcion = "Escribí el texto del aviso.";
  else if (descripcion.length > LARGO_MAXIMO_DESCRIPCION) {
    errores.descripcion = `El texto puede tener hasta ${LARGO_MAXIMO_DESCRIPCION} caracteres.`;
  }

  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, datos: { titulo, descripcion } };
}
