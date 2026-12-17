-- Formato americano. Se puede volver a ejecutar sin errores (IF EXISTS / IF NOT EXISTS):
-- se aplicó a mano antes de publicar, para probarlo sin cortar el sitio.
ALTER TABLE "partidos" DROP CONSTRAINT IF EXISTS "partidos_fase_check";--> statement-breakpoint
ALTER TABLE "torneos" DROP CONSTRAINT IF EXISTS "torneos_formato_check";--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN IF NOT EXISTS "companero1_id" integer;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN IF NOT EXISTS "companero2_id" integer;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN IF NOT EXISTS "games1" integer;--> statement-breakpoint
ALTER TABLE "partidos" ADD COLUMN IF NOT EXISTS "games2" integer;--> statement-breakpoint
ALTER TABLE "partidos" DROP CONSTRAINT IF EXISTS "partidos_companero1_id_equipos_id_fk";--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_companero1_id_equipos_id_fk" FOREIGN KEY ("companero1_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partidos" DROP CONSTRAINT IF EXISTS "partidos_companero2_id_equipos_id_fk";--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_companero2_id_equipos_id_fk" FOREIGN KEY ("companero2_id") REFERENCES "public"."equipos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partidos" ADD CONSTRAINT "partidos_fase_check" CHECK ("partidos"."fase" in ('grupos', 'eliminacion', 'americano'));--> statement-breakpoint
ALTER TABLE "torneos" ADD CONSTRAINT "torneos_formato_check" CHECK ("torneos"."formato" is null or "torneos"."formato" in ('eliminacion_directa', 'grupos_eliminacion', 'americano'));