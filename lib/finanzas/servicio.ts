/**
 * Operaciones sobre movimientos financieros (CU6).
 * El balance no se guarda: se calcula siempre sumando los movimientos, así que al crear,
 * editar o borrar uno queda recalculado solo.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { movimientosFinancieros, turnos } from "@/lib/db/schema";
import { ErrorDeNegocio } from "@/lib/errores";
import type { DatosMovimiento } from "./validacion";

async function verificarTurno(turnoId: number | null) {
  if (turnoId === null) return;
  const [turno] = await db.select({ id: turnos.id }).from(turnos).where(eq(turnos.id, turnoId));
  if (!turno) throw new ErrorDeNegocio("El turno elegido no existe.");
}

async function obtenerOFallar(id: number) {
  const [movimiento] = await db.select().from(movimientosFinancieros).where(eq(movimientosFinancieros.id, id));
  if (!movimiento) throw new ErrorDeNegocio("El movimiento no existe (puede que ya se haya eliminado).");
  return movimiento;
}

export async function crearMovimiento(datos: DatosMovimiento) {
  await verificarTurno(datos.turnoId);
  await db.insert(movimientosFinancieros).values({ ...datos, automatico: false });
}

/**
 * En un ingreso automático (el de un turno) se pueden cambiar el monto y la descripción,
 * pero el tipo y el turno quedan fijos: siguen siendo "el ingreso de ese turno".
 */
export async function editarMovimiento(id: number, datos: DatosMovimiento) {
  const actual = await obtenerOFallar(id);
  if (actual.automatico) {
    await db
      .update(movimientosFinancieros)
      .set({ monto: datos.monto, descripcion: datos.descripcion })
      .where(eq(movimientosFinancieros.id, id));
    return;
  }
  await verificarTurno(datos.turnoId);
  await db
    .update(movimientosFinancieros)
    .set({ tipo: datos.tipo, monto: datos.monto, descripcion: datos.descripcion, turnoId: datos.turnoId })
    .where(eq(movimientosFinancieros.id, id));
}

/** Borrado físico: no hace falta guardar historial de movimientos eliminados. */
export async function eliminarMovimiento(id: number) {
  await obtenerOFallar(id);
  await db.delete(movimientosFinancieros).where(eq(movimientosFinancieros.id, id));
}
