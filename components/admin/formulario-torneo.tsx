"use client";

import { useActionState, useState } from "react";
import { Aviso, Boton, Campo, clasesInput } from "@/components/ui";
import type { EstadoFormularioTorneo } from "@/lib/torneos/acciones";

type Accion = (prev: EstadoFormularioTorneo, formData: FormData) => Promise<EstadoFormularioTorneo>;

/** Crear un torneo o editar sus datos (tipo, nombre, fecha, cancha y cantidad prevista). */
export function FormularioTorneo({
  accion,
  canchas,
  hoy,
  inicial,
  textoBoton,
  tipoBloqueado = false,
}: {
  accion: Accion;
  canchas: { id: number; nombre: string }[];
  hoy: string;
  inicial?: { tipo: "equipos" | "americano"; nombre: string; fecha: string; canchaId: number; cantidadPrevista: number };
  textoBoton: string;
  /** Con inscriptos ya no se puede pasar de equipos a americano ni al revés. */
  tipoBloqueado?: boolean;
}) {
  const [estado, ejecutar, enviando] = useActionState(accion, undefined);
  const errores = estado?.errores ?? {};
  const v = estado?.valores;
  const valor = (campo: string, porDefecto?: string | number) => v?.[campo] ?? String(porDefecto ?? "");
  const [tipo, setTipo] = useState(inicial?.tipo ?? "equipos");
  const americano = tipo === "americano";
  // El americano se juega en pádel: al elegirlo, se propone esa cancha.
  const padel = canchas.find((c) => c.nombre === "Pádel");

  return (
    <form action={ejecutar} className="space-y-4" noValidate>
      <fieldset>
        <legend className="mb-1 block text-sm font-medium text-navy-800">Tipo de torneo</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ["equipos", "Por equipos", "Eliminación directa o grupos. Se elige el formato después."],
              ["americano", "Americano", "8 jugadores sueltos que rotan de pareja: 7 rondas, 14 partidos."],
            ] as const
          ).map(([valorTipo, titulo, descripcion]) => (
            <label
              key={valorTipo}
              className={`rounded-xl border p-3 text-sm transition ${
                tipo === valorTipo ? "border-royal-500 bg-royal-100/40" : "border-mist-200"
              } ${tipoBloqueado ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:border-royal-500"}`}
            >
              <input
                type="radio"
                name="tipo"
                value={valorTipo}
                checked={tipo === valorTipo}
                disabled={tipoBloqueado && tipo !== valorTipo}
                onChange={() => setTipo(valorTipo)}
                className="mr-2 accent-royal-600"
              />
              <span className="font-semibold text-navy-900">{titulo}</span>
              <span className="mt-1 block text-navy-700/70">{descripcion}</span>
            </label>
          ))}
        </div>
        {tipoBloqueado && (
          <p className="mt-1 text-xs text-navy-700/60">El tipo no se puede cambiar porque ya hay inscriptos.</p>
        )}
      </fieldset>
      <Campo etiqueta="Nombre del torneo" htmlFor="nombre" error={errores.nombre}>
        <input
          id="nombre"
          name="nombre"
          defaultValue={valor("nombre", inicial?.nombre)}
          placeholder="Ej. Torneo de verano"
          aria-invalid={!!errores.nombre}
          className={clasesInput}
        />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo etiqueta="Fecha" htmlFor="fecha" error={errores.fecha}>
          <input
            id="fecha"
            name="fecha"
            type="date"
            min={hoy}
            defaultValue={valor("fecha", inicial?.fecha)}
            aria-invalid={!!errores.fecha}
            className={clasesInput}
          />
        </Campo>
        <Campo etiqueta="Cancha" htmlFor="canchaId" error={errores.canchaId}>
          <select
            key={`${valor("canchaId", inicial?.canchaId)}-${tipo}`}
            id="canchaId"
            name="canchaId"
            defaultValue={americano && padel ? padel.id : valor("canchaId", inicial?.canchaId ?? canchas[0]?.id)}
            className={clasesInput}
          >
            {(americano && padel ? [padel] : canchas).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
        {americano ? (
          <div className="space-y-1">
            <p className="block text-sm font-medium text-navy-800">Jugadores</p>
            <p className="rounded-lg bg-mist-100 px-3 py-2 text-navy-800">8 (fijo)</p>
          </div>
        ) : (
          <Campo etiqueta="Equipos previstos" htmlFor="cantidadPrevista" error={errores.cantidadPrevista}>
            <input
              id="cantidadPrevista"
              name="cantidadPrevista"
              type="number"
              min={2}
              defaultValue={valor("cantidadPrevista", inicial?.cantidadPrevista ?? 8)}
              aria-invalid={!!errores.cantidadPrevista}
              className={clasesInput}
            />
          </Campo>
        )}
      </div>
      {estado?.error && <Aviso>{estado.error}</Aviso>}
      {estado?.ok && <Aviso tipo="exito">{estado.ok}</Aviso>}
      <Boton type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : textoBoton}
      </Boton>
    </form>
  );
}
