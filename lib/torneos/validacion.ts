/** Validación de los formularios de torneos y equipos. */
import { esFechaValida, hoy } from "@/lib/turnos/horarios";
import { leerTexto, telefonoValido } from "@/lib/turnos/validacion";
import { JUGADORES_AMERICANO } from "./fixture";
import {
  MAX_EQUIPOS_POR_TORNEO,
  MAX_JUGADORES_POR_EQUIPO,
  MIN_JUGADORES_POR_EQUIPO,
} from "./config";

// ---------------------------------------------------------------------------
// Torneo
// ---------------------------------------------------------------------------

export type TipoTorneo = "equipos" | "americano";

export type DatosTorneo = {
  /** "americano": se anotan 8 jugadores sueltos. "equipos": eliminación o grupos (el formato se elige después). */
  tipo: TipoTorneo;
  nombre: string;
  fecha: string;
  canchaId: number;
  cantidadPrevista: number;
};
export type ErroresTorneo = Partial<Record<keyof DatosTorneo, string>>;

export function validarTorneo(formData: FormData):
  | { ok: true; datos: DatosTorneo }
  | { ok: false; errores: ErroresTorneo } {
  const nombre = leerTexto(formData, "nombre").replace(/\s+/g, " ");
  const fecha = leerTexto(formData, "fecha");
  const canchaId = Number(formData.get("canchaId"));
  const tipo: TipoTorneo = leerTexto(formData, "tipo") === "americano" ? "americano" : "equipos";
  // En el americano siempre son 8 jugadores.
  const cantidadPrevista = tipo === "americano" ? JUGADORES_AMERICANO : Number(formData.get("cantidadPrevista"));
  const errores: ErroresTorneo = {};

  if (nombre.length < 3) errores.nombre = "Ingresá el nombre del torneo.";
  if (!esFechaValida(fecha)) errores.fecha = "Elegí la fecha del torneo.";
  else if (fecha < hoy()) errores.fecha = "La fecha no puede ser anterior a hoy.";
  if (!Number.isInteger(canchaId) || canchaId <= 0) errores.canchaId = "Elegí la cancha.";
  if (!Number.isInteger(cantidadPrevista) || cantidadPrevista < 2 || cantidadPrevista > MAX_EQUIPOS_POR_TORNEO) {
    errores.cantidadPrevista = `Ingresá un número entre 2 y ${MAX_EQUIPOS_POR_TORNEO}.`;
  }

  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, datos: { tipo, nombre, fecha, canchaId, cantidadPrevista } };
}

// ---------------------------------------------------------------------------
// Equipo con sus jugadores
// ---------------------------------------------------------------------------

export type Jugador = { dni: string; nombre: string };
export type DatosEquipo = { nombre: string; telefono: string; categoria: string; jugadores: Jugador[] };
export type ErroresEquipo = Partial<Record<"nombre" | "telefono" | "categoria" | "jugadores", string>>;

/** Lee las filas de jugadores (campos repetidos "jugadorDni" y "jugadorNombre"). */
export function leerJugadores(formData: FormData): Jugador[] {
  const dnis = formData.getAll("jugadorDni").map((v) => String(v).trim());
  const nombres = formData.getAll("jugadorNombre").map((v) => String(v).trim().replace(/\s+/g, " "));
  return dnis
    .map((dni, i) => ({ dni, nombre: nombres[i] ?? "" }))
    .filter((j) => j.dni || j.nombre); // las filas vacías se ignoran
}

/** Lo que escribió la persona, para no perderlo si hay un error. */
export function valoresEquipo(formData: FormData): DatosEquipo {
  return {
    nombre: leerTexto(formData, "nombre"),
    telefono: leerTexto(formData, "telefono"),
    categoria: leerTexto(formData, "categoria"),
    jugadores: leerJugadores(formData),
  };
}

