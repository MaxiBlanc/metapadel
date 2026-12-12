/**
 * Notificaciones por email (CU8 y CU9).
 *
 * La tabla `notificaciones` funciona como "bandeja de salida": primero se registra cada
 * mail a mandar (enviado = false) y después se intenta mandar. Así:
 *  - Si Gmail falla, la reserva no falla: el mail queda pendiente y se reintenta en la
 *    próxima llamada del cron.
 *  - Nunca se manda dos veces lo mismo: hay un índice único por (tipo, turno, destinatario)
 *    y, antes de enviar, cada mail se "toma" con un UPDATE atómico, de modo que si dos
 *    llamadas corren a la vez solo una lo envía.
 */
import "server-only";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db";
import { canchas, notificaciones, turnos, usuarios } from "@/lib/db/schema";
import { NOMBRE_CANCHA, ZONA_HORARIA } from "@/lib/turnos/config";
import { normalizarHora } from "@/lib/turnos/horarios";
import { emailDelAdmin, MINUTOS_ENTRE_REINTENTOS, ventanaRecordatorio } from "./config";
import { enviarMail } from "./mailer";
import { type DatosTurnoMail, mailNuevaReserva, mailRecordatorioAdmin, mailRecordatorioCliente } from "./plantillas";

type Notificacion = typeof notificaciones.$inferSelect;

/** Momento de inicio del turno como fecha y hora de Argentina (para comparar con "ahora"). */
const inicioDelTurno = sql`((${turnos.fechaTurno} + ${turnos.horaInicio}) at time zone ${ZONA_HORARIA})`;

// ---------------------------------------------------------------------------
// CU9 - Nueva reserva
// ---------------------------------------------------------------------------

/**
 * Se llama dentro de la transacción de la reserva: el aviso al admin queda registrado
 * si y solo si el turno se guardó. El envío se hace después (enviarAvisoNuevaReserva).
 */
export async function registrarAvisoNuevaReserva(tx: Tx, turnoId: number) {
  const admin = emailDelAdmin();
  if (!admin) {
    console.warn("[notificaciones] Falta ADMIN_NOTIFICATION_EMAIL: no se avisa de la nueva reserva.");
    return;
  }
  await tx
    .insert(notificaciones)
    .values({ tipoNotificacion: "nueva_reserva", destinatario: admin, turnoId, enviado: false })
    .onConflictDoNothing();
}

/** Manda el aviso de una reserva recién hecha. Nunca lanza errores. */
export async function enviarAvisoNuevaReserva(turnoId: number): Promise<void> {
  try {
    const pendientes = await db
      .select()
      .from(notificaciones)
      .where(
        and(
          eq(notificaciones.turnoId, turnoId),
          eq(notificaciones.tipoNotificacion, "nueva_reserva"),
          eq(notificaciones.enviado, false),
        ),
      );
    await Promise.all(pendientes.map(procesar));
  } catch (error) {
    console.error(`[notificaciones] Error al avisar la reserva del turno ${turnoId}:`, error);
  }
}

// ---------------------------------------------------------------------------
// CU8 - Recordatorios (los dispara el cron)
// ---------------------------------------------------------------------------

export type ResumenEnvios = {
  ventana: { desdeMinutos: number; hastaMinutos: number };
  turnosEnVentana: number;
  enviados: number;
  fallidos: number;
};

/**
 * 1. Busca los turnos vigentes que empiezan dentro de la ventana (ej. entre 1 y 2 horas).
 * 2. Registra un recordatorio para el cliente y otro para el admin (si ya existen, no
 *    se duplican).
 * 3. Manda los pendientes: los recordatorios de esos turnos y los avisos de nuevas
 *    reservas que hayan fallado (de turnos que todavía no empezaron).
 * Se puede llamar las veces que sea: lo ya enviado no se vuelve a mandar.
 */
