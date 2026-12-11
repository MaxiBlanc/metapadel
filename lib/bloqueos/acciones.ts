"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { mensajeDeError } from "@/lib/errores";
import { leerTexto } from "@/lib/turnos/validacion";
import { crearBloqueo, type DatosBloqueo, eliminarBloqueo, modificarBloqueo } from "./servicio";

export type EstadoFormularioBloqueo =
  | { error?: string; valores?: Partial<Record<keyof DatosBloqueo, string>> }
  | undefined;

/** CU5 - Crear o modificar un bloqueo de horario. */
export async function guardarBloqueo(
  _prev: EstadoFormularioBloqueo,
  formData: FormData,
): Promise<EstadoFormularioBloqueo> {
  await requireAdmin();

  const bloqueoId = Number(formData.get("bloqueoId")) || undefined;
  const valores = {
    canchaId: leerTexto(formData, "canchaId"),
    fecha: leerTexto(formData, "fecha"),
    horaInicio: leerTexto(formData, "horaInicio"),
    horaFin: leerTexto(formData, "horaFin"),
    motivo: leerTexto(formData, "motivo"),
  };
  const datos: DatosBloqueo = { ...valores, canchaId: Number(valores.canchaId) };

  try {
    if (bloqueoId) await modificarBloqueo(bloqueoId, datos);
    else await crearBloqueo(datos);
  } catch (error) {
    return { error: mensajeDeError(error), valores };
  }

  redirect(`/admin/bloqueos?aviso=${bloqueoId ? "modificado" : "creado"}`);
}

export type EstadoEliminarBloqueo = { error?: string } | undefined;

/** CU5 - Cancelar (eliminar) un bloqueo. Se usa con .bind(null, bloqueoId). */
export async function eliminarBloqueoAccion(
  bloqueoId: number,
  _prev: EstadoEliminarBloqueo,
  _formData: FormData,
): Promise<EstadoEliminarBloqueo> {
  await requireAdmin();
  try {
    await eliminarBloqueo(bloqueoId);
    refresh();
    return {};
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
}
