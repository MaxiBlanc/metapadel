"use client";

import { useActionState } from "react";
import { Aviso, Boton, Campo, clasesInput } from "@/components/ui";
import type { EstadoFormularioTorneo } from "@/lib/torneos/acciones";

type Accion = (prev: EstadoFormularioTorneo, formData: FormData) => Promise<EstadoFormularioTorneo>;

/** Crear un torneo o editar sus datos (nombre, fecha, cancha y cantidad prevista). */
export function FormularioTorneo({
  accion,
  canchas,
  hoy,
  inicial,
  textoBoton,
}: {
  accion: Accion;
  canchas: { id: number; nombre: string }[];
  hoy: string;
  inicial?: { nombre: string; fecha: string; canchaId: number; cantidadPrevista: number };
  textoBoton: string;
}) {
  const [estado, ejecutar, enviando] = useActionState(accion, undefined);
  const errores = estado?.errores ?? {};
  const v = estado?.valores;
  const valor = (campo: string, porDefecto?: string | number) => v?.[campo] ?? String(porDefecto ?? "");

  return (
    <form action={ejecutar} className="space-y-4" noValidate>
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
            key={valor("canchaId", inicial?.canchaId)}
            id="canchaId"
            name="canchaId"
            defaultValue={valor("canchaId", inicial?.canchaId ?? canchas[0]?.id)}
            className={clasesInput}
          >
            {canchas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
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
      </div>
      {estado?.error && <Aviso>{estado.error}</Aviso>}
      {estado?.ok && <Aviso tipo="exito">{estado.ok}</Aviso>}
      <Boton type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : textoBoton}
      </Boton>
    </form>
  );
}