export async function procesarNotificaciones(ahora = new Date()): Promise<ResumenEnvios> {
  const ventana = ventanaRecordatorio();
  const desde = new Date(ahora.getTime() + ventana.desdeMinutos * 60_000);
  const hasta = new Date(ahora.getTime() + ventana.hastaMinutos * 60_000);

  const enVentana = await db
    .select({ id: turnos.id, gmail: usuarios.gmail })
    .from(turnos)
    .innerJoin(usuarios, eq(usuarios.id, turnos.usuarioId))
    .where(and(eq(turnos.estado, true), sql`${inicioDelTurno} >= ${desde}`, sql`${inicioDelTurno} < ${hasta}`));

  const admin = emailDelAdmin();
  const nuevas = enVentana.flatMap((t) =>
    // Al cliente (si tiene email cargado) y al admin.
    [t.gmail?.toLowerCase() ?? null, admin].filter((d) => d !== null).map((destinatario) => ({
      tipoNotificacion: "recordatorio" as const,
      turnoId: t.id,
      destinatario,
      enviado: false,
    })),
  );
  if (nuevas.length > 0) await db.insert(notificaciones).values(nuevas).onConflictDoNothing();

  // Pendientes: recordatorios de turnos en la ventana + avisos de reservas de turnos futuros.
  const idsEnVentana = enVentana.map((t) => t.id);
  const pendientes = await db
    .select({ notificacion: notificaciones })
    .from(notificaciones)
    .innerJoin(turnos, eq(turnos.id, notificaciones.turnoId))
    .where(
      and(
        eq(notificaciones.enviado, false),
        eq(turnos.estado, true),
        or(
          idsEnVentana.length
            ? and(eq(notificaciones.tipoNotificacion, "recordatorio"), inArray(turnos.id, idsEnVentana))
            : sql`false`,
          and(eq(notificaciones.tipoNotificacion, "nueva_reserva"), sql`${inicioDelTurno} > ${ahora}`),
        ),
      ),
    );

  const resultados = await Promise.all(pendientes.map((p) => procesar(p.notificacion)));
  return {
    ventana,
    turnosEnVentana: enVentana.length,
    enviados: resultados.filter((r) => r === "enviado").length,
    fallidos: resultados.filter((r) => r === "fallido").length,
  };
}

// ---------------------------------------------------------------------------
// Envío de una notificación
// ---------------------------------------------------------------------------

/**
 * "Toma" la notificación y la manda. La toma es un UPDATE que solo funciona si sigue sin
 * enviar y no hubo otro intento en los últimos minutos: si dos procesos llegan a la vez,
 * solo uno la consigue. La fecha de envío guarda el último intento, o el envío si salió bien.
 */
async function procesar(n: Notificacion): Promise<"enviado" | "fallido" | "omitido"> {
  const limiteReintento = new Date(Date.now() - MINUTOS_ENTRE_REINTENTOS * 60_000);
  const [tomada] = await db
    .update(notificaciones)
    .set({ fechaEnvio: new Date() })
    .where(
      and(
        eq(notificaciones.id, n.id),
        eq(notificaciones.enviado, false),
        or(isNull(notificaciones.fechaEnvio), lt(notificaciones.fechaEnvio, limiteReintento)),
      ),
    )
    .returning({ id: notificaciones.id });
  if (!tomada) return "omitido"; // ya enviada, o la está mandando otro proceso

  try {
    const turno = n.turnoId === null ? undefined : await datosDelTurno(n.turnoId);
    if (!turno) throw new Error("El turno ya no existe.");
    const esCliente = n.tipoNotificacion === "recordatorio" && n.destinatario === turno.cliente.gmail.toLowerCase();
    const contenido =
      n.tipoNotificacion === "nueva_reserva"
        ? mailNuevaReserva(turno)
        : esCliente
          ? mailRecordatorioCliente(turno)
          : mailRecordatorioAdmin(turno);

    await enviarMail({
      para: n.destinatario,
      asunto: contenido.asunto,
      html: contenido.html,
      texto: contenido.texto,
      // Si el cliente responde el recordatorio, la respuesta le llega al complejo.
      responderA: esCliente ? (emailDelAdmin() ?? undefined) : undefined,
    });
    await db
      .update(notificaciones)
      .set({ enviado: true, fechaEnvio: new Date() })
      .where(eq(notificaciones.id, n.id));
    return "enviado";
  } catch (error) {
    console.error(`[notificaciones] No se pudo enviar ${n.tipoNotificacion} #${n.id} a ${n.destinatario}:`, error);
    return "fallido";
  }
}

async function datosDelTurno(turnoId: number): Promise<DatosTurnoMail | undefined> {
  const [fila] = await db
    .select({ turno: turnos, tipoCancha: canchas.tipoCancha, precio: canchas.precioTurno, cliente: usuarios })
    .from(turnos)
    .innerJoin(canchas, eq(canchas.id, turnos.canchaId))
    .innerJoin(usuarios, eq(usuarios.id, turnos.usuarioId))
    .where(eq(turnos.id, turnoId));
  if (!fila) return undefined;
  return {
    cancha: NOMBRE_CANCHA[fila.tipoCancha],
    fecha: fila.turno.fechaTurno,
    inicio: normalizarHora(fila.turno.horaInicio),
    fin: normalizarHora(fila.turno.horaFin),
    precio: fila.precio,
    cliente: { nombre: fila.cliente.nombre, telefono: fila.cliente.telefono, gmail: fila.cliente.gmail ?? "" },
  };
}
