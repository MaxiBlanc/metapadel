"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth/dal";
import { mensajeDeError } from "@/lib/errores";
import { enviarAvisoNuevaReserva } from "@/lib/notificaciones/servicio";
import { cancelarTurno, modificarTurno, reservarTurno } from "./servicio";
import { type DatosCliente, type ErroresCliente, leerTexto, validarCliente } from "./validacion";

export type EstadoFormularioTurno =
  | {
      error?: string;
      errores?: ErroresCliente & { hora?: string };
      valores?: Partial<DatosCliente>;
    }
  | undefined;

/** CU4a / CU4b - Cargar un turno a mano o modificar uno existente. */
export async function guardarTurno(
  _prev: EstadoFormularioTurno,
  formData: FormData,
): Promise<EstadoFormularioTurno> {
  await requireAdmin();

  const turnoId = Number(formData.get("turnoId")) || undefined;
  const fecha = leerTexto(formData, "fecha");
  const hora = leerTexto(formData, "hora");
  const valores = {
    nombre: leerTexto(formData, "nombre"),
    telefono: leerTexto(formData, "telefono"),
    gmail: leerTexto(formData, "gmail"),
  };

  // CU4e: si falta algún dato obligatorio no se guarda.
  const cliente = validarCliente(formData);
  const errores: NonNullable<EstadoFormularioTurno>["errores"] = cliente.ok
    ? {}
    : { ...cliente.errores };
  if (!hora) errores.hora = "Elegí un horario disponible.";
  if (!cliente.ok || errores.hora) return { errores, valores };

  try {
    if (turnoId) {
      await modificarTurno(turnoId, { fecha, horaInicio: hora, cliente: cliente.datos });
    } else {
      const turno = await reservarTurno({
        canchaId: Number(formData.get("canchaId")),
        fecha,
        horaInicio: hora,
        cliente: cliente.datos,
        origen: "admin",
      });
      // CU9: el mail al admin se manda después de responder, sin demorar la carga.
      after(() => enviarAvisoNuevaReserva(turno.id));
    }
  } catch (error) {
    return { error: mensajeDeError(error), valores };
  }

  const aviso = turnoId ? "turno-modificado" : "turno-creado";
  redirect(`/admin/turnos?desde=${fecha}&hasta=${fecha}&aviso=${aviso}`);
}

export type EstadoCancelacion = { error?: string; tardia?: boolean } | undefined;

/** CU4c / CU4d - Cancelar un turno (se usa con .bind(null, turnoId)). */
export async function cancelarTurnoAccion(
  turnoId: number,
  _prev: EstadoCancelacion,
  _formData: FormData,
): Promise<EstadoCancelacion> {
  await requireAdmin();
  try {
    const { tardia } = await cancelarTurno(turnoId);
    refresh();
    return { tardia };
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
}
