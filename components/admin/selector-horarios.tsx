"use client";

import { useActionState, useEffect, useState } from "react";
import { Aviso, Boton, clasesInput } from "@/components/ui";
import type { FranjaConEstado } from "@/lib/turnos/consultas";

type Accion = (prev: { error?: string } | undefined, formData: FormData) => Promise<{ error?: string } | undefined>;

/**
 * El admin recorre los días que quiera y marca horarios libres de la cancha del torneo
 * (igual que al cargar un turno). Al confirmar, los partidos se ubican en esos horarios
 * en orden cronológico.
 */
export function SelectorHorarios({
  accion,
  canchaId,
  fechaInicial,
  hoy,
  cantidadPartidos,
  textoBoton,
}: {
  accion: Accion;
  canchaId: number;
  fechaInicial: string;
  hoy: string;
  cantidadPartidos: number;
  textoBoton: string;
}) {
  const [estado, ejecutar, enviando] = useActionState(accion, undefined);
  const [fecha, setFecha] = useState(fechaInicial);
  const [elegidos, setElegidos] = useState<string[]>([]); // "YYYY-MM-DD HH:MM"
  const [horarios, setHorarios] = useState<{ fecha: string; franjas: FranjaConEstado[] }>();

  useEffect(() => {
    let vigente = true;
    fetch(`/admin/api/horarios?${new URLSearchParams({ canchaId: String(canchaId), fecha })}`)
      .then((r) => (r.ok ? r.json() : { franjas: [] }))
      .then((data) => vigente && setHorarios({ fecha, franjas: data.franjas }));
    return () => {
      vigente = false;
    };
  }, [canchaId, fecha]);

  const franjas = horarios?.fecha === fecha ? horarios.franjas : null;
  const completo = elegidos.length >= cantidadPartidos;
  const ordenados = [...elegidos].sort();

  function alternar(clave: string) {
    setElegidos((actual) =>
      actual.includes(clave) ? actual.filter((c) => c !== clave) : completo ? actual : [...actual, clave],
    );
  }

  return (
    <form action={ejecutar} className="grid gap-6 lg:grid-cols-[1fr_300px]">
      {ordenados.map((c) => (
        <input key={c} type="hidden" name="horario" value={c} />
      ))}

      <div className="space-y-4">
        <label className="block max-w-xs text-sm">
          <span className="mb-1 block font-medium text-navy-800">Día</span>
          <input
            type="date"
            min={hoy}
            value={fecha}
            onChange={(e) => e.target.value && setFecha(e.target.value)}
            className={clasesInput}
          />
        </label>

        {!franjas ? (
          <p className="text-sm text-navy-700/60">Cargando horarios…</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {franjas.map((f) => {
              const clave = `${fecha} ${f.inicio}`;
              const elegido = elegidos.includes(clave);
              const libre = f.estado === "libre";
              return (
                <button
                  key={f.inicio}
                  type="button"
                  disabled={!libre || (completo && !elegido)}
                  onClick={() => alternar(clave)}
                  aria-pressed={elegido}
                  className={`rounded-lg border px-2 py-2 text-sm transition disabled:cursor-not-allowed ${
                    elegido
                      ? "border-lime-500 bg-lime-500 font-semibold text-navy-950"
                      : libre
                        ? "border-royal-100 bg-royal-100/40 text-navy-900 hover:border-royal-500 disabled:opacity-50"
                        : "border-mist-200 bg-mist-100 text-navy-700/40 line-through"
                  }`}
                >
                  {f.inicio}
                  <span className="block text-[11px] opacity-70">
                    {libre ? `a ${f.fin}` : f.estado === "ocupado" ? "ocupado" : "pasado"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <p className="text-xs text-navy-700/60">
          Podés cambiar de día y seguir marcando: los horarios elegidos se mantienen.
        </p>
      </div>

      <aside className="space-y-3 rounded-2xl border border-mist-200 bg-mist-50 p-4">
        <p className="font-display text-lg font-bold text-navy-900">
          {elegidos.length} de {cantidadPartidos} horarios
        </p>
        {ordenados.length === 0 ? (
          <p className="text-sm text-navy-700/60">Todavía no marcaste horarios.</p>
        ) : (
          <ol className="space-y-1 text-sm">
            {ordenados.map((c, i) => {
              const [f, h] = c.split(" ");
              return (
                <li key={c} className="flex items-center justify-between gap-2">
                  <span>
                    <span className="text-navy-700/50">{i + 1}.</span> {f.slice(8)}/{f.slice(5, 7)} · {h} hs
                  </span>
                  <button type="button" onClick={() => alternar(c)} className="text-xs text-red-600 hover:underline">
                    quitar
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {elegidos.length < cantidadPartidos && (
          <Aviso tipo="advertencia">
            {cantidadPartidos - elegidos.length === 1
              ? "1 partido va a quedar sin horario"
              : `${cantidadPartidos - elegidos.length} partidos van a quedar sin horario`}
            . Los podés programar más adelante.
          </Aviso>
        )}
        {estado?.error && <Aviso>{estado.error}</Aviso>}
        <Boton type="submit" disabled={enviando} className="w-full">
          {enviando ? "Guardando…" : textoBoton}
        </Boton>
      </aside>
    </form>
  );
}
