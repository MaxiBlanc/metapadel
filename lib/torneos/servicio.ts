/**
 * Operaciones de torneos (CU10): crear, inscribir, evaluar, definir formato, generar y
 * programar el fixture, publicar y cargar resultados.
 *
 * Cada operación corre en una transacción y empieza bloqueando la fila del torneo
 * (SELECT ... FOR UPDATE), así dos acciones simultáneas sobre el mismo torneo no se pisan.
 */
import "server-only";
import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import { enTransaccion, type Tx } from "@/lib/db";
import {
  avisos,
  bloqueos,
  canchas,
  equipos,
  type EstadoTorneo,
  type FormatoTorneo,
  inscripciones,
  jugadores,
  partidos,
  torneos,
} from "@/lib/db/schema";
import { ErrorDeNegocio } from "@/lib/errores";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { buscarFranja, esFechaValida, fechaCorta, fechaLarga, hoy, yaPaso } from "@/lib/turnos/horarios";
import { bloquearCancha, buscarConflicto } from "@/lib/turnos/servicio";
import {
  ESTADOS_ANTES_DEL_FIXTURE,
  esIndividual,
  MAX_EQUIPOS_POR_TORNEO,
  MIN_JUGADORES_POR_EQUIPO,
  NOMBRE_ESTADO_TORNEO,
  recibeSolicitudes,
} from "./config";
import {
  armarCuadro,
  type ConfigFormato,
  etiquetasDePartidos,
  JUGADORES_AMERICANO,
  planificarFixture,
  semillasDesdeGrupos,
  siguienteUbicacion,
  validarConfig,
} from "./fixture";
import type { DatosEquipo, DatosTorneo } from "./validacion";

type Torneo = typeof torneos.$inferSelect;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function torneoBloqueado(tx: Tx, id: number): Promise<Torneo> {
  const [torneo] = await tx.select().from(torneos).where(eq(torneos.id, id)).for("update");
  if (!torneo) throw new ErrorDeNegocio("El torneo no existe.");
  return torneo;
}

function exigirEstado(torneo: Torneo, permitidos: EstadoTorneo[], accion: string) {
  if (!permitidos.includes(torneo.estado)) {
    throw new ErrorDeNegocio(
      `No se puede ${accion}: el torneo está en estado "${NOMBRE_ESTADO_TORNEO[torneo.estado]}".`,
    );
  }
}

async function idsAceptados(tx: Tx, torneoId: number): Promise<number[]> {
  const filas = await tx
    .select({ equipoId: inscripciones.equipoId })
    .from(inscripciones)
    .where(and(eq(inscripciones.torneoId, torneoId), eq(inscripciones.estado, "aceptada")))
    .orderBy(asc(inscripciones.id));
  return filas.map((f) => f.equipoId);
}

async function cantidadPendientes(tx: Tx, torneoId: number): Promise<number> {
  const filas = await tx
    .select({ id: inscripciones.id })
    .from(inscripciones)
    .where(and(eq(inscripciones.torneoId, torneoId), eq(inscripciones.estado, "pendiente")));
  return filas.length;
}

/**
 * Recalcula el motivo de los bloqueos de los partidos del torneo:
 * "Torneo: <nombre> - <equipo1> vs <equipo2>", o "Torneo: <nombre> - Semifinal 1" si
 * todavía no se conocen los equipos. Se llama cada vez que cambian los equipos de un partido.
 */
