/** Consultas de movimientos financieros y balances (CU6). */
import "server-only";
import { and, desc, eq, gte, lt, type SQL, sql, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { canchas, movimientosFinancieros, turnos, usuarios } from "@/lib/db/schema";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { fechaCorta, normalizarHora, sumarDias, hoy } from "@/lib/turnos/horarios";
import { rangoDelMes } from "./formato";

export type Balance = { ingresos: number; egresos: number; balance: number };

function filtroMes(mes?: string): SQL | undefined {
  if (!mes) return undefined;
  const { desde, hasta } = rangoDelMes(mes);
  return and(gte(movimientosFinancieros.fecha, desde), lt(movimientosFinancieros.fecha, hasta));
}

/** Suma de ingresos, de egresos y balance (ingresos - egresos); de un mes o de todo. */
export async function obtenerBalance(mes?: string): Promise<Balance> {
  const filas = await db
    .select({ tipo: movimientosFinancieros.tipo, total: sum(movimientosFinancieros.monto) })
    .from(movimientosFinancieros)
    .where(filtroMes(mes))
    .groupBy(movimientosFinancieros.tipo);
  const total = (tipo: string) => Number(filas.find((f) => f.tipo === tipo)?.total ?? 0);
  const ingresos = total("ingreso");
  const egresos = total("egreso");
  return { ingresos, egresos, balance: Math.round((ingresos - egresos) * 100) / 100 };
}

/** Texto corto de un turno: "Pádel 15/12 18:00 - Juan Pérez" (y "cancelado" si corresponde). */
function textoTurno(t: { tipoCancha: "padel" | "futbol"; fecha: string; hora: string; cliente: string; vigente: boolean }) {
  return `${NOMBRE_CANCHA[t.tipoCancha]} ${fechaCorta(t.fecha)} ${normalizarHora(t.hora)} - ${t.cliente}${
    t.vigente ? "" : " (cancelado)"
  }`;
}

const columnasTurno = {
  tipoCancha: canchas.tipoCancha,
  fecha: turnos.fechaTurno,
  hora: turnos.horaInicio,
  cliente: usuarios.nombre,
  vigente: turnos.estado,
};

/** Movimientos (del mes o todos), del más nuevo al más viejo, con el turno asociado. */
export async function listarMovimientos(mes?: string) {
  const filas = await db
    .select({ movimiento: movimientosFinancieros, turno: columnasTurno })
    .from(movimientosFinancieros)
    .leftJoin(turnos, eq(turnos.id, movimientosFinancieros.turnoId))
    .leftJoin(canchas, eq(canchas.id, turnos.canchaId))
    .leftJoin(usuarios, eq(usuarios.id, turnos.usuarioId))
    .where(filtroMes(mes))
    .orderBy(desc(movimientosFinancieros.fecha), desc(movimientosFinancieros.id));

  return filas.map(({ movimiento, turno }) => ({
    ...movimiento,
    turnoTexto: turno?.fecha ? textoTurno(turno as Parameters<typeof textoTurno>[0]) : null,
  }));
}

export type Movimiento = Awaited<ReturnType<typeof listarMovimientos>>[number];

export async function obtenerMovimiento(id: number) {
  const [movimiento] = await db.select().from(movimientosFinancieros).where(eq(movimientosFinancieros.id, id));
  return movimiento;
}

/**
 * Turnos para el selector "asociar a un turno": desde 60 días atrás hasta 60 días adelante,
 * más el turno que el movimiento ya tenga asociado (aunque esté fuera de ese rango).
 */
export async function turnosParaAsociar(turnoActual?: number | null) {
  const desde = sumarDias(hoy(), -60);
  const hasta = sumarDias(hoy(), 60);
  const filas = await db
    .select({ id: turnos.id, ...columnasTurno })
    .from(turnos)
    .innerJoin(canchas, eq(canchas.id, turnos.canchaId))
    .innerJoin(usuarios, eq(usuarios.id, turnos.usuarioId))
    .where(
      turnoActual
        ? sql`(${turnos.fechaTurno} between ${desde} and ${hasta}) or ${turnos.id} = ${turnoActual}`
        : sql`${turnos.fechaTurno} between ${desde} and ${hasta}`,
    )
    .orderBy(desc(turnos.fechaTurno), desc(turnos.horaInicio));
  return filas.map((t) => ({ id: t.id, texto: textoTurno(t) }));
}
