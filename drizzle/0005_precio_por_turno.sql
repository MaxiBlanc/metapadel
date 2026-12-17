-- Paso 1 de 2: la columna se crea opcional para no romper el sitio publicado mientras
-- tiene el código anterior (que no la completa). Se carga con el precio actual de la cancha,
-- que es el que se cobró hasta ahora (antes de esta migración el precio no se podía cambiar).
-- "IF NOT EXISTS": este paso se aplicó a mano antes de publicar, así que al migrar no falla.
ALTER TABLE "turnos" ADD COLUMN IF NOT EXISTS "precio" numeric(12, 2);--> statement-breakpoint
UPDATE "turnos" SET "precio" = "canchas"."precio_turno" FROM "canchas" WHERE "canchas"."id" = "turnos"."cancha_id" AND "turnos"."precio" IS NULL;
