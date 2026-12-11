"use server";

import { refresh } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { reservarTurno, type ResumenTurno } from "./servicio";
import { type DatosCliente, type ErroresCliente, leerTexto, validarCliente } from "./validacion";

export type EstadoReserva =
  | {
      ok?: false;
      error?: string;
      errores?: ErroresCliente;
      valores?: Partial<DatosCliente>;
    }
  | { ok: true; turno: ResumenTurno }
  | undefined;

/** CU1 - Reserva de un turno desde la página pública. */
export async function reservarTurnoPublico(
  _prev: EstadoReserva,
  formData: FormData,
): Promise<EstadoReserva> {
  const valores = {
    nombre: leerTexto(formData, "nombre"),
    telefono: leerTexto(formData, "telefono"),
    gmail: leerTexto(formData, "gmail"),
  };
  const cliente = validarCliente(formData);
  if (!cliente.ok) return { errores: cliente.errores, valores };

  try {
    const turno = await reservarTurno({
      canchaId: Number(formData.get("canchaId")),
      fecha: leerTexto(formData, "fecha"),
      horaInicio: leerTexto(formData, "hora"),
      cliente: cliente.datos,
      origen: "publico",
    });
    refresh(); // vuelve a calcular la disponibilidad en pantalla
    return { ok: true, turno };
  } catch (error) {
    refresh(); // si lo ganó otra persona, que se vea ocupado
    return { error: mensajeDeError(error), valores };
  }
}