async function actualizarMotivos(tx: Tx, torneo: Torneo) {
  const lista = await tx.select().from(partidos).where(eq(partidos.torneoId, torneo.id));
  const ids = [
    ...new Set(lista.flatMap((p) => [p.equipo1Id, p.equipo2Id, p.companero1Id, p.companero2Id]).filter((x) => x !== null)),
  ];
  const nombres = new Map(
    ids.length
      ? (await tx.select({ id: equipos.id, nombre: equipos.nombreEquipo }).from(equipos).where(inArray(equipos.id, ids))).map(
          (e) => [e.id, e.nombre] as const,
        )
      : [],
  );
  const etiquetas = etiquetasDePartidos(lista);
  // En el americano cada lado es una pareja: "Ana / Beto".
  const lado = (id: number, companero: number | null) =>
    companero === null ? nombres.get(id) : `${nombres.get(id)} / ${nombres.get(companero)}`;
  for (const p of lista) {
    if (p.bloqueoId === null) continue;
    const motivo = `Torneo: ${torneo.nombreTorneo} - ${
      p.equipo1Id !== null && p.equipo2Id !== null
        ? `${lado(p.equipo1Id, p.companero1Id)} vs ${lado(p.equipo2Id, p.companero2Id)}`
        : etiquetas.get(p.id)
    }`;
    await tx.update(bloqueos).set({ motivo }).where(eq(bloqueos.id, p.bloqueoId));
  }
}

// ---------------------------------------------------------------------------
// 1. Crear y editar el torneo
// ---------------------------------------------------------------------------

async function verificarCancha(tx: Tx, datos: DatosTorneo) {
  const [cancha] = await tx.select().from(canchas).where(eq(canchas.id, datos.canchaId));
  if (!cancha) throw new ErrorDeNegocio("La cancha elegida no existe.");
  if (datos.tipo === "americano" && cancha.tipoCancha !== "padel") {
    throw new ErrorDeNegocio("El formato americano se juega en la cancha de pádel.");
  }
}

/** El americano tiene su formato fijo desde que se crea; los demás lo eligen después. */
const formatoInicial = (datos: DatosTorneo): FormatoTorneo | null => (datos.tipo === "americano" ? "americano" : null);

export async function crearTorneo(datos: DatosTorneo): Promise<number> {
  return enTransaccion(async (tx) => {
    await verificarCancha(tx, datos);
    const [torneo] = await tx
      .insert(torneos)
      .values({
        nombreTorneo: datos.nombre,
        fechaTorneo: datos.fecha,
        canchaId: datos.canchaId,
        cantidadEquiposPrevista: datos.cantidadPrevista,
        estado: "inscripcion_abierta",
        formato: formatoInicial(datos),
      })
      .returning({ id: torneos.id });
    return torneo.id;
  });
}

/** Editar los datos (incluye "reprogramar" la cantidad prevista). Solo antes del fixture. */
export async function editarTorneo(id: number, datos: DatosTorneo) {
  await enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, id);
    exigirEstado(torneo, ESTADOS_ANTES_DEL_FIXTURE, "editar el torneo");
    await verificarCancha(tx, datos);
    // Pasar de equipos a americano (o al revés) solo se puede sin inscriptos:
    // en uno se anotan equipos y en el otro jugadores sueltos.
    const cambiaTipo = (torneo.formato === "americano") !== (datos.tipo === "americano");
    if (cambiaTipo) {
      const [alguno] = await tx.select({ id: inscripciones.id }).from(inscripciones).where(eq(inscripciones.torneoId, id)).limit(1);
      if (alguno) throw new ErrorDeNegocio("No se puede cambiar el tipo de torneo porque ya hay inscriptos.");
    }
    await tx
      .update(torneos)
      .set({
        ...(cambiaTipo && { formato: formatoInicial(datos), cantidadGrupos: null, clasificadosPorGrupo: null }),
        nombreTorneo: datos.nombre,
        fechaTorneo: datos.fecha,
        canchaId: datos.canchaId,
        cantidadEquiposPrevista: datos.cantidadPrevista,
      })
      .where(eq(torneos.id, id));
  });
}

/** Cambiar solo la cantidad de equipos prevista (opción del aviso "faltan equipos"). */
export async function reprogramarCantidad(id: number, cantidad: number) {
  if (!Number.isInteger(cantidad) || cantidad < 2) {
    throw new ErrorDeNegocio("La cantidad prevista tiene que ser un número mayor o igual a 2.");
  }
  await enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, id);
    exigirEstado(torneo, ESTADOS_ANTES_DEL_FIXTURE, "cambiar la cantidad prevista");
    if (torneo.formato === "americano") throw new ErrorDeNegocio("El americano se juega siempre con 8 jugadores.");
    await tx.update(torneos).set({ cantidadEquiposPrevista: cantidad }).where(eq(torneos.id, id));
  });
}

