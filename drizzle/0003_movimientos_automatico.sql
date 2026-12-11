ALTER TABLE "movimientos_financieros" ADD COLUMN "automatico" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Los ingresos que ya existen con turno asociado fueron generados por el sistema.
UPDATE "movimientos_financieros" SET "automatico" = true WHERE "turno_id" IS NOT NULL AND "tipo" = 'ingreso';
