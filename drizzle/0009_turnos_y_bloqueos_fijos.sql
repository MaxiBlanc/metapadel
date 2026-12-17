-- Turnos y bloqueos fijos semanales. Se puede volver a ejecutar sin errores: se aplicó a mano
-- antes de publicar (todo es nuevo u opcional, el código anterior no se entera).
CREATE TABLE IF NOT EXISTS "fijos" (
	"id" serial PRIMARY KEY NOT NULL,
	"tipo" text NOT NULL,
	"cancha_id" integer NOT NULL,
	"dia_semana" integer NOT NULL,
	"hora_inicio" time NOT NULL,
	"hora_fin" time NOT NULL,
	"usuario_id" integer,
	"motivo" text,
	"desde" date NOT NULL,
	"generado_hasta" date,
	"activo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fijos_tipo_check" CHECK ("fijos"."tipo" in ('turno', 'bloqueo')),
	CONSTRAINT "fijos_dia_check" CHECK ("fijos"."dia_semana" between 0 and 6),
	CONSTRAINT "fijos_horario_check" CHECK ("fijos"."hora_fin" > "fijos"."hora_inicio")
);
--> statement-breakpoint
ALTER TABLE "bloqueos" ADD COLUMN IF NOT EXISTS "fijo_id" integer;--> statement-breakpoint
ALTER TABLE "turnos" ADD COLUMN IF NOT EXISTS "fijo_id" integer;--> statement-breakpoint
ALTER TABLE "fijos" DROP CONSTRAINT IF EXISTS "fijos_cancha_id_canchas_id_fk";--> statement-breakpoint
ALTER TABLE "fijos" ADD CONSTRAINT "fijos_cancha_id_canchas_id_fk" FOREIGN KEY ("cancha_id") REFERENCES "public"."canchas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fijos" DROP CONSTRAINT IF EXISTS "fijos_usuario_id_usuarios_id_fk";--> statement-breakpoint
ALTER TABLE "fijos" ADD CONSTRAINT "fijos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloqueos" DROP CONSTRAINT IF EXISTS "bloqueos_fijo_id_fijos_id_fk";--> statement-breakpoint
ALTER TABLE "bloqueos" ADD CONSTRAINT "bloqueos_fijo_id_fijos_id_fk" FOREIGN KEY ("fijo_id") REFERENCES "public"."fijos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnos" DROP CONSTRAINT IF EXISTS "turnos_fijo_id_fijos_id_fk";--> statement-breakpoint
ALTER TABLE "turnos" ADD CONSTRAINT "turnos_fijo_id_fijos_id_fk" FOREIGN KEY ("fijo_id") REFERENCES "public"."fijos"("id") ON DELETE set null ON UPDATE no action;