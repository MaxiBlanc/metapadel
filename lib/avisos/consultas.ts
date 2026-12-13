/** Consultas de avisos (CU7): listado del panel y de la página pública. */
import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { avisos, torneos } from "@/lib/db/schema";
import { ESTADOS_CON_FIXTURE_PUBLICO } from "@/lib/torneos/config";

/** Avisos del más nuevo al más viejo, con el torneo vinculado (si lo hay). */
async function listar(soloActivos: boolean, limite?: number) {
  const consulta = db
    .select({
      aviso: avisos,
      torneo: { id: torneos.id, nombre: torneos.nombreTorneo, estado: torneos.estado },
    })
    .from(avisos)
    .leftJoin(torneos, eq(torneos.id, avisos.torneoId))
    .where(soloActivos ? eq(avisos.activo, true) : undefined)
    .orderBy(desc(avisos.fechaPublicacion), desc(avisos.id))
    .$dynamic();
  const filas = limite ? await consulta.limit(limite) : await consulta;
  return filas.map(({ aviso, torneo }) => ({
    ...aviso,
    torneo: torneo?.id
      ? { id: torneo.id, nombre: torneo.nombre, publico: ESTADOS_CON_FIXTURE_PUBLICO.includes(torneo.estado!) }
      : null,
  }));
}

export type AvisoVista = Awaited<ReturnType<typeof listar>>[number];

export const listarAvisosAdmin = () => listar(false);
export const listarAvisosPublicos = (limite?: number) => listar(true, limite);

export async function obtenerAviso(id: number) {
  const [aviso] = await db.select().from(avisos).where(eq(avisos.id, id));
  return aviso;
}
