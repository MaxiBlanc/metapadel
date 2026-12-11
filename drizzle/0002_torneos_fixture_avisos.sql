CREATE TABLE "avisos" (
	"id" serial PRIMARY KEY NOT NULL,
	"titulo" text NOT NULL,
	"descripcion" text NOT NULL,
	"torneo_id" integer,
	"fecha_publicacion" timestamp with time zone DEFAULT now() NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "avisos_torneo_id_unique" UNIQUE("torneo_id")
);
--> statement-breakpoint
ALTER TABLE "partidos" ALTER COLUMN "equipo1_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "partidos" ALTER COLUMN "equipo2_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN "numero" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN "fase" text NOT NULL;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN "grupo" text;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN "ronda" integer;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN "posicion" integer;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN "ganador_id" integer;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN "empate" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "torneos" ADD COLUMN "cantidad_grupos" integer;--> statement-breakpoint
ALTER TABLE "torneos" ADD COLUMN "clasificados_por_grupo" integer;--> statement-breakpoint
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_torneo_id_torneos_id_fk" FOREIGN KEY ("torneo_id") REFERENCES "public"."torneos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_ganador_id_equipos_id_fk" FOREIGN KEY ("ganador_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "partidos_torneo_numero_idx" ON "partidos" USING btree ("torneo_id","numero");--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_fase_check" CHECK ("partidos"."fase" in ('grupos', 'eliminacion'));--> statement-breakpoint
ALTER TABLE "torneos" ADD CONSTRAINT "torneos_formato_check" CHECK ("torneos"."formato" is null or "torneos"."formato" in ('eliminacion_directa', 'grupos_eliminacion'));