"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { mensajeDeError } from "@/lib/errores";
import { type ErroresCliente, leerTexto, validarCliente } from "@/lib/turnos/validacion";
import { crearFijo, eliminarFijo } from "./servicio";

export type EstadoFormularioFijo =
  | { error?: string; errores?: ErroresCliente; valores?: Record<string, string> }
  | undefined;

const CAMPOS = ["tipo", "canchaId", "diaSemana", "horaInicio", "horaFin", "desde", "motivo", "nombre", "telefono", "gmail"];

/** Cargar un turno o bloqueo fijo semanal. */
export async function crearFijoAccion(_prev: EstadoFormularioFijo, formData: FormData): Promise<EstadoFormularioFijo> {
  await requireAdmin();
  const valores = Object.fromEntries(CAMPOS.map((c) => [c, leerTexto(formData, c)]));
  const tipo = valores.tipo === "bloqueo" ? "bloqueo" : "turno";

  let cliente;
  if (tipo === "turno") {
    const validacion = validarCliente(formData);
    if (!validacion.ok) return { errores: validacion.errores, valores };
    cliente = validacion.datos;
  }

  let resultado;
  try {
    resultado = await crearFijo({
      tipo,
      canchaId: Number(valores.canchaId),
      diaSemana: Number(valores.diaSemana),
      horaInicio: valores.horaInicio,
      horaFin: tipo === "bloqueo" ? valores.horaFin : undefined,
      desde: valores.desde,
      cliente,
      motivo: tipo === "bloqueo" ? valores.motivo : undefined,
    });
  } catch (error) {
    return { error: mensajeDeError(error), valores };
  }
  const salteadas = resultado.salteadas.length > 0 ? `&salteadas=${resultado.salteadas.join(",")}` : "";
  redirect(`/admin/fijos?aviso=creado&creadas=${resultado.creadas}${salteadas}`);
}

/** Eliminar un fijo: se borran sus semanas que todavía no pasaron. */
export async function eliminarFijoAccion(id: number, _prev: { error?: string } | undefined, _fd: FormData) {
  await requireAdmin();
  try {
    await eliminarFijo(id);
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
  refresh();
  return {};
}