// ---------------------------------------------------------------------------
// 2. Inscribir equipos
// ---------------------------------------------------------------------------

/**
 * Un jugador no puede estar en dos equipos del mismo torneo (los rechazados no cuentan).
 * Devuelve el primer jugador repetido, si hay.
 */
async function jugadorEnOtroEquipo(tx: Tx, torneoId: number, dnis: string[]) {
  const [repetido] = await tx
    .select({ dni: jugadores.dni, equipo: equipos.nombreEquipo })
    .from(jugadores)
    .innerJoin(equipos, eq(equipos.id, jugadores.equipoId))
    .innerJoin(inscripciones, eq(inscripciones.equipoId, equipos.id))
    .where(
      and(
        eq(inscripciones.torneoId, torneoId),
        ne(inscripciones.estado, "rechazada"),
        inArray(jugadores.dni, dnis),
      ),
    )
    .limit(1);
  return repetido;
}

/**
 * Inscribe un equipo, que queda pendiente hasta que el admin lo acepte o lo rechace.
 * origen "admin": lo carga el admin desde el panel. "publico": es una solicitud desde la web.
 */
export async function inscribirEquipo(torneoId: number, datos: DatosEquipo, origen: "admin" | "publico") {
  await enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, torneoId);
    if (origen === "publico") {
      if (!recibeSolicitudes(torneo, hoy())) throw new ErrorDeNegocio("La inscripción de este torneo está cerrada.");
      const vigentes = await tx
        .select({ id: inscripciones.id })
        .from(inscripciones)
        .where(and(eq(inscripciones.torneoId, torneoId), ne(inscripciones.estado, "rechazada")));
      if (vigentes.length >= MAX_EQUIPOS_POR_TORNEO) {
        throw new ErrorDeNegocio("El torneo ya recibió el máximo de solicitudes.");
      }
    } else {
      exigirEstado(torneo, ["inscripcion_abierta"], "inscribir equipos");
    }

    // En el americano se anota un jugador por vez; en los demás formatos, un equipo.
    if (esIndividual(torneo) !== (datos.jugadores.length === 1)) {
      throw new ErrorDeNegocio(
        esIndividual(torneo)
          ? "En este torneo se anota un jugador por vez."
          : `Cada equipo tiene que tener al menos ${MIN_JUGADORES_POR_EQUIPO} jugadores.`,
      );
    }
    if (esIndividual(torneo) && (await idsAceptados(tx, torneoId)).length >= JUGADORES_AMERICANO) {
      throw new ErrorDeNegocio(`El cupo está completo: ya hay ${JUGADORES_AMERICANO} jugadores confirmados.`);
    }

    const repetido = await jugadorEnOtroEquipo(tx, torneoId, datos.jugadores.map((j) => j.dni));
    if (repetido) {
      // En la web no se dice en qué equipo está: es información de otras personas.
      const conEquipo = origen === "admin" ? ` con el equipo "${repetido.equipo}"` : "";
      throw new ErrorDeNegocio(`El jugador con DNI ${repetido.dni} ya está inscripto en este torneo${conEquipo}.`);
    }

    const [equipo] = await tx
      .insert(equipos)
      .values({ nombreEquipo: datos.nombre, telefono: datos.telefono, categoria: datos.categoria })
      .returning({ id: equipos.id });
    await tx.insert(jugadores).values(datos.jugadores.map((j) => ({ ...j, equipoId: equipo.id })));
    await tx.insert(inscripciones).values({ torneoId, equipoId: equipo.id, estado: "pendiente" });
  });
}

// ---------------------------------------------------------------------------
// 3. Evaluar las solicitudes y cerrar la inscripción
// ---------------------------------------------------------------------------

