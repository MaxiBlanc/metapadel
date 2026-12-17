/**
 * Armado del fixture: funciones puras (sin base de datos), fáciles de leer y de probar.
 *
 * FORMATOS
 *  - eliminacion_directa: cuadro de eliminación con todos los equipos aceptados.
 *  - grupos_eliminacion:  fase de grupos (todos contra todos dentro de cada grupo) y después
 *                         un cuadro de eliminación con los que clasifican de cada grupo.
 *
 *  - americano:          8 jugadores individuales, 7 rondas de 2 partidos (14 en total). Cada
 *                         jugador forma pareja una vez con cada uno de los otros 7.
 *
 * CUADRO DE ELIMINACIÓN
 * Con N participantes se arma un cuadro del tamaño de la potencia de 2 siguiente (P).
 * Si N no es potencia de 2, sobran P − N lugares: esos son "pases libres" (el equipo pasa
 * directo a la 2ª ronda). En total siempre hay N − 1 partidos de eliminación.
 */
import type { FasePartido, FormatoTorneo } from "@/lib/db/schema";

export type PartidoPlanificado = {
  numero: number;
  fase: FasePartido;
  grupo: string | null;
  ronda: number | null;
  posicion: number | null;
  equipo1Id: number | null;
  equipo2Id: number | null;
  /** Solo en el formato americano: el compañero de cada lado. */
  companero1Id?: number | null;
  companero2Id?: number | null;
};

/** Lugar de un equipo dentro del cuadro: partido (ronda + posición) y lado (1 o 2). */
export type Ubicacion = { ronda: number; posicion: number; lado: 1 | 2 };

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

