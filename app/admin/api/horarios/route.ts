/**
 * GET /admin/api/horarios?canchaId=1&fecha=2026-12-15&excluirTurno=7
 * Devuelve los turnos posibles de esa cancha y fecha con su estado (libre/ocupado/pasado).
 * Lo usa el formulario de turnos del panel para mostrar los horarios al cambiar de fecha.
 */
import { type NextRequest, NextResponse } from "next/server";
import { decryptSession, SESSION_COOKIE } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { canchas } from "@/lib/db/schema";
import { obtenerDisponibilidad } from "@/lib/turnos/consultas";
import { esFechaValida } from "@/lib/turnos/horarios";
import { eq } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const session = await decryptSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const canchaId = Number(params.get("canchaId"));
  const fecha = params.get("fecha") ?? "";
  const excluirTurno = Number(params.get("excluirTurno")) || undefined;

  if (!esFechaValida(fecha)) {
    return NextResponse.json({ error: "Fecha inválida" }, { status: 400 });
  }
  const [cancha] = await db.select().from(canchas).where(eq(canchas.id, canchaId));
  if (!cancha) return NextResponse.json({ error: "Cancha inexistente" }, { status: 404 });

  const franjas = await obtenerDisponibilidad(cancha, fecha, excluirTurno);
  return NextResponse.json({ franjas });
}