export async function cerrarInscripcion(id: number) {
  await enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, id);
    exigirEstado(torneo, ["inscripcion_abierta"], "cerrar la inscripción");
    await tx.update(torneos).set({ estado: "inscripcion_cerrada" }).where(eq(torneos.id, id));
  });
}

export async function reabrirInscripcion(id: number) {
  await enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, id);
    exigirEstado(torneo, ["inscripcion_cerrada"], "reabrir la inscripción");
    await tx.update(torneos).set({ estado: "inscripcion_abierta" }).where(eq(torneos.id, id));
  });
}

/** Aceptar o rechazar un equipo: se puede en cualquier momento antes de generar el fixture. */
export async function evaluarInscripcion(inscripcionId: number, estado: "aceptada" | "rechazada") {
  await enTransaccion(async (tx) => {
    const buscar = () => tx.select().from(inscripciones).where(eq(inscripciones.id, inscripcionId));
    const [previa] = await buscar();
    if (!previa) throw new ErrorDeNegocio("La inscripción no existe.");
    const torneo = await torneoBloqueado(tx, previa.torneoId);
    exigirEstado(torneo, ESTADOS_ANTES_DEL_FIXTURE, "evaluar inscripciones");

    // Si se acepta un equipo rechazado, sus jugadores pueden haberse anotado después en otro.
    const [inscripcion] = await buscar();
    if (estado === "aceptada" && inscripcion.estado === "rechazada") {
      const propios = await tx.select({ dni: jugadores.dni }).from(jugadores).where(eq(jugadores.equipoId, inscripcion.equipoId));
      const repetido = await jugadorEnOtroEquipo(tx, torneo.id, propios.map((j) => j.dni));
      if (repetido) {
        throw new ErrorDeNegocio(`El jugador con DNI ${repetido.dni} ya está en este torneo con el equipo "${repetido.equipo}".`);
      }
    }
    if (estado === "aceptada" && inscripcion.estado !== "aceptada" && torneo.formato === "americano") {
      if ((await idsAceptados(tx, torneo.id)).length >= JUGADORES_AMERICANO) {
        throw new ErrorDeNegocio(`Ya hay ${JUGADORES_AMERICANO} jugadores aceptados: es el cupo del americano.`);
      }
    }
    await tx.update(inscripciones).set({ estado }).where(eq(inscripciones.id, inscripcionId));
  });
}

// ---------------------------------------------------------------------------
// 4. Definir el formato
// ---------------------------------------------------------------------------

export async function definirFormato(id: number, config: ConfigFormato) {
  const esGrupos = config.formato === "grupos_eliminacion";
  if (esGrupos) {
    const g = config.cantidadGrupos ?? 0;
    const k = config.clasificadosPorGrupo ?? 0;
    if (!Number.isInteger(g) || !Number.isInteger(k) || g < 1 || k < 1) {
      throw new ErrorDeNegocio("Indicá la cantidad de grupos y cuántos clasifican por grupo.");
    }
    if (g * k < 2) throw new ErrorDeNegocio("Tienen que clasificar al menos 2 equipos en total.");
  }

  await enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, id);
    exigirEstado(torneo, ESTADOS_ANTES_DEL_FIXTURE, "cambiar el formato");
    if (torneo.formato === "americano" || config.formato === "americano") {
      throw new ErrorDeNegocio("El americano se elige al crear el torneo, en \"Tipo de torneo\".");
    }
    // Si ya se terminó de evaluar, se valida contra los equipos aceptados.
    if (torneo.estado === "inscripcion_cerrada" && (await cantidadPendientes(tx, id)) === 0) {
      const error = validarConfig(config, (await idsAceptados(tx, id)).length);
      if (error) throw new ErrorDeNegocio(error);
    }
    await tx
      .update(torneos)
      .set({
        formato: config.formato as FormatoTorneo,
        cantidadGrupos: esGrupos ? config.cantidadGrupos : null,
        clasificadosPorGrupo: esGrupos ? config.clasificadosPorGrupo : null,
      })
      .where(eq(torneos.id, id));
  });
}

// ---------------------------------------------------------------------------
// Eliminar
// ---------------------------------------------------------------------------

