-- Los bloqueos de un torneo quedan asociados al torneo (el admin elige cuántos y cuáles).
-- Se puede volver a ejecutar sin errores: se aplicó a mano antes de publicar, para probarlo
-- sin cortar el sitio (la columna es opcional, el código anterior no se entera).
ALTER TABLE "bloqueos" ADD COLUMN IF NOT EXISTS "torneo_id" integer;--> statement-breakpoint
ALTER TABLE "bloqueos" DROP CONSTRAINT IF EXISTS "bloqueos_torneo_id_torneos_id_fk";--> statement-breakpoint
ALTER TABLE "bloqueos" ADD CONSTRAINT "bloqueos_torneo_id_torneos_id_fk" FOREIGN KEY ("torneo_id") REFERENCES "public"."torneos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Los bloqueos de torneos anteriores (uno por partido) también quedan asociados a su torneo.
UPDATE "bloqueos" SET "torneo_id" = "partidos"."torneo_id" FROM "partidos" WHERE "partidos"."id" = "bloqueos"."partido_id" AND "bloqueos"."torneo_id" IS NULL;
