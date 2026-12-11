/**
 * Operaciones sobre avisos (CU7). Los avisos que se crean al publicar un torneo se
 * editan y eliminan igual que los demás; solo se diferencian por el torneo vinculado.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { avisos } from "@/lib/db/schema";
import { ErrorDeNegocio } from "@/lib/errores";
import type { DatosAviso } from "./validacion";

async function existeOFallar(id: number) {
  const [aviso] = await db.select({ id: avisos.id }).from(avisos).where(eq(avisos.id, id));
  if (!aviso) throw new ErrorDeNegocio("El aviso no existe (puede que ya se haya eliminado).");
}

export async function crearAviso(datos: DatosAviso) {
  await db.insert(avisos).values({ ...datos, torneoId: null });
}

/** Editar no cambia la fecha de publicación: el aviso mantiene su lugar en el listado. */
export async function editarAviso(id: number, datos: DatosAviso) {
  await existeOFallar(id);
  await db.update(avisos).set(datos).where(eq(avisos.id, id));
}

export async function eliminarAviso(id: number) {
  await existeOFallar(id);
  await db.delete(avisos).where(eq(avisos.id, id));
}