/**
 * Elimina el torneo con todo lo suyo: inscripciones, partidos, aviso y horarios bloqueados
 * (que vuelven a quedar libres para reservas). Los equipos y jugadores inscriptos son de
 * este torneo solamente, así que también se borran.
 */
export async function eliminarTorneo(id: number) {
  await enTransaccion(async (tx) => {
    await torneoBloqueado(tx, id); // si no existe, avisa
    const equiposDelTorneo = (
      await tx.select({ id: inscripciones.equipoId }).from(inscripciones).where(eq(inscripciones.torneoId, id))
    ).map((e) => e.id);
    // Borrar el torneo borra en cascada inscripciones, partidos, avisos y bloqueos.
    await tx.delete(torneos).where(eq(torneos.id, id));
    if (equiposDelTorneo.length > 0) await tx.delete(equipos).where(inArray(equipos.id, equiposDelTorneo));
  });
}

// ---------------------------------------------------------------------------
// 5. Generar el fixture y bloquear horarios de cancha para el torneo
// ---------------------------------------------------------------------------

export type Horario = { fecha: string; hora: string };

/** Estados en los que el admin puede sumar o liberar horarios del torneo. */
const ESTADOS_CON_HORARIOS: EstadoTorneo[] = ["fixture_generado", "publicado"];

/**
 * Bloquea en la cancha del torneo los horarios que eligió el admin. Son independientes de
 * los partidos: un partido suele durar menos que un turno, así que el admin bloquea los
 * horarios que le parezcan y los partidos se juegan en orden (#1, #2, #3...).
 */
async function bloquearHorarios(tx: Tx, torneo: Torneo, horarios: Horario[]): Promise<number> {
  const cancha = await bloquearCancha(tx, torneo.canchaId);
  const unicos = [...new Map(horarios.map((h) => [`${h.fecha} ${h.hora}`, h])).values()];

  for (const { fecha, hora } of unicos) {
    const franja = buscarFranja(cancha.tipoCancha, hora);
    if (!esFechaValida(fecha) || !franja) throw new ErrorDeNegocio(`El horario ${fecha} ${hora} no es válido.`);
    const texto = `del ${fechaCorta(fecha)} a las ${hora}`;
    if (yaPaso(fecha, hora)) throw new ErrorDeNegocio(`El horario ${texto} ya pasó.`);
    const conflicto = await buscarConflicto(tx, cancha.id, fecha, franja.inicio, franja.fin);
    if (conflicto) {
      throw new ErrorDeNegocio(
        `El horario ${texto} ya no está disponible (${conflicto === "turno" ? "lo reservó un cliente" : "está bloqueado"}). Elegí otro.`,
      );
    }
    await tx.insert(bloqueos).values({
      canchaId: cancha.id,
      fecha,
      horaInicio: franja.inicio,
      horaFin: franja.fin,
      motivo: `Torneo: ${torneo.nombreTorneo}`,
      torneoId: torneo.id,
    });
  }
  return unicos.length;
}

/** Genera los partidos (solo numerados, sin horario) y bloquea los horarios elegidos. */
export async function generarFixture(id: number, horarios: Horario[]): Promise<{ bloqueados: number }> {
  return enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, id);
    exigirEstado(torneo, ["inscripcion_cerrada"], "generar el fixture");
    const pendientes = await cantidadPendientes(tx, id);
    if (pendientes > 0) {
      throw new ErrorDeNegocio(
        pendientes === 1
          ? "Queda 1 inscripción sin evaluar. Aceptala o rechazala primero."
          : `Quedan ${pendientes} inscripciones sin evaluar. Aceptalas o rechazalas primero.`,
      );
    }
    if (!torneo.formato) {
      throw new ErrorDeNegocio("Formato de torneo no definido: elegí el formato antes de generar el fixture.");
    }
    const existentes = await tx.select({ id: partidos.id }).from(partidos).where(eq(partidos.torneoId, id));
    if (existentes.length > 0) throw new ErrorDeNegocio("El fixture de este torneo ya fue generado.");

    const config: ConfigFormato = {
      formato: torneo.formato,
      cantidadGrupos: torneo.cantidadGrupos,
      clasificadosPorGrupo: torneo.clasificadosPorGrupo,
    };
    const aceptados = await idsAceptados(tx, id);
    const error = validarConfig(config, aceptados.length);
    if (error) throw new ErrorDeNegocio(error);

    const plan = planificarFixture(config, aceptados);
    await tx.insert(partidos).values(plan.map((p) => ({ ...p, torneoId: id })));
    const bloqueados = await bloquearHorarios(tx, torneo, horarios);
    await tx.update(torneos).set({ estado: "fixture_generado" }).where(eq(torneos.id, id));
    return { bloqueados };
  });
}

