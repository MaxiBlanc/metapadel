import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("Falta la variable de entorno DATABASE_URL (ver .env.example).");
}

/** Cliente de base de datos para usar desde Server Components y Server Actions. */
export const db = drizzle(neon(process.env.DATABASE_URL), { schema });
