import { HORA_APERTURA, HORA_CIERRE, PASO_BLOQUEO_MINUTOS } from "@/lib/turnos/config";
import { aHora, aMinutos } from "@/lib/turnos/horarios";

/** Horas que se pueden elegir para un bloqueo: 11:00, 11:30, ..., 23:00. */
export function horasParaBloqueo(): string[] {
  const horas: string[] = [];
  for (let m = aMinutos(HORA_APERTURA); m <= aMinutos(HORA_CIERRE); m += PASO_BLOQUEO_MINUTOS) {
    horas.push(aHora(m));
  }
  return horas;
}
