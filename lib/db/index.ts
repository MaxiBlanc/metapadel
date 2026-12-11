import "server-only";
import { neon, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleWs } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("Falta la variable de entorno DATABASE_URL (ver .env.example).");
}
const DATABASE_URL = process.env.DATABASE_URL;

/**
 * Cliente para consultas simples (lecturas y escrituras de una sola sentencia).
 * Va por HTTP, que es lo más rápido en Neon, pero NO soporta transacciones.
 */
export const db = drizzleHttp(neon(DATABASE_URL), { schema });

function crearClienteTransaccional(pool: Pool) {
  return drizzleWs(pool, { schema });
}

/** Tipo del objeto `tx` que recibe la función pasada a `enTransaccion`. */
export type Tx = Parameters<
  Parameters<ReturnType<typeof crearClienteTransaccional>["transaction"]>[0]
>[0];

/**
 * Ejecuta `fn` dentro de una transacción de base de datos: o se guardan todos los cambios,
 * o ninguno (si `fn` lanza un error, se deshace todo).
 *
 * Usa una conexión por WebSocket (la única que permite transacciones en Neon), que se abre
 * y se cierra en cada llamada, como recomienda Neon para entornos serverless como Vercel.
 */
export async function enTransaccion<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: DATABASE_URL });
  try {
    return await crearClienteTransaccional(pool).transaction(fn);
  } finally {
    await pool.end();
  }
}
