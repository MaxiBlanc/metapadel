/**
 * CU8 - Recordatorios de turnos. La llama cron-job.org cada 15 minutos.
 *
 *   GET o POST /api/recordatorios
 *   Token (CRON_SECRET) por header:  Authorization: Bearer <token>
 *                    o por query:    /api/recordatorios?token=<token>
 *
 * Sin el token correcto responde 401 y no hace nada. Se puede llamar las veces que sea:
 * cada recordatorio se manda una sola vez (ver lib/notificaciones/servicio.ts).
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { procesarNotificaciones } from "@/lib/notificaciones/servicio";

// Margen de tiempo para mandar los mails (Vercel corta la función si se pasa).
export const maxDuration = 60;

/** Compara los tokens en tiempo constante (para no dar pistas midiendo cuánto tarda). */
function tokenValido(recibido: string | null): boolean {
  const esperado = process.env.CRON_SECRET;
  if (!esperado || !recibido) return false;
  const hash = (texto: string) => createHash("sha256").update(texto).digest();
  return timingSafeEqual(hash(recibido), hash(esperado));
}

function leerToken(request: NextRequest): string | null {
  const autorizacion = request.headers.get("authorization");
  if (autorizacion?.startsWith("Bearer ")) return autorizacion.slice("Bearer ".length).trim();
  return request.nextUrl.searchParams.get("token");
}

async function manejar(request: NextRequest) {
  if (!tokenValido(leerToken(request))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const resumen = await procesarNotificaciones();
    return NextResponse.json({ ok: true, ...resumen });
  } catch (error) {
    console.error("[recordatorios] Error al procesar:", error);
    return NextResponse.json({ ok: false, error: "Error al procesar los recordatorios" }, { status: 500 });
  }
}

export const GET = manejar;
export const POST = manejar;
