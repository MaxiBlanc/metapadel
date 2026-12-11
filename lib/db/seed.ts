/**
 * Seed inicial de MetaPadel.  Uso:  npm run db:seed
 *
 * - Inserta las 2 canchas fijas (si ya existen, solo actualiza el precio).
 * - Crea un admin de prueba con el email de SEED_ADMIN_EMAIL. La contraseña se toma de
 *   SEED_ADMIN_PASSWORD o, si no está, se genera al azar y se muestra por consola.
 *   Si el admin ya existe no se toca.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { admins, canchas } from "./schema";

// Precios de ejemplo por turno (en pesos). Cambialos acá.
const PRECIO_TURNO_PADEL = 32000;
const PRECIO_TURNO_FUTBOL = 40000;

async function main() {
  const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
  if (!DATABASE_URL) throw new Error("Falta DATABASE_URL en .env");
  if (!SEED_ADMIN_EMAIL) throw new Error("Falta SEED_ADMIN_EMAIL en .env");

  const db = drizzle(neon(DATABASE_URL));

  // 1. Canchas
  for (const [tipoCancha, precioTurno] of [
    ["padel", PRECIO_TURNO_PADEL],
    ["futbol", PRECIO_TURNO_FUTBOL],
  ] as const) {
    await db
      .insert(canchas)
      .values({ tipoCancha, precioTurno })
      .onConflictDoUpdate({ target: canchas.tipoCancha, set: { precioTurno } });
  }
  console.log(`✔ Canchas: pádel $${PRECIO_TURNO_PADEL}, fútbol $${PRECIO_TURNO_FUTBOL}`);

  // 2. Admin de prueba
  const email = SEED_ADMIN_EMAIL.trim().toLowerCase();
  const [existente] = await db.select({ id: admins.id }).from(admins).where(eq(admins.email, email));

  if (existente) {
    console.log(`✔ El admin ${email} ya existe; no se modificó.`);
    return;
  }

  const password = SEED_ADMIN_PASSWORD || randomBytes(9).toString("base64url");
  await db.insert(admins).values({
    nombre: "Administrador",
    email,
    passwordHash: await bcrypt.hash(password, 10),
  });

  console.log("✔ Admin de prueba creado:");
  console.log(`    email:      ${email}`);
  console.log(`    contraseña: ${password}`);
  console.log("  (guardala: no se vuelve a mostrar)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
