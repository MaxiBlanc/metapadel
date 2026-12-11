/**
 * Error "esperado" de una regla de negocio (ej. "ese horario ya está ocupado").
 * Su mensaje está pensado para mostrárselo tal cual al usuario.
 * Cualquier otro error es un fallo inesperado y se muestra un mensaje genérico.
 */
export class ErrorDeNegocio extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDeNegocio";
  }
}

export const MENSAJE_ERROR_INESPERADO =
  "Ocurrió un error inesperado. Probá de nuevo en unos minutos.";

/** Devuelve el mensaje para el usuario y registra en consola los errores inesperados. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorDeNegocio) return error.message;
  console.error(error);
  return MENSAJE_ERROR_INESPERADO;
}

/** ¿Es una violación de UNIQUE de Postgres (código 23505)? */
export function esViolacionUnica(error: unknown, constraint?: string): boolean {
  // Drizzle envuelve el error del driver en `cause`.
  const e = (error as { cause?: unknown })?.cause ?? error;
  const { code, constraint: nombre } = (e ?? {}) as { code?: string; constraint?: string };
  return code === "23505" && (!constraint || nombre === constraint);
}