/** Mezcla una lista al azar (sorteo). Devuelve una copia. */
export function sortear<T>(lista: T[], azar: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** 5 → 8, 8 → 8, 2 → 2 */
function potenciaDeDosSiguiente(n: number): number {
  let p = 2;
  while (p < n) p *= 2;
  return p;
}

/**
 * Orden de las "semillas" en el cuadro para que la 1 y la 2 recién se crucen en la final.
 * P=4 → [1, 4, 2, 3]   (partidos: 1 vs 4 y 2 vs 3)
 * P=8 → [1, 8, 4, 5, 2, 7, 3, 6]
 */
function ordenDeSemillas(p: number): number[] {
  let orden = [1];
  while (orden.length < p) {
    const total = orden.length * 2 + 1;
    orden = orden.flatMap((s) => [s, total - s]);
  }
  return orden;
}

/** Nombre de la ronda: "Final", "Semifinal", "Cuartos de final"... */
export function nombreRonda(ronda: number, totalRondas: number): string {
  const partidosEnLaRonda = 2 ** (totalRondas - ronda);
  if (partidosEnLaRonda === 1) return "Final";
  if (partidosEnLaRonda === 2) return "Semifinal";
  if (partidosEnLaRonda === 4) return "Cuartos de final";
  if (partidosEnLaRonda === 8) return "Octavos de final";
  return `Ronda ${ronda}`;
}

/**
 * Nombre de cada partido para mostrar: "Grupo A", "Cuartos de final 2", "Semifinal 1", "Final".
 * Dentro de una ronda se numeran en orden (los pases libres no cuentan).
 */
export function etiquetasDePartidos(
  partidos: { id: number; fase: FasePartido; grupo: string | null; ronda: number | null; posicion: number | null }[],
): Map<number, string> {
  const etiquetas = new Map<number, string>();
  const eliminacion = partidos
    .filter((p) => p.fase === "eliminacion")
    .sort((a, b) => a.ronda! - b.ronda! || a.posicion! - b.posicion!);
  const totalRondas = Math.max(0, ...eliminacion.map((p) => p.ronda!));
  const totalPorRonda = Map.groupBy(eliminacion, (p) => p.ronda!);

  for (const p of partidos.filter((x) => x.fase === "grupos")) etiquetas.set(p.id, `Grupo ${p.grupo}`);
  for (const p of partidos.filter((x) => x.fase === "americano")) {
    etiquetas.set(p.id, `Ronda ${p.ronda} · Partido ${p.posicion}`);
  }
  for (const [ronda, lista] of totalPorRonda) {
    const nombre = nombreRonda(ronda, totalRondas);
    lista.forEach((p, i) => etiquetas.set(p.id, lista.length > 1 ? `${nombre} ${i + 1}` : nombre));
  }
  return etiquetas;
}

/** El ganador del partido (ronda, posición) pasa a este lugar de la ronda siguiente. */
export function siguienteUbicacion(ronda: number, posicion: number): Ubicacion {
  return { ronda: ronda + 1, posicion: Math.floor(posicion / 2), lado: posicion % 2 === 0 ? 1 : 2 };
}

// ---------------------------------------------------------------------------
// Cuadro de eliminación
// ---------------------------------------------------------------------------

export type Cuadro = {
  totalRondas: number;
  /** Partidos que se juegan (sin contar los pases libres), ordenados por ronda y posición. */
  partidos: { ronda: number; posicion: number }[];
  /** Dónde entra cada semilla (1 = la primera). Los que tienen pase libre arrancan en la ronda 2. */
  ubicacionDeSemilla: Map<number, Ubicacion>;
};

export function armarCuadro(participantes: number): Cuadro {
  if (participantes < 2) throw new Error("Se necesitan al menos 2 participantes.");
  const p = potenciaDeDosSiguiente(participantes);
  const totalRondas = Math.log2(p);
  const orden = ordenDeSemillas(p);
  const partidos: Cuadro["partidos"] = [];
  const ubicacionDeSemilla = new Map<number, Ubicacion>();

  // Ronda 1: se emparejan las semillas de a dos.
  for (let posicion = 0; posicion < p / 2; posicion++) {
    const a = orden[posicion * 2];
    const b = orden[posicion * 2 + 1];
    if (a <= participantes && b <= participantes) {
      partidos.push({ ronda: 1, posicion });
      ubicacionDeSemilla.set(a, { ronda: 1, posicion, lado: 1 });
      ubicacionDeSemilla.set(b, { ronda: 1, posicion, lado: 2 });
    } else {
      // Pase libre: el equipo que existe pasa directo a la ronda 2.
      ubicacionDeSemilla.set(Math.min(a, b), siguienteUbicacion(1, posicion));
    }
  }
  // Rondas siguientes: siempre se juegan todos sus partidos.
  for (let ronda = 2; ronda <= totalRondas; ronda++) {
    for (let posicion = 0; posicion < p / 2 ** ronda; posicion++) {
      partidos.push({ ronda, posicion });
    }
  }
  return { totalRondas, partidos, ubicacionDeSemilla };
}

/** Partidos de eliminación con los equipos ya ubicados (o null si todavía no se conocen). */
function partidosDeEliminacion(cuadro: Cuadro, semillas: (number | null)[]) {
  const equipos = new Map<string, { equipo1Id: number | null; equipo2Id: number | null }>();
  const clave = (ronda: number, posicion: number) => `${ronda}-${posicion}`;
  for (const p of cuadro.partidos) equipos.set(clave(p.ronda, p.posicion), { equipo1Id: null, equipo2Id: null });

  semillas.forEach((equipoId, i) => {
    const u = cuadro.ubicacionDeSemilla.get(i + 1)!;
    const lugar = equipos.get(clave(u.ronda, u.posicion))!;
    if (u.lado === 1) lugar.equipo1Id = equipoId;
    else lugar.equipo2Id = equipoId;
  });

  return cuadro.partidos.map((p) => ({ ...p, ...equipos.get(clave(p.ronda, p.posicion))! }));
}

// ---------------------------------------------------------------------------
// Fase de grupos
// ---------------------------------------------------------------------------

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Reparte los equipos (ya sorteados) en G grupos: A, B, C... */
export function repartirEnGrupos(equipos: number[], cantidadGrupos: number): Map<string, number[]> {
  const grupos = new Map<string, number[]>();
  for (let g = 0; g < cantidadGrupos; g++) grupos.set(LETRAS[g], []);
  equipos.forEach((id, i) => grupos.get(LETRAS[i % cantidadGrupos])!.push(id));
  return grupos;
}

/**
 * Todos contra todos dentro de un grupo, ordenado por fechas ("jornadas") con el método del
 * círculo, para que un equipo no juegue todos sus partidos seguidos.
 */
export function todosContraTodos(equipos: number[]): [number, number][][] {
  const lista: (number | null)[] = equipos.length % 2 === 0 ? [...equipos] : [...equipos, null];
  const n = lista.length;
  const jornadas: [number, number][][] = [];
  for (let j = 0; j < n - 1; j++) {
    const jornada: [number, number][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = lista[i];
      const b = lista[n - 1 - i];
      if (a !== null && b !== null) jornada.push([a, b]);
    }
    jornadas.push(jornada);
    // Rotación: el primero queda fijo, el resto gira una posición.
    lista.splice(1, 0, lista.pop()!);
  }
  return jornadas;
}

// ---------------------------------------------------------------------------
// Formato americano
// ---------------------------------------------------------------------------

export const JUGADORES_AMERICANO = 8;

type Pareja = [number, number];

/**
 * Rondas del americano: en cada una, 2 partidos de pareja contra pareja. Los números son
 * los lugares 1 a 8 (a cada jugador le toca un lugar por sorteo). Con esta tabla:
 *  - cada jugador forma pareja exactamente una vez con cada uno de los otros 7, y
 *  - se enfrenta exactamente 2 veces con cada uno de los otros 7 (14 rivales en total).
 * La comprobación automática está en las pruebas del formato.
 */
export const RONDAS_AMERICANO: [Pareja, Pareja][][] = [
  [[[1, 2], [3, 4]], [[5, 6], [7, 8]]],
  [[[1, 3], [5, 7]], [[2, 4], [6, 8]]],
  [[[1, 4], [5, 8]], [[2, 3], [6, 7]]],
  [[[1, 5], [2, 6]], [[3, 7], [4, 8]]],
  [[[1, 6], [3, 8]], [[2, 5], [4, 7]]],
  [[[1, 7], [4, 6]], [[2, 8], [3, 5]]],
  [[[1, 8], [2, 7]], [[3, 6], [4, 5]]],
];

export type FilaAmericano = {
  jugadorId: number;
  jugados: number;
  ganados: number;
  perdidos: number;
  gamesAFavor: number;
  gamesEnContra: number;
};

type PartidoAmericano = {
  equipo1Id: number | null;
  companero1Id: number | null;
  equipo2Id: number | null;
  companero2Id: number | null;
  games1: number | null;
  games2: number | null;
};

/**
 * Tabla del americano: cada jugador suma los partidos que ganó su pareja. Si empatan en
 * partidos ganados, desempata la diferencia de games y después los games a favor.
 */
export function tablaAmericano(jugadores: number[], partidos: PartidoAmericano[]): FilaAmericano[] {
  const filas = new Map<number, FilaAmericano>(
    jugadores.map((id) => [id, { jugadorId: id, jugados: 0, ganados: 0, perdidos: 0, gamesAFavor: 0, gamesEnContra: 0 }]),
  );
  for (const p of partidos) {
    if (p.games1 === null || p.games2 === null) continue;
    const lados = [
      { ids: [p.equipo1Id, p.companero1Id], propios: p.games1, ajenos: p.games2 },
      { ids: [p.equipo2Id, p.companero2Id], propios: p.games2, ajenos: p.games1 },
    ];
    for (const lado of lados) {
      for (const id of lado.ids) {
        const fila = id === null ? undefined : filas.get(id);
        if (!fila) continue;
        fila.jugados++;
        if (lado.propios > lado.ajenos) fila.ganados++;
        else fila.perdidos++;
        fila.gamesAFavor += lado.propios;
        fila.gamesEnContra += lado.ajenos;
      }
    }
  }
  const diferencia = (f: FilaAmericano) => f.gamesAFavor - f.gamesEnContra;
  return [...filas.values()].sort(
    (a, b) => b.ganados - a.ganados || diferencia(b) - diferencia(a) || b.gamesAFavor - a.gamesAFavor,
  );
}

/** ¿Empatan en todos los criterios de la tabla? (para no nombrar un campeón si hay empate) */
export function empatadosEnTabla(a: FilaAmericano, b: FilaAmericano): boolean {
  return a.ganados === b.ganados && a.gamesAFavor === b.gamesAFavor && a.gamesEnContra === b.gamesEnContra;
}

// ---------------------------------------------------------------------------
// Validación de la configuración y plan completo
// ---------------------------------------------------------------------------

export type ConfigFormato = {
  formato: FormatoTorneo;
  cantidadGrupos?: number | null;
  clasificadosPorGrupo?: number | null;
};

/** Devuelve un mensaje de error si la configuración no sirve para esa cantidad de equipos. */
export function validarConfig(config: ConfigFormato, cantidadEquipos: number): string | null {
  if (config.formato === "americano") {
    return cantidadEquipos === JUGADORES_AMERICANO
      ? null
      : `El formato americano se juega con exactamente ${JUGADORES_AMERICANO} jugadores aceptados (hay ${cantidadEquipos}).`;
  }
  if (cantidadEquipos < 2) return "Se necesitan al menos 2 equipos aceptados para armar el fixture.";
  if (config.formato === "eliminacion_directa") return null;

  const g = config.cantidadGrupos ?? 0;
  const k = config.clasificadosPorGrupo ?? 0;
  if (g < 1 || k < 1) return "Indicá la cantidad de grupos y cuántos clasifican por grupo.";
  const grupoMasChico = Math.floor(cantidadEquipos / g);
  if (grupoMasChico < 2) {
    return `Con ${cantidadEquipos} equipos no alcanza para ${g} grupos (cada grupo necesita al menos 2 equipos).`;
  }
  if (k >= grupoMasChico) {
    return `Con grupos de ${grupoMasChico} equipos, pueden clasificar como máximo ${grupoMasChico - 1} por grupo.`;
  }
  if (g * k < 2) return "Tienen que clasificar al menos 2 equipos en total para jugar la eliminación.";
  return null;
}

/** Cantidad total de partidos que tendrá el torneo. */
export function contarPartidos(config: ConfigFormato, cantidadEquipos: number): number {
  if (config.formato === "eliminacion_directa") return cantidadEquipos - 1;
  if (config.formato === "americano") return RONDAS_AMERICANO.length * 2;
  const grupos = repartirEnGrupos(
    Array.from({ length: cantidadEquipos }, (_, i) => i),
    config.cantidadGrupos!,
  );
  let deGrupos = 0;
  for (const e of grupos.values()) deGrupos += (e.length * (e.length - 1)) / 2;
  return deGrupos + config.cantidadGrupos! * config.clasificadosPorGrupo! - 1;
}

/**
 * Plan completo de partidos, numerados en el orden en que se juegan:
 * primero los de grupos (por jornada), después la eliminación ronda por ronda.
 */
export function planificarFixture(
  config: ConfigFormato,
  equiposAceptados: number[],
  azar: () => number = Math.random,
): PartidoPlanificado[] {
  const error = validarConfig(config, equiposAceptados.length);
  if (error) throw new Error(error);
  const sorteados = sortear(equiposAceptados, azar);
  const plan: Omit<PartidoPlanificado, "numero">[] = [];

  if (config.formato === "americano") {
    // Los jugadores sorteados ocupan los lugares 1 a 8 de la tabla de rondas.
    const jugador = (lugar: number) => sorteados[lugar - 1];
    RONDAS_AMERICANO.forEach((ronda, r) =>
      ronda.forEach(([[a, b], [c, d]], i) =>
        plan.push({
          fase: "americano",
          grupo: null,
          ronda: r + 1,
          posicion: i + 1,
          equipo1Id: jugador(a),
          companero1Id: jugador(b),
          equipo2Id: jugador(c),
          companero2Id: jugador(d),
        }),
      ),
    );
  } else if (config.formato === "eliminacion_directa") {
    const cuadro = armarCuadro(sorteados.length);
    for (const p of partidosDeEliminacion(cuadro, sorteados)) {
      plan.push({ fase: "eliminacion", grupo: null, ...p });
    }
  } else {
    const grupos = repartirEnGrupos(sorteados, config.cantidadGrupos!);
    const jornadasPorGrupo = [...grupos].map(([letra, eq]) => ({ letra, jornadas: todosContraTodos(eq) }));
    const maxJornadas = Math.max(...jornadasPorGrupo.map((g) => g.jornadas.length));
    // Se intercalan los grupos: jornada 1 de A, de B..., después jornada 2 de A, de B...
    for (let j = 0; j < maxJornadas; j++) {
      for (const { letra, jornadas } of jornadasPorGrupo) {
        for (const [a, b] of jornadas[j] ?? []) {
          plan.push({ fase: "grupos", grupo: letra, ronda: null, posicion: null, equipo1Id: a, equipo2Id: b });
        }
      }
    }
    // Cuadro de eliminación vacío: se completa cuando el admin confirma los clasificados.
    const clasificados = config.cantidadGrupos! * config.clasificadosPorGrupo!;
    const cuadro = armarCuadro(clasificados);
    for (const p of partidosDeEliminacion(cuadro, Array(clasificados).fill(null))) {
      plan.push({ fase: "eliminacion", grupo: null, ...p });
    }
  }
  return plan.map((p, i) => ({ ...p, numero: i + 1 }));
}

/**
 * Orden de semillas para la eliminación a partir de los clasificados de cada grupo:
 * primero todos los 1° (A, B, C...), después todos los 2°, etc.
 * Así, con 2 grupos y 2 clasificados, las semis son 1°A vs 2°B y 1°B vs 2°A.
 */
export function semillasDesdeGrupos(clasificadosPorGrupo: Map<string, number[]>): number[] {
  const grupos = [...clasificadosPorGrupo.keys()].sort();
  const k = clasificadosPorGrupo.get(grupos[0])?.length ?? 0;
  const semillas: number[] = [];
  for (let puesto = 0; puesto < k; puesto++) {
    for (const g of grupos) semillas.push(clasificadosPorGrupo.get(g)![puesto]);
  }
  return semillas;
}

// ---------------------------------------------------------------------------
// Tabla de posiciones de un grupo
// ---------------------------------------------------------------------------

export type FilaTabla = {
  equipoId: number;
  jugados: number;
  ganados: number;
  empatados: number;
  perdidos: number;
  puntos: number;
};

/** Tabla de un grupo: 3 puntos por partido ganado y 1 por empate (los empates solo existen en fútbol). */
export function tablaDeGrupo(
  equipos: number[],
  partidos: { equipo1Id: number | null; equipo2Id: number | null; resultado: string | null; ganadorId: number | null; empate: boolean }[],
): FilaTabla[] {
  const filas = new Map<number, FilaTabla>(
    equipos.map((id) => [id, { equipoId: id, jugados: 0, ganados: 0, empatados: 0, perdidos: 0, puntos: 0 }]),
  );
  for (const p of partidos) {
    if (!p.resultado || p.equipo1Id === null || p.equipo2Id === null) continue;
    const a = filas.get(p.equipo1Id);
    const b = filas.get(p.equipo2Id);
    if (!a || !b) continue;
    a.jugados++;
    b.jugados++;
    if (p.empate) {
      a.empatados++;
      b.empatados++;
      a.puntos++;
      b.puntos++;
    } else if (p.ganadorId !== null) {
      const [ganador, perdedor] = p.ganadorId === a.equipoId ? [a, b] : [b, a];
      ganador.ganados++;
      ganador.puntos += 3;
      perdedor.perdidos++;
    }
  }
  return [...filas.values()].sort((x, y) => y.puntos - x.puntos || y.ganados - x.ganados);
}