/** Sumar más horarios bloqueados para el torneo, después de generar el fixture. */
export async function agregarHorarios(id: number, horarios: Horario[]): Promise<{ bloqueados: number }> {
  if (horarios.length === 0) throw new ErrorDeNegocio("Elegí al menos un horario.");
  return enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, id);
    exigirEstado(torneo, ESTADOS_CON_HORARIOS, "bloquear horarios");
    return { bloqueados: await bloquearHorarios(tx, torneo, horarios) };
  });
}

/** Liberar un horario del torneo que no se va a usar: vuelve a quedar disponible para reservas. */
export async function liberarHorario(bloqueoId: number) {
  await enTransaccion(async (tx) => {
    const [bloqueo] = await tx.select().from(bloqueos).where(eq(bloqueos.id, bloqueoId));
    if (!bloqueo || bloqueo.torneoId === null) throw new ErrorDeNegocio("El horario no existe.");
    // Los torneos anteriores tienen un bloqueo por partido: esos quedan como están.
    if (bloqueo.partidoId !== null) throw new ErrorDeNegocio("Este horario está asignado a un partido y no se puede liberar.");
    const torneo = await torneoBloqueado(tx, bloqueo.torneoId);
    exigirEstado(torneo, ESTADOS_CON_HORARIOS, "liberar horarios");
    await tx.delete(bloqueos).where(eq(bloqueos.id, bloqueoId));
  });
}

// ---------------------------------------------------------------------------
// 6. Publicar
// ---------------------------------------------------------------------------

export async function publicarTorneo(id: number) {
  await enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, id);
    exigirEstado(torneo, ["fixture_generado"], "publicar el torneo");
    const [cancha] = await tx.select().from(canchas).where(eq(canchas.id, torneo.canchaId));

    await tx.insert(avisos).values({
      torneoId: id,
      titulo: `Torneo ${torneo.nombreTorneo}`,
      descripcion:
        `El ${fechaLarga(torneo.fechaTorneo).toLowerCase()} arranca el torneo "${torneo.nombreTorneo}" ` +
        `en la cancha de ${NOMBRE_CANCHA[cancha.tipoCancha].toLowerCase()}. ` +
        `Ya está publicado el fixture con el orden de los partidos.`,
    });
    await tx.update(torneos).set({ estado: "publicado" }).where(eq(torneos.id, id));
  });
}

// ---------------------------------------------------------------------------
// 7. Resultados
// ---------------------------------------------------------------------------

/** ¿Ya se confirmaron los clasificados de los grupos? (algún partido de eliminación tiene equipos) */
async function eliminacionIniciada(tx: Tx, torneoId: number) {
  const elim = await tx
    .select({ e1: partidos.equipo1Id, e2: partidos.equipo2Id })
    .from(partidos)
    .where(and(eq(partidos.torneoId, torneoId), eq(partidos.fase, "eliminacion")));
  return elim.some((p) => p.e1 !== null || p.e2 !== null);
}

/**
 * Carga (o corrige) el resultado de un partido. `ganador` es el id del equipo ganador o
 * "empate" (solo en grupos de fútbol). En eliminación, el ganador pasa al partido siguiente.
 * Cuando todos los partidos tienen resultado, el torneo queda finalizado.
 */
