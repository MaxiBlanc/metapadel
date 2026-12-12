/**
 * Textos de los mails: cada uno tiene versión HTML (con los colores del logo) y versión
 * de texto plano, para los programas de correo que no muestran HTML.
 */
import { fechaCorta, fechaLarga, formatearPrecio, hoy } from "@/lib/turnos/horarios";

export type DatosTurnoMail = {
  cancha: string; // "Pádel" o "Fútbol 5"
  fecha: string; // YYYY-MM-DD
  inicio: string; // HH:MM
  fin: string;
  precio: number;
  cliente: { nombre: string; telefono: string; gmail: string };
};

type Contenido = { asunto: string; html: string; texto: string };

const COLOR = { navy: "#16304d", royal: "#2c5fa8", lime: "#a3cb38", fondo: "#f5f8fb", borde: "#dde7f5" };

/** Los datos del cliente los escribe cualquiera en la web: se escapan antes de meterlos en HTML. */
function esc(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** "hoy" si el turno es hoy; si no, la fecha corta ("16/12"). */
function dia(t: DatosTurnoMail) {
  return t.fecha === hoy() ? "hoy" : `el ${fechaCorta(t.fecha)}`;
}

/** Arma el HTML común: encabezado, título, párrafo, tabla de datos y pie. */
function marco(titulo: string, intro: string, filas: [string, string][], cierre: string): string {
  const tabla = filas
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 12px;color:#5b6b80;width:120px;border-bottom:1px solid ${COLOR.borde}">${esc(k)}</td>` +
        `<td style="padding:8px 12px;color:${COLOR.navy};font-weight:600;border-bottom:1px solid ${COLOR.borde}">${esc(v)}</td></tr>`,
    )
    .join("");
  return `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:24px;background:${COLOR.fondo};font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid ${COLOR.borde};border-collapse:separate;overflow:hidden">
<tr><td style="background:${COLOR.navy};padding:16px 24px;border-bottom:4px solid ${COLOR.lime}">
<span style="color:#ffffff;font-size:18px;font-weight:bold;letter-spacing:1px">META PADEL</span>
<span style="color:#c9d6e6;font-size:12px;letter-spacing:2px">&nbsp;·&nbsp;HERRERA, ENTRE RÍOS</span></td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 8px;font-size:20px;color:${COLOR.navy}">${esc(titulo)}</h1>
<p style="margin:0 0 16px;color:#33445a;font-size:15px;line-height:1.5">${esc(intro)}</p>
<table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px">${tabla}</table>
<p style="margin:16px 0 0;color:#33445a;font-size:14px;line-height:1.5">${esc(cierre)}</p>
</td></tr>
<tr><td style="padding:12px 24px;background:${COLOR.fondo};color:#7a8899;font-size:12px">Meta Padel · Abierto todos los días de 11 a 23 hs</td></tr>
</table></body></html>`;
}

function textoPlano(titulo: string, intro: string, filas: [string, string][], cierre: string): string {
  return [titulo, "", intro, "", ...filas.map(([k, v]) => `${k}: ${v}`), "", cierre, "", "Meta Padel · Herrera, Entre Ríos"].join("\n");
}

function armar(asunto: string, titulo: string, intro: string, filas: [string, string][], cierre: string): Contenido {
  return { asunto, html: marco(titulo, intro, filas, cierre), texto: textoPlano(titulo, intro, filas, cierre) };
}

const filasTurno = (t: DatosTurnoMail): [string, string][] => [
  ["Cancha", t.cancha],
  ["Día", fechaLarga(t.fecha)],
  ["Horario", `${t.inicio} a ${t.fin} hs`],
];

const filasCliente = (t: DatosTurnoMail): [string, string][] => [
  ["Cliente", t.cliente.nombre],
  ["Teléfono", t.cliente.telefono],
  ["Email", t.cliente.gmail || "—"],
];

/** CU9 - Aviso al panel de una reserva nueva. */
export function mailNuevaReserva(t: DatosTurnoMail): Contenido {
  return armar(
    `Nueva reserva: ${t.cancha} ${fechaCorta(t.fecha)} ${t.inicio} hs`,
    "Nueva reserva de turno",
    `Se reservó un turno de ${t.cancha.toLowerCase()}. Estos son los datos:`,
    [...filasTurno(t), ["Valor", formatearPrecio(t.precio)], ...filasCliente(t)],
    "Podés ver la agenda completa en el panel de administración.",
  );
}

/** CU8 - Recordatorio al cliente. */
export function mailRecordatorioCliente(t: DatosTurnoMail): Contenido {
  const nombre = t.cliente.nombre.split(" ")[0];
  return armar(
    `Recordatorio: tu turno de ${t.cancha.toLowerCase()} ${dia(t)} a las ${t.inicio} hs`,
    `¡Hola, ${nombre}! Te esperamos en un rato`,
    `Te recordamos que tenés un turno reservado en Meta Padel ${dia(t)} a las ${t.inicio} hs.`,
    filasTurno(t),
    "Si no vas a poder venir, avisanos respondiendo este mail. ¡Nos vemos en la cancha!",
  );
}

/** CU8 - Recordatorio al panel (turno que empieza pronto). */
export function mailRecordatorioAdmin(t: DatosTurnoMail): Contenido {
  return armar(
    `Próximo turno: ${t.cancha} ${t.inicio} hs - ${t.cliente.nombre}`,
    "Turno próximo a empezar",
    `En un rato empieza este turno. Ya se le mandó el recordatorio al cliente.`,
    [...filasTurno(t), ...filasCliente(t)],
    "Este aviso se envía automáticamente.",
  );
}
