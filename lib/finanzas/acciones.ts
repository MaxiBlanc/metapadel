"use server";

/** Acciones del panel para movimientos financieros (CU6). Todas exigen sesión de administrador. */
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { mensajeDeError } from "@/lib/errores";
import { leerTexto } from "@/lib/turnos/validacion";
import * as servicio from "./servicio";
import { type ErroresMovimiento, validarMovimiento } from "./validacion";

export type EstadoFormularioMovimiento =
  | { error?: string; errores?: ErroresMovimiento; valores?: Record<string, string> }
  | undefined;

function valores(formData: FormData) {
  return Object.fromEntries(["tipo", "monto", "descripcion", "turnoId"].map((c) => [c, leerTexto(formData, c)]));
}

export async function crearMovimientoAccion(
  _prev: EstadoFormularioMovimiento,
  formData: FormData,
): Promise<EstadoFormularioMovimiento> {
  await requireAdmin();
  const validacion = validarMovimiento(formData);
  if (!validacion.ok) return { errores: validacion.errores, valores: valores(formData) };
  try {
    await servicio.crearMovimiento(validacion.datos);
  } catch (error) {
    return { error: mensajeDeError(error), valores: valores(formData) };
  }
  redirect("/admin/finanzas?aviso=creado");
}

export async function editarMovimientoAccion(
  id: number,
  _prev: EstadoFormularioMovimiento,
  formData: FormData,
): Promise<EstadoFormularioMovimiento> {
  await requireAdmin();
  const validacion = validarMovimiento(formData);
  if (!validacion.ok) return { errores: validacion.errores, valores: valores(formData) };
  try {
    await servicio.editarMovimiento(id, validacion.datos);
  } catch (error) {
    return { error: mensajeDeError(error), valores: valores(formData) };
  }
  redirect("/admin/finanzas?aviso=editado");
}

export async function eliminarMovimientoAccion(id: number, _prev: { error?: string } | undefined, _fd: FormData) {
  await requireAdmin();
  try {
    await servicio.eliminarMovimiento(id);
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
  refresh();
  return undefined;
}