export async function cargarResultado(
  partidoId: number,
  resultado: string,
  ganador: number | "empate",
): Promise<{ finalizado: boolean }> {
  if (!resultado.trim()) throw new ErrorDeNegocio("Escribí el resultado del partido.");

  return enTransaccion(async (tx) => {
    const [partido] = await tx.select().from(partidos).where(eq(partidos.id, partidoId));
    if (!partido) throw new ErrorDeNegocio("El partido no existe.");
    const torneo = await torneoBloqueado(tx, partido.torneoId);
    // En un torneo finalizado se permite corregir resultados (ej. un error de tipeo).
    exigirEstado(torneo, ["publicado", "finalizado"], "cargar resultados (el torneo tiene que estar publicado)");

    if (partido.fase === "americano") throw new ErrorDeNegocio("En el americano se cargan los games de cada pareja.");
    if (partido.equipo1Id === null || partido.equipo2Id === null) {
      throw new ErrorDeNegocio("Todavía no se conocen los dos equipos de este partido.");
    }

    const [cancha] = await tx.select().from(canchas).where(eq(canchas.id, torneo.canchaId));
    if (ganador === "empate") {
      if (partido.fase !== "grupos" || cancha.tipoCancha !== "futbol") {
        throw new ErrorDeNegocio("Solo los partidos de grupo de fútbol pueden terminar empatados.");
      }
    } else if (ganador !== partido.equipo1Id && ganador !== partido.equipo2Id) {
      throw new ErrorDeNegocio("Elegí cuál de los dos equipos ganó.");
    }
    const nuevoGanador = ganador === "empate" ? null : ganador;

    if (partido.fase === "grupos" && (await eliminacionIniciada(tx, torneo.id))) {
      throw new ErrorDeNegocio("Ya se confirmaron los clasificados: los resultados de grupos no se pueden cambiar.");
    }

    // En eliminación, el ganador pasa al partido siguiente (si no es la final).
    if (partido.fase === "eliminacion") {
      const sig = siguienteUbicacion(partido.ronda!, partido.posicion!);
      const [siguiente] = await tx
        .select()
        .from(partidos)
        .where(
          and(
            eq(partidos.torneoId, torneo.id),
            eq(partidos.fase, "eliminacion"),
            eq(partidos.ronda, sig.ronda),
            eq(partidos.posicion, sig.posicion),
          ),
        );
      if (siguiente) {
        if (siguiente.resultado && partido.ganadorId !== nuevoGanador) {
          throw new ErrorDeNegocio("No se puede cambiar el ganador: el partido siguiente ya tiene resultado.");
        }
        await tx
          .update(partidos)
          .set(sig.lado === 1 ? { equipo1Id: nuevoGanador } : { equipo2Id: nuevoGanador })
          .where(eq(partidos.id, siguiente.id));
      }
    }

    await tx
      .update(partidos)
      .set({ resultado: resultado.trim(), ganadorId: nuevoGanador, empate: ganador === "empate" })
      .where(eq(partidos.id, partidoId));
    await actualizarMotivos(tx, torneo);
    return finalizarSiTermino(tx, torneo.id);
  });
}

/** Cuando todos los partidos tienen resultado, el torneo queda finalizado. */
async function finalizarSiTermino(tx: Tx, torneoId: number): Promise<{ finalizado: boolean }> {
  const sinResultado = await tx
    .select({ id: partidos.id })
    .from(partidos)
    .where(and(eq(partidos.torneoId, torneoId), isNull(partidos.resultado)));
  if (sinResultado.length > 0) return { finalizado: false };
  await tx.update(torneos).set({ estado: "finalizado" }).where(eq(torneos.id, torneoId));
  return { finalizado: true };
}

/** Máximo de games que se pueden cargar por pareja (evita errores de tipeo). */
const MAX_GAMES = 30;

/**
 * Americano: carga (o corrige) los games de cada pareja. Gana la que hizo más games;
 * no hay empates. Cuando todos los partidos tienen resultado, el torneo queda finalizado.
 */
