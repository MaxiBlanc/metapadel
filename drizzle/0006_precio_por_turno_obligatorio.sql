-- Paso 2 de 2 (se aplica al publicar el código nuevo): completa los turnos que haya
-- reservado el código anterior mientras tanto y vuelve obligatoria la columna.
UPDATE "turnos" SET "precio" = "canchas"."precio_turno" FROM "canchas" WHERE "canchas"."id" = "turnos"."cancha_id" AND "turnos"."precio" IS NULL;--> statement-breakpoint
ALTER TABLE "turnos" ALTER COLUMN "precio" SET NOT NULL;
