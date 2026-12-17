"use client";

import { useActionState, useState } from "react";
import { Aviso, Boton, Campo, clasesInput } from "@/components/ui";
import type { TipoFijo } from "@/lib/db/schema";
import { crearFijoAccion } from "@/lib/fijos/acciones";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
/** Número de cada día para la base (0 = domingo), en el orden en que se muestran. */
const NUMERO_DIA = [1, 2, 3, 4, 5, 6, 0];

type Props = {
  /** Cada cancha con los horarios de sus turnos (ej. pádel: 11:00–12:30, 12:30–14:00...). */
  canchas: { id: number; nombre: string; franjas: { inicio: string; fin: string }[] }[];
  /** Horas para un bloqueo: de 30 en 30 minutos dentro del horario de apertura. */
  horas: string[];
  hoy: string;
};

/** Cargar un turno fijo (de un cliente) o un bloqueo fijo, que se repite todas las semanas. */
export function FormularioFijo({ canchas, horas, hoy }: Props) {
  const [estado, accion, enviando] = useActionState(crearFijoAccion, undefined);
  const v = estado?.valores ?? {};
  const errores = estado?.errores ?? {};
  const [tipo, setTipo] = useState<TipoFijo>(v.tipo === "bloqueo" ? "bloqueo" : "turno");
  const [canchaId, setCanchaId] = useState(Number(v.canchaId) || canchas[0]?.id);
  const cancha = canchas.find((c) => c.id === canchaId) ?? canchas[0];

  return (
    <form action={accion} className="space-y-4" noValidate>
      <fieldset>
        <legend className="mb-1 block text-sm font-medium text-navy-800">Qué es</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["turno", "Turno fijo", "Un cliente que juega todas las semanas."],
              ["bloqueo", "Bloqueo fijo", "Clases u otro uso de la cancha."],
            ] as const
          ).map(([valor, titulo, descripcion]) => (
            <label
              key={valor}
              className={`cursor-pointer rounded-xl border p-3 text-sm transition ${
                tipo === valor ? "border-royal-500 bg-royal-100/40" : "border-mist-200 hover:border-royal-500"
              }`}
            >
              <input
                type="radio"
                name="tipo"
                value={valor}
                checked={tipo === valor}
                onChange={() => setTipo(valor)}
                className="mr-2 accent-royal-600"
              />
              <span className="font-semibold text-navy-900">{titulo}</span>
              <span className="mt-1 block text-navy-700/70">{descripcion}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Cancha" htmlFor="canchaId">
          <select
            id="canchaId"
            name="canchaId"
            value={canchaId}
            onChange={(e) => setCanchaId(Number(e.target.value))}
            className={clasesInput}
          >
            {canchas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Día de la semana" htmlFor="diaSemana">
          <select key={v.diaSemana} id="diaSemana" name="diaSemana" defaultValue={v.diaSemana ?? "2"} className={clasesInput}>
            {DIAS.map((d, i) => (
              <option key={d} value={NUMERO_DIA[i]}>
                {d}
              </option>
            ))}
          </select>
        </Campo>

        {tipo === "turno" ? (
          <Campo etiqueta="Horario" htmlFor="horaInicio">
            <select
              key={`${cancha.id}-${v.horaInicio}`}
              id="horaInicio"
              name="horaInicio"
              defaultValue={v.horaInicio}
              className={clasesInput}
            >
              {cancha.franjas.map((f) => (
                <option key={f.inicio} value={f.inicio}>
                  {f.inicio} a {f.fin}
                </option>
              ))}
            </select>
          </Campo>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Desde" htmlFor="horaInicio">
              <select key={v.horaInicio} id="horaInicio" name="horaInicio" defaultValue={v.horaInicio || horas[0]} className={clasesInput}>
                {horas.slice(0, -1).map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Hasta" htmlFor="horaFin">
              <select key={v.horaFin} id="horaFin" name="horaFin" defaultValue={v.horaFin || horas[3]} className={clasesInput}>
                {horas.slice(1).map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </Campo>
          </div>
        )}

        <Campo etiqueta="A partir del" htmlFor="desde" ayuda="Se repite todas las semanas, sin fecha de fin.">
          <input id="desde" name="desde" type="date" min={hoy} defaultValue={v.desde || hoy} className={clasesInput} />
        </Campo>
      </div>

      {tipo === "turno" ? (
        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-semibold text-navy-900">Cliente</legend>
          <Campo etiqueta="Nombre y apellido" htmlFor="nombre" error={errores.nombre}>
            <input id="nombre" name="nombre" defaultValue={v.nombre} aria-invalid={!!errores.nombre} className={clasesInput} />
          </Campo>
          <Campo etiqueta="Teléfono" htmlFor="telefono" error={errores.telefono}>
            <input id="telefono" name="telefono" type="tel" defaultValue={v.telefono} aria-invalid={!!errores.telefono} className={clasesInput} />
          </Campo>
          <Campo etiqueta="Gmail" htmlFor="gmail" error={errores.gmail} ayuda="Le llega el recordatorio de cada turno.">
            <input id="gmail" name="gmail" type="email" defaultValue={v.gmail} aria-invalid={!!errores.gmail} className={clasesInput} />
          </Campo>
        </fieldset>
      ) : (
        <Campo etiqueta="Motivo" htmlFor="motivo">
          <input id="motivo" name="motivo" defaultValue={v.motivo} placeholder="Ej. Clase de pádel" className={clasesInput} />
        </Campo>
      )}

      {estado?.error && <Aviso>{estado.error}</Aviso>}
      <Boton type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : tipo === "turno" ? "Guardar turno fijo" : "Guardar bloqueo fijo"}
      </Boton>
    </form>
  );
}
