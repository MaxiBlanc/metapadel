/**
 * Envío de emails con Nodemailer por el SMTP de Gmail.
 * Credenciales: GMAIL_USER y GMAIL_APP_PASSWORD (contraseña de aplicación de Google).
 *
 * Para probar en local sin mandar mails de verdad: MAIL_SIMULADO=1 (los mails se
 * arman igual pero no salen; se muestran en la consola). No usarlo en producción.
 */
import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

export type Mail = { para: string; asunto: string; html: string; texto: string; responderA?: string };

let transporte: Transporter | null = null;

function obtenerTransporte(): Transporter {
  if (transporte) return transporte;
  if (process.env.MAIL_SIMULADO === "1") {
    transporte = nodemailer.createTransport({ jsonTransport: true });
    return transporte;
  }
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, ""); // Google la muestra con espacios
  if (!user || !pass) throw new Error("Faltan GMAIL_USER o GMAIL_APP_PASSWORD: no se pueden enviar mails.");
  transporte = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
    pool: true, // reutiliza la conexión cuando se mandan varios mails seguidos
    maxConnections: 3,
  });
  return transporte;
}

/** Manda un mail. Si falla, lanza el error (quien llama decide qué hacer). */
export async function enviarMail(mail: Mail): Promise<void> {
  const desde = process.env.GMAIL_USER?.trim() || "meta-padel@localhost";
  const info = await obtenerTransporte().sendMail({
    from: { name: "Meta Padel", address: desde },
    to: mail.para,
    replyTo: mail.responderA,
    subject: mail.asunto,
    html: mail.html,
    text: mail.texto,
  });
  if (process.env.MAIL_SIMULADO === "1") console.log(`[mail simulado] para ${mail.para}: ${mail.asunto}`);
  if (info.rejected?.length) throw new Error(`El servidor rechazó el mail para ${info.rejected.join(", ")}`);
}
