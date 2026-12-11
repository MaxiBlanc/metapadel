"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Aviso, Boton, Campo, clasesBoton, clasesInput } from "@/components/ui";
import { type EstadoFormularioBloqueo, guardarBloqueo } from "@/lib/bloqueos/acciones";

type Props = {
  canchas: { id: number; nombre: string }[];
  hoy: string;
  /** Horas posibles (de 30 en 30 minutos dentro del horario de apertura). */
  horas: string[];
  inicial?: {
    bloqueoId: number;
    canchaId: number;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    motivo: string;
  };
};

const MOTIVOS_SUGERIDOS = ["Clase de pádel", "Mantenimiento de la cancha", "Evento privado"];

export function FormularioBloqueo({ canchas, hoy, horas, inicial }: Props) {
  const [estado, accion, enviando] = useActionState<EstadoFormularioBloqueo, FormData>(
    guardarBloqueo,
    undefined,
  );
  const v = estado?.valores ?? {};
  // Los <select> llevan `key` para que, si hubo un error, se vuelvan a mostrar con lo elegido.
  const valor = (campo: keyof NonNullable<Props["inicial"]>) =>
    String(v[campo as keyof typeof v] ?? inicial?.[campo] ?? "");

  return (
    <form action={accion} className="space-y-4">
      {inicial && <input type="hidden" name="bloqueoId" value={inicial.bloqueoId} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Cancha" htmlFor="canchaId">
          <select key={valor("canchaId")} id="canchaId" name="canchaId" defaultValue={valor("canchaId")} className={clasesInput}>
            {canchas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Fecha" htmlFor="fecha">
          <input
            id="fecha"
            name="fecha"
            type="date"
            min={hoy}
            required
            defaultValue={valor("fecha") || hoy}
            className={clasesInput}
          />
        </Campo>
        <Campo etiqueta="Desde" htmlFor="horaInicio">
          <select key={valor("horaInicio")} id="horaInicio" name="horaInicio" defaultValue={valor("horaInicio") || horas[0]} className={clasesInput}>
            {horas.slice(0, -1).map((h) => (
              <option key={h}>{h}</option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Hasta" htmlFor="horaFin">
          <select key={valor("horaFin")} id="horaFin" name="horaFin" defaultValue={valor("horaFin") || horas[2]} className={clasesInput}>
            {horas.slice(1).map((h) => (
              <option key={h}>{h}</option>
            ))}
          </select>
        </Campo>
      </div>

      <Campo etiqueta="Motivo" htmlFor="motivo" ayuda="Se muestra en el panel de turnos. El público solo ve el horario como ocupado.">
        <input
          id="motivo"
          name="motivo"
          list="motivos-sugeridos"
          required
          defaultValue={valor("motivo")}
          placeholder="Ej. Clase de pádel"
          className={clasesInput}
        />
        <datalist id="motivos-sugeridos">
          {MOTIVOS_SUGERIDOS.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </Campo>

      {estado?.error && <Aviso>{estado.error}</Aviso>}

      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : inicial ? "Guardar cambios" : "Bloquear horario"}
        </Boton>
        {inicial && (
          <Link href="/admin/bloqueos" className={clasesBoton("secundario")}>
            Volver
          </Link>
        )}
      </div>
    </form>
  );
}
