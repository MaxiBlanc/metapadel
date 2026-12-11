"use client";

import { useState } from "react";
import { FormularioAccion } from "@/components/admin/formulario-accion";
import { clasesInput } from "@/components/ui";
import type { FormatoTorneo } from "@/lib/db/schema";
import type { EstadoAccion } from "@/lib/torneos/acciones";
import { NOMBRE_FORMATO } from "@/lib/torneos/config";

type Accion = (prev: EstadoAccion, formData: FormData) => Promise<EstadoAccion>;

/** Elegir el formato del torneo; si es con grupos, cuántos grupos y cuántos clasifican. */
export function FormularioFormato({
  accion,
  inicial,
}: {
  accion: Accion;
  inicial: { formato: FormatoTorneo | null; cantidadGrupos: number | null; clasificadosPorGrupo: number | null };
}) {
  const [formato, setFormato] = useState<FormatoTorneo | null>(inicial.formato);

  return (
    <FormularioAccion accion={accion} textoBoton="Guardar formato">
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(NOMBRE_FORMATO) as FormatoTorneo[]).map((f) => (
          <label
            key={f}
            className={`cursor-pointer rounded-xl border p-3 text-sm transition ${
              formato === f ? "border-royal-500 bg-royal-100/40" : "border-mist-200 hover:border-royal-500"
            }`}
          >
            <input
              type="radio"
              name="formato"
              value={f}
              checked={formato === f}
              onChange={() => setFormato(f)}
              className="mr-2 accent-royal-600"
            />
            <span className="font-semibold text-navy-900">{NOMBRE_FORMATO[f]}</span>
            <span className="mt-1 block text-navy-700/70">
              {f === "eliminacion_directa"
                ? "Cuadro de llaves: el que pierde queda afuera."
                : "Primero todos contra todos en cada grupo; los mejores pasan al cuadro de eliminación."}
            </span>
          </label>
        ))}
      </div>

      {formato === "grupos_eliminacion" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-navy-800">Cantidad de grupos</span>
            <input
              name="cantidadGrupos"
              type="number"
              min={1}
              defaultValue={inicial.cantidadGrupos ?? 2}
              className={clasesInput}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-navy-800">Clasifican por grupo</span>
            <input
              name="clasificadosPorGrupo"
              type="number"
              min={1}
              defaultValue={inicial.clasificadosPorGrupo ?? 2}
              className={clasesInput}
            />
          </label>
        </div>
      )}
    </FormularioAccion>
  );
}