/**
 * Valida la inscripción. En el americano se anota un jugador solo: el formulario trae
 * "modalidad=individual", su nombre y un único DNI; se guarda como un equipo de 1 jugador.
 */
export function validarInscripcion(formData: FormData) {
  return formData.get("modalidad") === "individual" ? validarJugadorIndividual(formData) : validarEquipo(formData);
}

function validarJugadorIndividual(formData: FormData):
  | { ok: true; datos: DatosEquipo }
  | { ok: false; errores: ErroresEquipo } {
  const nombre = leerTexto(formData, "nombre").replace(/\s+/g, " ");
  const dni = leerTexto(formData, "jugadorDni");
  const telefono = leerTexto(formData, "telefono");
  const categoria = leerTexto(formData, "categoria");
  const errores: ErroresEquipo = {};

  if (nombre.length < 3) errores.nombre = "Ingresá tu nombre y apellido.";
  else if (nombre.length > 80) errores.nombre = "El nombre es muy largo (máximo 80 letras).";
  if (!/^\d{8}$/.test(dni)) errores.jugadores = "Ingresá el DNI: 8 números, sin puntos.";
  if (!telefono) errores.telefono = "Ingresá un teléfono de contacto.";
  else if (!telefonoValido(telefono)) errores.telefono = "Ingresá un teléfono válido (con código de área).";
  if (!categoria) errores.categoria = "Indicá la categoría.";
  else if (categoria.length > 40) errores.categoria = "La categoría es muy larga (máximo 40 letras).";

  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, datos: { nombre, telefono, categoria, jugadores: [{ dni, nombre }] } };
}

export function validarEquipo(formData: FormData):
  | { ok: true; datos: DatosEquipo }
  | { ok: false; errores: ErroresEquipo } {
  const nombre = leerTexto(formData, "nombre").replace(/\s+/g, " ");
  const telefono = leerTexto(formData, "telefono");
  const categoria = leerTexto(formData, "categoria");
  const jugadores = leerJugadores(formData);
  const errores: ErroresEquipo = {};

  if (nombre.length < 2) errores.nombre = "Ingresá el nombre del equipo.";
  else if (nombre.length > 60) errores.nombre = "El nombre es muy largo (máximo 60 letras).";
  if (!telefono) errores.telefono = "Ingresá un teléfono de contacto.";
  else if (!telefonoValido(telefono)) errores.telefono = "Ingresá un teléfono válido (con código de área).";
  if (!categoria) errores.categoria = "Indicá la categoría.";
  else if (categoria.length > 40) errores.categoria = "La categoría es muy larga (máximo 40 letras).";

  if (jugadores.length < MIN_JUGADORES_POR_EQUIPO) {
    errores.jugadores = `El equipo tiene que tener al menos ${MIN_JUGADORES_POR_EQUIPO} jugadores.`;
  } else if (jugadores.length > MAX_JUGADORES_POR_EQUIPO) {
    errores.jugadores = `Como máximo ${MAX_JUGADORES_POR_EQUIPO} jugadores por equipo.`;
  } else {
    const incompleto = jugadores.find((j) => !j.nombre || !j.dni);
    const dniInvalido = jugadores.find((j) => !/^\d{8}$/.test(j.dni));
    const dnis = jugadores.map((j) => j.dni);
    const repetido = dnis.find((d, i) => dnis.indexOf(d) !== i);
    if (incompleto) errores.jugadores = "Completá el DNI y el nombre de cada jugador.";
    else if (dniInvalido) errores.jugadores = `El DNI "${dniInvalido.dni}" no es válido: tiene que tener 8 números, sin puntos.`;
    else if (jugadores.some((j) => j.nombre.length > 80)) errores.jugadores = "Hay un nombre de jugador muy largo (máximo 80 letras).";
    else if (repetido) errores.jugadores = `El DNI ${repetido} está repetido en el equipo.`;
  }

  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, datos: { nombre, telefono, categoria, jugadores } };
}
