import "server-only";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { bloqueos, canchas, fijos, turnos, usuarios, type TipoCancha, type TipoFijo } from "@/lib/db/schema";
import { hoy, normalizarHora, yaPaso } from "@/lib/turnos/horarios";
import { fechasDelDia } from "./servicio";

export const NOMBRE_DIA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export type FijoVista = {
  id: number;
  tipo: TipoFijo;
  tipoCancha: TipoCancha;
  diaSemana: number;
  inicio: string;
  fin: string;
  desde: string;
  cliente: { nombre: string; telefono: string } | null;
  motivo: string | null;
  /** Próximas fechas ya cargadas (hasta 4). */
  proximas: string[];
  /**
   * Semanas de las que ya se ocupó el sistema pero que no tienen el turno o bloqueo: porque
   * el horario estaba ocupado, o porque se canceló esa semana sola.
   */
  sinCargar: string[];
};

/** Fijos vigentes (no eliminados), ordenados por día y horario. */
export async function listarFijos(): Promise<FijoVista[]> {
  const filas = await db
    .select({ fijo: fijos, tipoCancha: canchas.tipoCancha, cliente: usuarios })
    .from(fijos)
    .innerJoin(canchas, eq(canchas.id, fijos.canchaId))
    .leftJoin(usuarios, eq(usuarios.id, fijos.usuarioId))
    .where(eq(fijos.activo, true))
    .orderBy(asc(fijos.diaSemana), asc(fijos.horaInicio));
  if (filas.length === 0) return [];

  const ids = filas.map((f) => f.fijo.id);
  const desde = hoy();
  const [deTurnos, deBloqueos] = await Promise.all([
    db
      .select({ fijoId: turnos.fijoId, fecha: turnos.fechaTurno })
      .from(turnos)
      .where(and(inArray(turnos.fijoId, ids), eq(turnos.estado, true), gte(turnos.fechaTurno, desde))),
    db
      .select({ fijoId: bloqueos.fijoId, fecha: bloqueos.fecha })
      .from(bloqueos)
      .where(and(inArray(bloqueos.fijoId, ids), gte(bloqueos.fecha, desde))),
  ]);
  const cargadas = Map.groupBy([...deTurnos, ...deBloqueos], (x) => x.fijoId!);

  return filas.map(({ fijo, tipoCancha, cliente }) => {
    const fechas = new Set((cargadas.get(fijo.id) ?? []).map((x) => x.fecha));
    const desdeFijo = fijo.desde > desde ? fijo.desde : desde;
    const esperadas = fijo.generadoHasta ? fechasDelDia(fijo.diaSemana, desdeFijo, fijo.generadoHasta) : [];
    return {
      id: fijo.id,
      tipo: fijo.tipo,
      tipoCancha: tipoCancha as TipoCancha,
      diaSemana: fijo.diaSemana,
      inicio: normalizarHora(fijo.horaInicio),
      fin: normalizarHora(fijo.horaFin),
      desde: fijo.desde,
      cliente: cliente ? { nombre: cliente.nombre, telefono: cliente.telefono } : null,
      motivo: fijo.motivo,
      proximas: [...fechas].sort().slice(0, 4),
      sinCargar: esperadas.filter((f) => !fechas.has(f) && !yaPaso(f, fijo.horaInicio)),
    };
  });
}
