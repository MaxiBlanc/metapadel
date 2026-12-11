ALTER TABLE "turnos" ADD COLUMN "fecha_cancelacion" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "turnos" ADD COLUMN "cobro_pendiente_50" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_gmail_unique" UNIQUE("gmail");