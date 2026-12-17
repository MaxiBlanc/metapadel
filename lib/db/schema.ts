/**
 * Esquema completo de la base de datos de MetaPadel.
 *
 * Convenciones:
 * - Los nombres de tablas y columnas están en snake_case (como en la documentación).
 *   En TypeScript se acceden en camelCase (ej. turnos.fechaTurno).
 * - Los "estados" y "tipos" son columnas de texto con un CHECK que limita los valores
 *   permitidos. Las listas de valores se exportan para reutilizarlas en la app.
 */
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  time,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Valores permitidos
// ---------------------------------------------------------------------------

export const TIPOS_CANCHA = ["padel", "futbol"] as const;
export const ESTADOS_TORNEO = [
  "inscripcion_abierta",
  "inscripcion_cerrada",
  "fixture_generado",
  "publicado",
  "finalizado",
] as const;
export const ESTADOS_INSCRIPCION = ["pendiente", "aceptada", "rechazada"] as const;
export const TIPOS_MOVIMIENTO = ["ingreso", "egreso"] as const;
export const TIPOS_NOTIFICACION = ["nueva_reserva", "recordatorio"] as const;
export const FORMATOS_TORNEO = ["eliminacion_directa", "grupos_eliminacion", "americano"] as const;
export const FASES_PARTIDO = ["grupos", "eliminacion", "americano"] as const;
export const TIPOS_FIJO = ["turno", "bloqueo"] as const;

export type TipoCancha = (typeof TIPOS_CANCHA)[number];
export type EstadoTorneo = (typeof ESTADOS_TORNEO)[number];
export type EstadoInscripcion = (typeof ESTADOS_INSCRIPCION)[number];
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];
export type TipoNotificacion = (typeof TIPOS_NOTIFICACION)[number];
export type FormatoTorneo = (typeof FORMATOS_TORNEO)[number];
export type FasePartido = (typeof FASES_PARTIDO)[number];
export type TipoFijo = (typeof TIPOS_FIJO)[number];

/** Arma "columna IN ('a', 'b', ...)" para usar dentro de un CHECK. */
const enLista = (columna: AnyPgColumn, valores: readonly string[]) =>
  sql`${columna} in (${sql.raw(valores.map((v) => `'${v}'`).join(", "))})`;

// ---------------------------------------------------------------------------
// Administradores
// ---------------------------------------------------------------------------

export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Canchas (exactamente 2 filas: padel y futbol)
// El UNIQUE + CHECK sobre tipo_cancha hacen imposible tener una tercera cancha.
// ---------------------------------------------------------------------------

export const canchas = pgTable(
  "canchas",
  {
    id: serial("id").primaryKey(),
    tipoCancha: text("tipo_cancha").$type<TipoCancha>().notNull().unique(),
    precioTurno: numeric("precio_turno", { precision: 12, scale: 2, mode: "number" }).notNull(),
  },
  (t) => [
    check("canchas_tipo_check", enLista(t.tipoCancha, TIPOS_CANCHA)),
    check("canchas_precio_check", sql`${t.precioTurno} >= 0`),
  ],
);

// ---------------------------------------------------------------------------
// Usuarios (clientes que reservan)
// ---------------------------------------------------------------------------