export async function cargarResultadoAmericano(
  partidoId: number,
  games1: number,
  games2: number,
): Promise<{ finalizado: boolean }> {
  for (const g of [games1, games2]) {
    if (!Number.isInteger(g) || g < 0 || g > MAX_GAMES) {
      throw new ErrorDeNegocio(`Los games tienen que ser números enteros entre 0 y ${MAX_GAMES}.`);
    }
  }
  if (games1 === games2) throw new ErrorDeNegocio("No puede haber empate: una de las parejas tiene que tener más games.");

  return enTransaccion(async (tx) => {
    const [partido] = await tx.select().from(partidos).where(eq(partidos.id, partidoId));
    if (!partido) throw new ErrorDeNegocio("El partido no existe.");
    if (partido.fase !== "americano") throw new ErrorDeNegocio("Este partido no es de un torneo americano.");
    const torneo = await torneoBloqueado(tx, partido.torneoId);
    exigirEstado(torneo, ["publicado", "finalizado"], "cargar resultados (el torneo tiene que estar publicado)");

    await tx
      .update(partidos)
      .set({
        games1,
        games2,
        resultado: `${games1}-${games2}`,
        // Se guarda el jugador "titular" del lado ganador: identifica a la pareja.
        ganadorId: games1 > games2 ? partido.equipo1Id : partido.equipo2Id,
      })
      .where(eq(partidos.id, partidoId));
    return finalizarSiTermino(tx, torneo.id);
  });
}

/**
 * Formato grupos + eliminación: con los grupos terminados, el admin confirma quiénes
 * clasifican (en orden: 1°, 2°...) y se completan los partidos de eliminación.
 */
export async function confirmarClasificados(torneoId: number, clasificados: Map<string, number[]>) {
  await enTransaccion(async (tx) => {
    const torneo = await torneoBloqueado(tx, torneoId);
    exigirEstado(torneo, ["publicado"], "confirmar los clasificados");
    if (torneo.formato !== "grupos_eliminacion") throw new ErrorDeNegocio("Este torneo no tiene fase de grupos.");
    if (await eliminacionIniciada(tx, torneoId)) throw new ErrorDeNegocio("Los clasificados ya fueron confirmados.");

    const deGrupos = await tx
      .select()
      .from(partidos)
      .where(and(eq(partidos.torneoId, torneoId), eq(partidos.fase, "grupos")));
    if (deGrupos.some((p) => !p.resultado)) {
      throw new ErrorDeNegocio("Todavía hay partidos de grupo sin resultado.");
    }

    // Validación: de cada grupo, k equipos distintos que pertenezcan a ese grupo.
    const k = torneo.clasificadosPorGrupo!;
    const letras = [...new Set(deGrupos.map((p) => p.grupo!))].sort();
    for (const letra of letras) {
      const elegidos = clasificados.get(letra) ?? [];
      const delGrupo = new Set(
        deGrupos.filter((p) => p.grupo === letra).flatMap((p) => [p.equipo1Id!, p.equipo2Id!]),
      );
      if (elegidos.length !== k || new Set(elegidos).size !== k || elegidos.some((id) => !delGrupo.has(id))) {
        throw new ErrorDeNegocio(
          `Elegí ${k === 1 ? "1 equipo" : `${k} equipos distintos`} del grupo ${letra}.`,
        );
      }
    }

    const semillas = semillasDesdeGrupos(new Map(letras.map((l) => [l, clasificados.get(l)!])));
    const cuadro = armarCuadro(semillas.length);
    for (let i = 0; i < semillas.length; i++) {
      const u = cuadro.ubicacionDeSemilla.get(i + 1)!;
      await tx
        .update(partidos)
        .set(u.lado === 1 ? { equipo1Id: semillas[i] } : { equipo2Id: semillas[i] })
        .where(
          and(
            eq(partidos.torneoId, torneoId),
            eq(partidos.fase, "eliminacion"),
            eq(partidos.ronda, u.ronda),
            eq(partidos.posicion, u.posicion),
          ),
        );
    }
    await actualizarMotivos(tx, torneo);
  });
}
