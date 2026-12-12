/**
 * Configuración de las notificaciones por email. Todo sale de variables de entorno
 * (ver .env.example); acá solo están los valores por defecto.
 */

/** Ventana de los recordatorios: se avisa de los turnos que empiezan entre DESDE y HASTA minutos. */
const DESDE_MINUTOS_POR_DEFECTO = 60;
const HASTA_MINUTOS_POR_DEFECTO = 120;

/** Un envío que falló se reintenta, como mínimo, después de estos minutos. */
export const MINUTOS_ENTRE_REINTENTOS = 5;

function minutos(variable: string, porDefecto: number): number {
  const valor = Number(process.env[variable]);
  return Number.isInteger(valor) && valor >= 0 ? valor : porDefecto;
}

export function ventanaRecordatorio(): { desdeMinutos: number; hastaMinutos: number } {
  const desdeMinutos = minutos("RECORDATORIO_DESDE_MINUTOS", DESDE_MINUTOS_POR_DEFECTO);
  const hastaMinutos = minutos("RECORDATORIO_HASTA_MINUTOS", HASTA_MINUTOS_POR_DEFECTO);
  // Si están al revés o son iguales, se usa la ventana por defecto.
  return hastaMinutos > desdeMinutos
    ? { desdeMinutos, hastaMinutos }
    : { desdeMinutos: DESDE_MINUTOS_POR_DEFECTO, hastaMinutos: HASTA_MINUTOS_POR_DEFECTO };
}

/** Casilla del panel que recibe los avisos (nuevas reservas y recordatorios). */
export function emailDelAdmin(): string | null {
  return process.env.ADMIN_NOTIFICATION_EMAIL?.trim().toLowerCase() || null;
}
