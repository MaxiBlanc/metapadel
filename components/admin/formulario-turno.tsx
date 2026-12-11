"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Aviso, Boton, Campo, clasesBoton, clasesInput } from "@/components/ui";
import { type EstadoFormularioTurno, guardarTurno } from "@/lib/turnos/acciones-admin";
import type { FranjaConEstado } from "@/lib/turnos/consultas";

type Props = {
  canchas: { id: number; nombre: string }[];
  hoy: string;
  /** Si viene turnoId, el formulario modifica ese turno; si no, carga uno nuevo. */
  inicial: {
    turnoId?: number;
    canchaId: number;
    fecha: string;
    hora: string;
    nombre?: string;
    telefono?: string;
    gmail?: string;
  };
};

export function FormularioTurno({ canchas, hoy, inicial }: Props) {
  const [estado, accion, enviando] = useActionState<EstadoFormularioTurno, FormData>(
    guardarTurno,
    undefined,
  );
  const editando = inicial.turnoId !== undefined;

  const [canchaId, setCanchaId] = useState(inicial.canchaId);
  const [fecha, setFecha] = useState(inicial.fecha);
  const [hora, setHora] = useState(inicial.hora);

  // Horarios de la cancha y fecha elegidas (se piden al servidor cada vez que cambian).
  const clave = `${canchaId}|${fecha}`;
  const [horarios, setHorarios] = useState<{ clave: string; franjas: FranjaConEstado[] }>();
  useEffect(() => {
    if (!fecha) return;
    let vigente = true;
    const params = new URLSearchParams({ canchaId: String(canchaId), fecha });
    if (inicial.turnoId) params.set("excluirTurno", String(inicial.turnoId));
    fetch(`/admin/api/horarios?${params}`)
      .then((r) => (r.ok ? r.json() : { franjas: [] }))
      .then((data) => {
        if (vigente) setHorarios({ clave: `${canchaId}|${fecha}`, franjas: data.franjas });
      });
    return () => {
      vigente = false;
    };
  }, [canchaId, fecha, inicial.turnoId]);

  const franjas = horarios?.clave === clave ? horarios.franjas : null;
  const errores = estado?.errores ?? {};
  const valores = estado?.valores ?? {};

  return (
    <form action={accion} className="space-y-6" noValidate>
      {editando && <input type="hidden" name="turnoId" value={inicial.turnoId} />}
      <input type="hidden" name="canchaId" value={canchaId} />
      <input type="hidden" name="hora" value={hora} />

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-display text-lg font-bold text-navy-900">Turno</legend>
        <Campo
          etiqueta="Cancha"
          htmlFor="cancha"
          ayuda={editando ? "La cancha de un turno no se puede cambiar." : undefined}
        >
          <select
            id="cancha"
            value={canchaId}
            disabled={editando}
            onChange={(e) => {
              setCanchaId(Number(e.target.value));
              setHora("");
            }}
            className={clasesInput}
          >
            {canchas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Día" htmlFor="fecha">
          <input
            id="fecha"
            name="fecha"
            type="date"
            min={hoy}
            value={fecha}
            onChange={(e) => {
              setFecha(e.target.value);
              setHora("");
            }}
            className={clasesInput}
          />
        </Campo>
      </fieldset>

      <div>
        <p className="mb-2 text-sm font-medium text-navy-800">Horario</p>
        {!franjas ? (
          <p className="text-sm text-navy-700/60">Cargando horarios…</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {franjas.map((f) => {
              const libre = f.estado === "libre";
              const elegido = f.inicio === hora;
              return (
                <button
                  key={f.inicio}
                  type="button"
                  disabled={!libre}
                  onClick={() => setHora(f.inicio)}
                  aria-pressed={elegido}
                  className={`rounded-lg border px-2 py-2 text-sm transition ${
                    elegido
                      ? "border-lime-500 bg-lime-500 font-semibold text-navy-950"
                      : libre
                        ? "border-royal-100 bg-royal-100/40 text-navy-900 hover:border-royal-500"
                        : "cursor-not-allowed border-mist-200 bg-mist-100 text-navy-700/40 line-through"
                  }`}
                >
                  {f.inicio}
                  <span className="block text-[11px] no-underline opacity-70">
                    {libre ? `a ${f.fin}` : f.estado === "ocupado" ? "ocupado" : "pasado"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {errores.hora && <p className="mt-1 text-sm text-red-600">{errores.hora}</p>}
      </div>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-display text-lg font-bold text-navy-900">Cliente</legend>
        <Campo etiqueta="Nombre y apellido" htmlFor="nombre" error={errores.nombre}>
          <input
            id="nombre"
            name="nombre"
            defaultValue={valores.nombre ?? inicial.nombre}
            aria-invalid={!!errores.nombre}
            className={clasesInput}
          />
        </Campo>
        <Campo etiqueta="Teléfono" htmlFor="telefono" error={errores.telefono}>
          <input
            id="telefono"
            name="telefono"
            type="tel"
            defaultValue={valores.telefono ?? inicial.telefono}
            aria-invalid={!!errores.telefono}
            className={clasesInput}
          />
        </Campo>
        <Campo etiqueta="Gmail" htmlFor="gmail" error={errores.gmail}>
          <input
            id="gmail"
            name="gmail"
            type="email"
            defaultValue={valores.gmail ?? inicial.gmail}
            aria-invalid={!!errores.gmail}
            className={clasesInput}
          />
        </Campo>
      </fieldset>

      {estado?.error && <Aviso>{estado.error}</Aviso>}

      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : editando ? "Guardar cambios" : "Cargar turno"}
        </Boton>
        <Link href={`/admin/turnos?desde=${inicial.fecha}&hasta=${inicial.fecha}`} className={clasesBoton("secundario")}>
          Volver
        </Link>
      </div>
    </form>
  );
}
