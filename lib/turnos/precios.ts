"use server";

/** Precios de los turnos: el admin cambia el precio de cada cancha. */
import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { canchas } from "@/lib/db/schema";
import { leerMonto } from "@/lib/finanzas/validacion";
import { leerTexto } from "./validacion";

/** Precio máximo de un turno (evita errores de tipeo, como un cero de más). */
const PRECIO_MAXIMO = 10_000_000;

export type EstadoPrecio = { error?: string; ok?: string } | undefined;

/**
 * Cambia el precio de una cancha. Vale para las reservas nuevas: cada turno ya
 * reservado guarda el precio que tenía (y su ingreso en Finanzas no cambia).
 */
export async function cambiarPrecioAccion(
  canchaId: number,
  _prev: EstadoPrecio,
  formData: FormData,
): Promise<EstadoPrecio> {
  await requireAdmin();
  const precio = leerMonto(leerTexto(formData, "precio"));
  if (precio === null || precio <= 0) return { error: "Ingresá un precio válido (ej. 32000)." };
  if (precio > PRECIO_MAXIMO) return { error: "El precio es demasiado alto: revisá que no sobre un cero." };

  const [cancha] = await db
    .update(canchas)
    .set({ precioTurno: precio })
    .where(eq(canchas.id, canchaId))
    .returning({ id: canchas.id });
  if (!cancha) return { error: "La cancha no existe." };
  refresh();
  return { ok: "Precio actualizado. Se aplica a las reservas nuevas." };
}
