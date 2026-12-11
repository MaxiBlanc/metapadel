"use server";

/** Acciones del panel para avisos (CU7). Todas exigen sesión de administrador. */
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { mensajeDeError } from "@/lib/errores";
import * as servicio from "./servicio";
import { type ErroresAviso, validarAviso } from "./validacion";

export type EstadoFormularioAviso =
  | { error?: string; ok?: string; errores?: ErroresAviso; valores?: { titulo: string; descripcion: string } }
  | undefined;

function valores(formData: FormData) {
  return { titulo: String(formData.get("titulo") ?? ""), descripcion: String(formData.get("descripcion") ?? "") };
}

export async function crearAvisoAccion(_prev: EstadoFormularioAviso, formData: FormData): Promise<EstadoFormularioAviso> {
  await requireAdmin();
  const validacion = validarAviso(formData);
  if (!validacion.ok) return { errores: validacion.errores, valores: valores(formData) };
  try {
    await servicio.crearAviso(validacion.datos);
  } catch (error) {
    return { error: mensajeDeError(error), valores: valores(formData) };
  }
  refresh();
  // Sin "valores": el formulario queda vacío para cargar otro aviso.
  return { ok: "Aviso publicado." };
}

export async function editarAvisoAccion(
  id: number,
  _prev: EstadoFormularioAviso,
  formData: FormData,
): Promise<EstadoFormularioAviso> {
  await requireAdmin();
  const validacion = validarAviso(formData);
  if (!validacion.ok) return { errores: validacion.errores, valores: valores(formData) };
  try {
    await servicio.editarAviso(id, validacion.datos);
  } catch (error) {
    return { error: mensajeDeError(error), valores: valores(formData) };
  }
  redirect("/admin/avisos?aviso=editado");
}

export async function eliminarAvisoAccion(id: number, _prev: { error?: string } | undefined, _fd: FormData) {
  await requireAdmin();
  try {
    await servicio.eliminarAviso(id);
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
  refresh();
  return undefined;
}
