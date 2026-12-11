CREATE TABLE "admins" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admins_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "bloqueos" (
	"id" serial PRIMARY KEY NOT NULL,
	"cancha_id" integer NOT NULL,
	"fecha" date NOT NULL,
	"hora_inicio" time NOT NULL,
	"hora_fin" time NOT NULL,
	"motivo" text NOT NULL,
	"partido_id" integer,
	CONSTRAINT "bloqueos_horario_check" CHECK ("bloqueos"."hora_fin" > "bloqueos"."hora_inicio")
);
--> statement-breakpoint
CREATE TABLE "canchas" (
	"id" serial PRIMARY KEY NOT NULL,
	"tipo_cancha" text NOT NULL,
	"precio_turno" numeric(12, 2) NOT NULL,
	CONSTRAINT "canchas_tipo_cancha_unique" UNIQUE("tipo_cancha"),
	CONSTRAINT "canchas_tipo_check" CHECK ("canchas"."tipo_cancha" in ('padel', 'futbol')),
	CONSTRAINT "canchas_precio_check" CHECK ("canchas"."precio_turno" >= 0)
);
--> statement-breakpoint
CREATE TABLE "equipos" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre_equipo" text NOT NULL,
	"telefono" text NOT NULL,
	"categoria" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inscripciones" (
	"id" serial PRIMARY KEY NOT NULL,
	"torneo_id" integer NOT NULL,
	"equipo_id" integer NOT NULL,
	"fecha_inscripcion" timestamp with time zone DEFAULT now() NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	CONSTRAINT "inscripciones_estado_check" CHECK ("inscripciones"."estado" in ('pendiente', 'aceptada', 'rechazada'))
);
--> statement-breakpoint
CREATE TABLE "jugadores" (
	"id" serial PRIMARY KEY NOT NULL,
	"equipo_id" integer NOT NULL,
	"dni" varchar(8) NOT NULL,
	"nombre" text NOT NULL,
	CONSTRAINT "jugadores_dni_check" CHECK ("jugadores"."dni" ~ '^[0-9]{8}$')
);
--> statement-breakpoint
CREATE TABLE "movimientos_financieros" (
	"id" serial PRIMARY KEY NOT NULL,
	"tipo" text NOT NULL,
	"monto" numeric(12, 2) NOT NULL,
	"descripcion" text NOT NULL,
	"turno_id" integer,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "movimientos_tipo_check" CHECK ("movimientos_financieros"."tipo" in ('ingreso', 'egreso')),
	CONSTRAINT "movimientos_monto_check" CHECK ("movimientos_financieros"."monto" > 0),
	CONSTRAINT "movimientos_descripcion_check" CHECK (length(trim("movimientos_financieros"."descripcion")) > 0)
);
--> statement-breakpoint
CREATE TABLE "notificaciones" (
	"id" serial PRIMARY KEY NOT NULL,
	"tipo_notificacion" text NOT NULL,
	"destinatario" text NOT NULL,
	"turno_id" integer,
	"fecha_envio" timestamp with time zone,
	"enviado" boolean DEFAULT false NOT NULL,
	CONSTRAINT "notificaciones_tipo_check" CHECK ("notificaciones"."tipo_notificacion" in ('nueva_reserva', 'recordatorio'))
);
--> statement-breakpoint
CREATE TABLE "partidos" (
	"id" serial PRIMARY KEY NOT NULL,
	"torneo_id" integer NOT NULL,
	"equipo1_id" integer NOT NULL,
	"equipo2_id" integer NOT NULL,
	"fecha_partido" date,
	"hora_partido" time,
	"resultado" text,
	"bloqueo_id" integer,
	CONSTRAINT "partidos_equipos_distintos_check" CHECK ("partidos"."equipo1_id" <> "partidos"."equipo2_id")
);
--> statement-breakpoint
CREATE TABLE "torneos" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre_torneo" text NOT NULL,
	"fecha_torneo" date NOT NULL,
	"cancha_id" integer NOT NULL,
	"formato" text,
	"cantidad_equipos_prevista" integer NOT NULL,
	"estado" text DEFAULT 'inscripcion_abierta' NOT NULL,
	CONSTRAINT "torneos_estado_check" CHECK ("torneos"."estado" in ('inscripcion_abierta', 'inscripcion_cerrada', 'fixture_generado', 'publicado', 'finalizado')),
	CONSTRAINT "torneos_cantidad_check" CHECK ("torneos"."cantidad_equipos_prevista" >= 2)
);
--> statement-breakpoint
CREATE TABLE "turnos" (
	"id" serial PRIMARY KEY NOT NULL,
	"cancha_id" integer NOT NULL,
	"usuario_id" integer,
	"fecha_turno" date NOT NULL,
	"hora_inicio" time NOT NULL,
	"hora_fin" time NOT NULL,
	"estado" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "turnos_horario_check" CHECK ("turnos"."hora_fin" > "turnos"."hora_inicio")
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"telefono" text NOT NULL,
	"gmail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bloqueos" ADD CONSTRAINT "bloqueos_cancha_id_canchas_id_fk" FOREIGN KEY ("cancha_id") REFERENCES "public"."canchas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloqueos" ADD CONSTRAINT "bloqueos_partido_id_partidos_id_fk" FOREIGN KEY ("partido_id") REFERENCES "public"."partidos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inscripciones" ADD CONSTRAINT "inscripciones_torneo_id_torneos_id_fk" FOREIGN KEY ("torneo_id") REFERENCES "public"."torneos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inscripciones" ADD CONSTRAINT "inscripciones_equipo_id_equipos_id_fk" FOREIGN KEY ("equipo_id") REFERENCES "public"."equipos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jugadores" ADD CONSTRAINT "jugadores_equipo_id_equipos_id_fk" FOREIGN KEY ("equipo_id") REFERENCES "public"."equipos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_turno_id_turnos_id_fk" FOREIGN KEY ("turno_id") REFERENCES "public"."turnos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_turno_id_turnos_id_fk" FOREIGN KEY ("turno_id") REFERENCES "public"."turnos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_torneo_id_torneos_id_fk" FOREIGN KEY ("torneo_id") REFERENCES "public"."torneos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_equipo1_id_equipos_id_fk" FOREIGN KEY ("equipo1_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_equipo2_id_equipos_id_fk" FOREIGN KEY ("equipo2_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_bloqueo_id_bloqueos_id_fk" FOREIGN KEY ("bloqueo_id") REFERENCES "public"."bloqueos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "torneos" ADD CONSTRAINT "torneos_cancha_id_canchas_id_fk" FOREIGN KEY ("cancha_id") REFERENCES "public"."canchas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnos" ADD CONSTRAINT "turnos_cancha_id_canchas_id_fk" FOREIGN KEY ("cancha_id") REFERENCES "public"."canchas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnos" ADD CONSTRAINT "turnos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bloqueos_cancha_fecha_idx" ON "bloqueos" USING btree ("cancha_id","fecha");--> statement-breakpoint
CREATE UNIQUE INDEX "inscripciones_torneo_equipo_idx" ON "inscripciones" USING btree ("torneo_id","equipo_id");--> statement-breakpoint
CREATE INDEX "jugadores_equipo_idx" ON "jugadores" USING btree ("equipo_id");--> statement-breakpoint
CREATE INDEX "movimientos_fecha_idx" ON "movimientos_financieros" USING btree ("fecha");--> statement-breakpoint
CREATE INDEX "notificaciones_pendientes_idx" ON "notificaciones" USING btree ("enviado","fecha_envio");--> statement-breakpoint
CREATE INDEX "partidos_torneo_idx" ON "partidos" USING btree ("torneo_id");--> statement-breakpoint
CREATE INDEX "torneos_fecha_idx" ON "torneos" USING btree ("fecha_torneo");--> statement-breakpoint
CREATE INDEX "turnos_cancha_fecha_idx" ON "turnos" USING btree ("cancha_id","fecha_turno");--> statement-breakpoint
CREATE INDEX "turnos_usuario_idx" ON "turnos" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "turnos_sin_doble_reserva_idx" ON "turnos" USING btree ("cancha_id","fecha_turno","hora_inicio") WHERE "turnos"."estado" = true;