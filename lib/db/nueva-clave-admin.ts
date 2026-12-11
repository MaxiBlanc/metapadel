/**
 * Genera una contraseña nueva para un administrador.  Uso:
 *
 *   npm run admin:nueva-clave                    (admin de SEED_ADMIN_EMAIL)
 *   npm run admin:nueva-clave -- otro@email.com  (otro admin)
 *
 * La contraseña se genera al azar y se muestra una sola vez por consola: no se guarda en
 * ningún archivo, solo su hash en la base. Sirve si se perdió la contraseña del admin.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { admins } from "./schema";

async function main() {
  const { DATABASE_URL, SEED_ADMIN_EMAIL } = process.env;
  if (!DATABASE_URL) throw new Error("Falta DATABASE_URL en .env");

  const email = (process.argv[2] ?? SEED_ADMIN_EMAIL ?? "").trim().toLowerCase();
  if (!email) throw new Error("Indicá el email del admin: npm run admin:nueva-clave -- admin@ejemplo.com");

  const db = drizzle(neon(DATABASE_URL));
  const password = randomBytes(9).toString("base64url");
  const actualizados = await db
    .update(admins)
    .set({ passwordHash: await bcrypt.hash(password, 10) })
    .where(eq(admins.email, email))
    .returning({ id: admins.id });

  if (actualizados.length === 0) {
    throw new Error(`No existe un admin con el email ${email}.`);
  }

  console.log("✔ Contraseña nueva del admin:");
  console.log(`    email:      ${email}`);
  console.log(`    contraseña: ${password}`);
  console.log("  (guardala: no se vuelve a mostrar)");
}

main().catch((err) => {
  console.error("✘", err instanceof Error ? err.message : err);
  process.exit(1);
});
