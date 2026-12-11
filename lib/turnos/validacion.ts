/**
 * Validación de los datos que llegan de los formularios.
 * Devuelve los datos limpios o un objeto con el error de cada campo.
 */

export type DatosCliente = { nombre: string; telefono: string; gmail: string };
export type ErroresCliente = Partial<Record<keyof DatosCliente, string>>;

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Teléfono con 8 a 15 dígitos; se permiten espacios, guiones, paréntesis y "+". */
export function telefonoValido(telefono: string): boolean {
  const digitos = telefono.replace(/\D/g, "");
  return /^[\d\s()+-]+$/.test(telefono) && digitos.length >= 8 && digitos.length <= 15;
}

export function leerTexto(formData: FormData, campo: string): string {
  return String(formData.get(campo) ?? "").trim();
}

export function validarCliente(formData: FormData):
  | { ok: true; datos: DatosCliente }
  | { ok: false; errores: ErroresCliente } {
  const nombre = leerTexto(formData, "nombre").replace(/\s+/g, " ");
  const telefono = leerTexto(formData, "telefono");
  const gmail = leerTexto(formData, "gmail").toLowerCase();
  const errores: ErroresCliente = {};

  if (!nombre) errores.nombre = "Ingresá el nombre y apellido.";
  else if (nombre.length < 3) errores.nombre = "El nombre es demasiado corto.";

  if (!telefono) errores.telefono = "Ingresá un teléfono.";
  else if (!telefonoValido(telefono))
    errores.telefono = "Ingresá un teléfono válido (solo números, con código de área).";

  if (!gmail) errores.gmail = "Ingresá un gmail.";
  else if (!REGEX_EMAIL.test(gmail)) errores.gmail = "Ingresá un email válido.";

  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, datos: { nombre, telefono, gmail } };
}