export const usuarios = pgTable("usuarios", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  telefono: text("telefono").notNull(),
  // Único: si un cliente vuelve a reservar con el mismo gmail, se reutiliza su registro.
  // Se guarda siempre en minúsculas.
  gmail: text("gmail").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Turnos
// ---------------------------------------------------------------------------

/**
 * Turno o bloqueo fijo: se repite todas las semanas el mismo día y horario, sin fecha de fin,
 * hasta que el admin lo elimina. Cada semana es un turno o bloqueo común (con fijoId), que el
 * sistema va creando por adelantado (ver lib/fijos/servicio.ts).
 */
export const fijos = pgTable(
  "fijos",
  {
    id: serial("id").primaryKey(),
    tipo: text("tipo").$type<TipoFijo>().notNull(),
    canchaId: integer("cancha_id")
      .notNull()
      .references(() => canchas.id, { onDelete: "restrict" }),
    /** 0 = domingo, 1 = lunes, ..., 6 = sábado */
    diaSemana: integer("dia_semana").notNull(),
    horaInicio: time("hora_inicio").notNull(),
    horaFin: time("hora_fin").notNull(),
    /** Turno fijo: el cliente. */
    usuarioId: integer("usuario_id").references(() => usuarios.id, { onDelete: "set null" }),
    /** Bloqueo fijo: el motivo (ej. "Clase de pádel"). */
    motivo: text("motivo"),
    /** Primera fecha en que se aplica. */
    desde: date("desde").notNull(),
    /** Hasta qué fecha ya se crearon las semanas (null: todavía ninguna). */
    generadoHasta: date("generado_hasta"),
    /** false = eliminado por el admin: no se crean más semanas. */
    activo: boolean("activo").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("fijos_tipo_check", enLista(t.tipo, TIPOS_FIJO)),
    check("fijos_dia_check", sql`${t.diaSemana} between 0 and 6`),
    check("fijos_horario_check", sql`${t.horaFin} > ${t.horaInicio}`),
  ],
);

export const turnos = pgTable(
  "turnos",
  {
    id: serial("id").primaryKey(),
    canchaId: integer("cancha_id")
      .notNull()
      .references(() => canchas.id, { onDelete: "restrict" }),
    usuarioId: integer("usuario_id").references(() => usuarios.id, { onDelete: "set null" }),
    fechaTurno: date("fecha_turno").notNull(),
    horaInicio: time("hora_inicio").notNull(),
    horaFin: time("hora_fin").notNull(),
    /** Precio de la cancha al momento de reservar: si después cambia, este turno no se ve afectado. */
    precio: numeric("precio", { precision: 12, scale: 2, mode: "number" }).notNull(),
    /** true = vigente/reservado, false = cancelado */
    estado: boolean("estado").notNull().default(true),
    /** Momento en que se informó la cancelación (null si el turno sigue vigente). */
    fechaCancelacion: timestamp("fecha_cancelacion", { withTimezone: true }),
    /**
     * true si se canceló con menos de 24hs de anticipación: según la política del negocio
     * corresponde cobrar el 50% (lo cobra el admin a mano, el sistema solo deja la marca).
     */
    cobroPendiente50: boolean("cobro_pendiente_50").notNull().default(false),
    /** Si el turno lo generó un turno fijo semanal. */
    fijoId: integer("fijo_id").references((): AnyPgColumn => fijos.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Consulta de disponibilidad: "turnos de la cancha X en la fecha Y".
    index("turnos_cancha_fecha_idx").on(t.canchaId, t.fechaTurno),
    index("turnos_usuario_idx").on(t.usuarioId),
    // Evita reservar dos veces el mismo horario (los cancelados no cuentan).
    uniqueIndex("turnos_sin_doble_reserva_idx")
      .on(t.canchaId, t.fechaTurno, t.horaInicio)
      .where(sql`${t.estado} = true`),
    check("turnos_horario_check", sql`${t.horaFin} > ${t.horaInicio}`),
  ],
);

// ---------------------------------------------------------------------------
// Bloqueos de cancha (clases, partidos de torneo, mantenimiento, etc.)
// ---------------------------------------------------------------------------

export const bloqueos = pgTable(
  "bloqueos",
  {
    id: serial("id").primaryKey(),
    canchaId: integer("cancha_id")
      .notNull()
      .references(() => canchas.id, { onDelete: "restrict" }),
    fecha: date("fecha").notNull(),
    horaInicio: time("hora_inicio").notNull(),
    horaFin: time("hora_fin").notNull(),
    motivo: text("motivo").notNull(),
    // Referencia circular con partidos: se usa una función para resolverla.
    partidoId: integer("partido_id").references((): AnyPgColumn => partidos.id, {
      onDelete: "set null",
    }),
    /**
     * Horario bloqueado para un torneo (el admin elige cuántos y cuáles; no se asignan a un
     * partido). Los torneos anteriores tienen además partidoId: un bloqueo por partido.
     */
    torneoId: integer("torneo_id").references((): AnyPgColumn => torneos.id, { onDelete: "cascade" }),
    /** Si el bloqueo lo generó un bloqueo fijo semanal. */
    fijoId: integer("fijo_id").references((): AnyPgColumn => fijos.id, { onDelete: "set null" }),
  },
  (t) => [
    index("bloqueos_cancha_fecha_idx").on(t.canchaId, t.fecha),
    check("bloqueos_horario_check", sql`${t.horaFin} > ${t.horaInicio}`),
  ],
);

// ---------------------------------------------------------------------------
// Torneos
// ---------------------------------------------------------------------------

export const torneos = pgTable(
  "torneos",
  {
    id: serial("id").primaryKey(),
    nombreTorneo: text("nombre_torneo").notNull(),
    fechaTorneo: date("fecha_torneo").notNull(),
    canchaId: integer("cancha_id")
      .notNull()
      .references(() => canchas.id, { onDelete: "restrict" }),
    /** null hasta que el admin lo defina */
    formato: text("formato").$type<FormatoTorneo>(),
    cantidadEquiposPrevista: integer("cantidad_equipos_prevista").notNull(),
    estado: text("estado").$type<EstadoTorneo>().notNull().default("inscripcion_abierta"),
    /** Solo para el formato 'grupos_eliminacion': cantidad de grupos. */
    cantidadGrupos: integer("cantidad_grupos"),
    /** Solo para el formato 'grupos_eliminacion': cuántos pasan de cada grupo. */
    clasificadosPorGrupo: integer("clasificados_por_grupo"),
  },
  (t) => [
    index("torneos_fecha_idx").on(t.fechaTorneo),
    check("torneos_estado_check", enLista(t.estado, ESTADOS_TORNEO)),
    check("torneos_cantidad_check", sql`${t.cantidadEquiposPrevista} >= 2`),
    check(
      "torneos_formato_check",
      sql`${t.formato} is null or ${enLista(t.formato, FORMATOS_TORNEO)}`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Equipos y jugadores
// ---------------------------------------------------------------------------

export const equipos = pgTable("equipos", {
  id: serial("id").primaryKey(),
  nombreEquipo: text("nombre_equipo").notNull(),
  telefono: text("telefono").notNull(),
  categoria: text("categoria").notNull(),
});

export const jugadores = pgTable(
  "jugadores",
  {
    id: serial("id").primaryKey(),
    equipoId: integer("equipo_id")
      .notNull()
      .references(() => equipos.id, { onDelete: "cascade" }),
    dni: varchar("dni", { length: 8 }).notNull(),
    nombre: text("nombre").notNull(),
  },
  (t) => [
    index("jugadores_equipo_idx").on(t.equipoId),
    check("jugadores_dni_check", sql`${t.dni} ~ '^[0-9]{8}$'`),
  ],
);

// ---------------------------------------------------------------------------
// Inscripciones de equipos a torneos
// ---------------------------------------------------------------------------

export const inscripciones = pgTable(
  "inscripciones",
  {
    id: serial("id").primaryKey(),
    torneoId: integer("torneo_id")
      .notNull()
      .references(() => torneos.id, { onDelete: "cascade" }),
    equipoId: integer("equipo_id")
      .notNull()
      .references(() => equipos.id, { onDelete: "cascade" }),
    fechaInscripcion: timestamp("fecha_inscripcion", { withTimezone: true })
      .notNull()
      .defaultNow(),
    estado: text("estado").$type<EstadoInscripcion>().notNull().default("pendiente"),
  },
  (t) => [
    // Un equipo se inscribe una sola vez a cada torneo.
    uniqueIndex("inscripciones_torneo_equipo_idx").on(t.torneoId, t.equipoId),
    check("inscripciones_estado_check", enLista(t.estado, ESTADOS_INSCRIPCION)),
  ],
);

// ---------------------------------------------------------------------------
// Partidos de torneo
// ---------------------------------------------------------------------------

export const partidos = pgTable(
  "partidos",
  {
    id: serial("id").primaryKey(),
    torneoId: integer("torneo_id")
      .notNull()
      .references(() => torneos.id, { onDelete: "cascade" }),
    /** Número de partido dentro del torneo (1, 2, 3...): también es el orden en que se juega. */
    numero: integer("numero").notNull(),
    fase: text("fase").$type<FasePartido>().notNull(),
    /** Letra del grupo ("A", "B"...), solo en la fase de grupos. */
    grupo: text("grupo"),
    /** Ronda de la eliminación (1 = primera ronda) y posición dentro de esa ronda. */
    ronda: integer("ronda"),
    posicion: integer("posicion"),
    // Los equipos pueden ser null en rondas que todavía no se jugaron (ej. "Semifinal 1").
    equipo1Id: integer("equipo1_id").references(() => equipos.id, { onDelete: "restrict" }),
    equipo2Id: integer("equipo2_id").references(() => equipos.id, { onDelete: "restrict" }),
    /**
     * Solo en el formato americano: cada "equipo" es un jugador y cada lado es una pareja.
     * Lado 1 = equipo1 + compañero1, lado 2 = equipo2 + compañero2.
     */
    companero1Id: integer("companero1_id").references(() => equipos.id, { onDelete: "restrict" }),
    companero2Id: integer("companero2_id").references(() => equipos.id, { onDelete: "restrict" }),
    /** Solo en el formato americano: games de cada lado (desempatan la tabla). */
    games1: integer("games1"),
    games2: integer("games2"),
    fechaPartido: date("fecha_partido"),
    horaPartido: time("hora_partido"),
    resultado: text("resultado"),
    /** Ganador, lo marca el admin al cargar el resultado (null si aún no se jugó o si fue empate). */
    ganadorId: integer("ganador_id").references(() => equipos.id, { onDelete: "restrict" }),
    /** Solo en grupos de fútbol: el partido terminó empatado. */
    empate: boolean("empate").notNull().default(false),
    bloqueoId: integer("bloqueo_id").references((): AnyPgColumn => bloqueos.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    index("partidos_torneo_idx").on(t.torneoId),
    uniqueIndex("partidos_torneo_numero_idx").on(t.torneoId, t.numero),
    check("partidos_equipos_distintos_check", sql`${t.equipo1Id} <> ${t.equipo2Id}`),
    check("partidos_fase_check", enLista(t.fase, FASES_PARTIDO)),
  ],
);

// ---------------------------------------------------------------------------
// Avisos (novedades publicadas para el público; ej. un torneo publicado)
// ---------------------------------------------------------------------------

export const avisos = pgTable("avisos", {
  id: serial("id").primaryKey(),
  titulo: text("titulo").notNull(),
  descripcion: text("descripcion").notNull(),
  /** Torneo al que se refiere el aviso (null si es un aviso general). */
  torneoId: integer("torneo_id")
    .unique()
    .references(() => torneos.id, { onDelete: "cascade" }),
  fechaPublicacion: timestamp("fecha_publicacion", { withTimezone: true }).notNull().defaultNow(),
  activo: boolean("activo").notNull().default(true),
});

// ---------------------------------------------------------------------------
// Movimientos financieros
// ---------------------------------------------------------------------------

export const movimientosFinancieros = pgTable(
  "movimientos_financieros",
  {
    id: serial("id").primaryKey(),
    tipo: text("tipo").$type<TipoMovimiento>().notNull(),
    monto: numeric("monto", { precision: 12, scale: 2, mode: "number" }).notNull(),
    descripcion: text("descripcion").notNull(),
    turnoId: integer("turno_id").references(() => turnos.id, { onDelete: "set null" }),
    fecha: timestamp("fecha", { withTimezone: true }).notNull().defaultNow(),
    /**
     * true = ingreso generado por el sistema al reservar el turno. Solo estos se
     * recalculan al modificar o cancelar el turno; los cargados a mano no se tocan.
     */
    automatico: boolean("automatico").notNull().default(false),
  },
  (t) => [
    index("movimientos_fecha_idx").on(t.fecha),
    check("movimientos_tipo_check", enLista(t.tipo, TIPOS_MOVIMIENTO)),
    check("movimientos_monto_check", sql`${t.monto} > 0`),
    check("movimientos_descripcion_check", sql`length(trim(${t.descripcion})) > 0`),
  ],
);

// ---------------------------------------------------------------------------
// Notificaciones (emails de nueva reserva y recordatorios)
// ---------------------------------------------------------------------------

export const notificaciones = pgTable(
  "notificaciones",
  {
    id: serial("id").primaryKey(),
    tipoNotificacion: text("tipo_notificacion").$type<TipoNotificacion>().notNull(),
    destinatario: text("destinatario").notNull(),
    turnoId: integer("turno_id").references(() => turnos.id, { onDelete: "set null" }),
    /** Cuándo se envió; si todavía no se pudo enviar, cuándo fue el último intento (null = ninguno). */
    fechaEnvio: timestamp("fecha_envio", { withTimezone: true }),
    enviado: boolean("enviado").notNull().default(false),
  },
  (t) => [
    index("notificaciones_pendientes_idx").on(t.enviado, t.fechaEnvio),
    // Una sola notificación de cada tipo por turno y destinatario: así un recordatorio
    // nunca se manda dos veces aunque el cron llame varias veces o en paralelo.
    uniqueIndex("notificaciones_unica_idx").on(t.tipoNotificacion, t.turnoId, t.destinatario),
    check("notificaciones_tipo_check", enLista(t.tipoNotificacion, TIPOS_NOTIFICACION)),
  ],
);
