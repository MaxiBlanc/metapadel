"use server";

/** Acción de la página pública de torneos: no exige sesión. */
import { mensajeDeError } from "@/lib/errores";
import type { EstadoFormularioEquipo } from "./acciones";
import { inscribirEquipo } from "./servicio";
import { validarInscripcion, valoresEquipo } from "./validacion";

/** Solicitud de inscripción desde la web: queda pendiente hasta que el admin la apruebe. */
export async function solicitarInscripcion(
  torneoId: number,
  _prev: EstadoFormularioEquipo,
  formData: FormData,
): Promise<EstadoFormularioEquipo> {
  const valores = valoresEquipo(formData);
  if (!Number.isInteger(torneoId)) return { error: "El torneo no existe.", valores };
  const validacion = validarInscripcion(formData);
  if (!validacion.ok) return { errores: validacion.errores, valores };
  try {
    await inscribirEquipo(torneoId, validacion.datos, "publico");
  } catch (error) {
    return { error: mensajeDeError(error), valores };
  }
  return { ok: true };
}
