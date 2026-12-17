"use server";

/** Acciones del panel para torneos (CU10). Todas exigen sesión de administrador. */
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import type { FormatoTorneo } from "@/lib/db/schema";
import { mensajeDeError } from "@/lib/errores";
import { leerTexto } from "@/lib/turnos/validacion";
import * as servicio from "./servicio";
import {
  type ErroresEquipo,
  type ErroresTorneo,
  validarInscripcion,
  validarTorneo,
  valoresEquipo,
} from "./validacion";

export type EstadoAccion = { error?: string; ok?: string } | undefined;

/** Ejecuta la operación y devuelve el error para mostrar, o refresca la pantalla. */
async function ejecutar(fn: () => Promise<unknown>, ok?: string): Promise<EstadoAccion> {
  await requireAdmin();
  try {
    await fn();
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
  refresh();
  return { ok };
}

// ---------------------------------------------------------------------------
// Datos del torneo
// ---------------------------------------------------------------------------

export type EstadoFormularioTorneo =
  | { error?: string; ok?: string; errores?: ErroresTorneo; valores?: Record<string, string> }
  | undefined;

function valoresTorneo(formData: FormData) {
  return Object.fromEntries(
    ["tipo", "nombre", "fecha", "canchaId", "cantidadPrevista"].map((c) => [c, leerTexto(formData, c)]),
  );
}

export async function crearTorneoAccion(
  _prev: EstadoFormularioTorneo,
  formData: FormData,
): Promise<EstadoFormularioTorneo> {
  await requireAdmin();
  const validacion = validarTorneo(formData);
  if (!validacion.ok) return { errores: validacion.errores, valores: valoresTorneo(formData) };
  let id: number;
  try {
    id = await servicio.crearTorneo(validacion.datos);
  } catch (error) {
    return { error: mensajeDeError(error), valores: valoresTorneo(formData) };
  }
  redirect(`/admin/torneos/${id}`);
}

export async function editarTorneoAccion(
  torneoId: number,
  _prev: EstadoFormularioTorneo,
  formData: FormData,
): Promise<EstadoFormularioTorneo> {
  await requireAdmin();
  const validacion = validarTorneo(formData);
  if (!validacion.ok) return { errores: validacion.errores, valores: valoresTorneo(formData) };
  try {
    await servicio.editarTorneo(torneoId, validacion.datos);
  } catch (error) {
    return { error: mensajeDeError(error), valores: valoresTorneo(formData) };
  }
  refresh();
  return { ok: "Datos del torneo guardados." };
}

export async function reprogramarCantidadAccion(torneoId: number, _prev: EstadoAccion, formData: FormData) {
  return ejecutar(
    () => servicio.reprogramarCantidad(torneoId, Number(formData.get("cantidadPrevista"))),
    "Cantidad prevista actualizada.",
  );
}

// ---------------------------------------------------------------------------
// Inscripción
// ---------------------------------------------------------------------------

export type EstadoFormularioEquipo =
  | {
      /** Solo en la web: la solicitud se envió bien. */
      ok?: boolean;
      error?: string;
      errores?: ErroresEquipo;
      valores?: { nombre: string; telefono: string; categoria: string; jugadores: { dni: string; nombre: string }[] };
    }
  | undefined;

export async function inscribirEquipoAccion(
  torneoId: number,
  _prev: EstadoFormularioEquipo,
  formData: FormData,
): Promise<EstadoFormularioEquipo> {
  await requireAdmin();
  const valores = valoresEquipo(formData);
  const validacion = validarInscripcion(formData);
  if (!validacion.ok) return { errores: validacion.errores, valores };
  try {
    await servicio.inscribirEquipo(torneoId, validacion.datos, "admin");
  } catch (error) {
    return { error: mensajeDeError(error), valores };
  }
  redirect(`/admin/torneos/${torneoId}?aviso=inscripto`);
}

export async function cerrarInscripcionAccion(torneoId: number, _prev: EstadoAccion, _fd: FormData) {
  return ejecutar(() => servicio.cerrarInscripcion(torneoId));
}

export async function reabrirInscripcionAccion(torneoId: number, _prev: EstadoAccion, _fd: FormData) {
  return ejecutar(() => servicio.reabrirInscripcion(torneoId));
}

export async function evaluarInscripcionAccion(
  inscripcionId: number,
  estado: "aceptada" | "rechazada",
  _prev: EstadoAccion,
  _fd: FormData,
) {
  return ejecutar(() => servicio.evaluarInscripcion(inscripcionId, estado));
}

// ---------------------------------------------------------------------------
// Formato, fixture y publicación
// ---------------------------------------------------------------------------

export async function definirFormatoAccion(torneoId: number, _prev: EstadoAccion, formData: FormData) {
  const formato = leerTexto(formData, "formato") as FormatoTorneo;
  if (formato !== "eliminacion_directa" && formato !== "grupos_eliminacion") {
    return { error: "Elegí un formato." };
  }
  return ejecutar(
    () =>
      servicio.definirFormato(torneoId, {
        formato,
        cantidadGrupos: Number(formData.get("cantidadGrupos")),
        clasificadosPorGrupo: Number(formData.get("clasificadosPorGrupo")),
      }),
    "Formato guardado.",
  );
}

/** Los horarios llegan como campos repetidos "horario" con el valor "YYYY-MM-DD HH:MM". */
function leerHorarios(formData: FormData): servicio.Horario[] {
  return formData.getAll("horario").map((v) => {
    const [fecha, hora] = String(v).split(" ");
    return { fecha, hora };
  });
}

export async function eliminarTorneoAccion(torneoId: number, _prev: EstadoAccion, _fd: FormData) {
  await requireAdmin();
  try {
    await servicio.eliminarTorneo(torneoId);
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
  redirect("/admin/torneos?aviso=eliminado");
}

export async function generarFixtureAccion(torneoId: number, _prev: EstadoAccion, formData: FormData) {
  await requireAdmin();
  let resultado: { bloqueados: number };
  try {
    resultado = await servicio.generarFixture(torneoId, leerHorarios(formData));
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
  redirect(`/admin/torneos/${torneoId}?aviso=fixture&bloqueados=${resultado.bloqueados}`);
}

export async function agregarHorariosAccion(torneoId: number, _prev: EstadoAccion, formData: FormData) {
  await requireAdmin();
  let resultado: { bloqueados: number };
  try {
    resultado = await servicio.agregarHorarios(torneoId, leerHorarios(formData));
  } catch (error) {
    return { error: mensajeDeError(error) };
  }
  redirect(`/admin/torneos/${torneoId}?aviso=horarios&bloqueados=${resultado.bloqueados}`);
}

export async function liberarHorarioAccion(bloqueoId: number, _prev: EstadoAccion, _fd: FormData) {
  return ejecutar(() => servicio.liberarHorario(bloqueoId), "Horario liberado.");
}

export async function publicarTorneoAccion(torneoId: number, _prev: EstadoAccion, _fd: FormData) {
  return ejecutar(() => servicio.publicarTorneo(torneoId));
}

// ---------------------------------------------------------------------------
// Resultados
// ---------------------------------------------------------------------------

export async function cargarResultadoAccion(partidoId: number, _prev: EstadoAccion, formData: FormData) {
  const ganadorTexto = leerTexto(formData, "ganador");
  if (!ganadorTexto) return { error: "Marcá quién ganó." };
  const ganador = ganadorTexto === "empate" ? "empate" : Number(ganadorTexto);
  return ejecutar(
    () => servicio.cargarResultado(partidoId, leerTexto(formData, "resultado"), ganador),
    "Resultado guardado.",
  );
}

/** Americano: los games de cada pareja. */
export async function cargarResultadoAmericanoAccion(partidoId: number, _prev: EstadoAccion, formData: FormData) {
  const games1 = leerTexto(formData, "games1");
  const games2 = leerTexto(formData, "games2");
  if (!games1 || !games2) return { error: "Completá los games de las dos parejas." };
  return ejecutar(
    () => servicio.cargarResultadoAmericano(partidoId, Number(games1), Number(games2)),
    "Resultado guardado.",
  );
}

/** Los clasificados llegan como "clasificado_<grupo>_<puesto>" = id del equipo. */
export async function confirmarClasificadosAccion(torneoId: number, _prev: EstadoAccion, formData: FormData) {
  const porGrupo = new Map<string, number[]>();
  for (const [campo, valor] of formData.entries()) {
    const m = /^clasificado_([A-Z])_(\d+)$/.exec(campo);
    if (!m) continue;
    const lista = porGrupo.get(m[1]) ?? [];
    lista[Number(m[2]) - 1] = Number(valor);
    porGrupo.set(m[1], lista);
  }
  return ejecutar(() => servicio.confirmarClasificados(torneoId, porGrupo), "Clasificados confirmados.");
}
