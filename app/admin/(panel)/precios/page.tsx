import type { Metadata } from "next";
import { io } from "next/cache";
import { FormularioAccion } from "@/components/admin/formulario-accion";
import { clasesInput, Tarjeta, Titulo } from "@/components/ui";
import { DURACION_TURNO_MINUTOS, NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarCanchas } from "@/lib/turnos/consultas";
import { formatearPrecio } from "@/lib/turnos/horarios";
import { cambiarPrecioAccion } from "@/lib/turnos/precios";

export const metadata: Metadata = { title: "Precios — Panel Meta Padel" };

// Página del panel: depende de la sesión, se arma en cada pedido.
export const instant = false;

/** Precio del turno de cada cancha. */
export default async function PreciosPage() {
  await io();
  const canchas = await listarCanchas();

  return (
    <div className="max-w-3xl">
      <Titulo subtitulo="El precio nuevo se aplica a las reservas que se hagan desde ahora. Los turnos ya reservados mantienen su precio.">
        Precios de los turnos
      </Titulo>
      <div className="grid gap-4 sm:grid-cols-2">
        {canchas.map((c) => (
          <Tarjeta key={c.id}>
            <p className="font-display text-xl font-bold text-navy-900">{NOMBRE_CANCHA[c.tipoCancha]}</p>
            <p className="text-sm text-navy-700/70">Turnos de {DURACION_TURNO_MINUTOS[c.tipoCancha]} minutos</p>
            <p className="mt-3 text-2xl font-semibold text-royal-600">{formatearPrecio(c.precioTurno)}</p>
            <FormularioAccion accion={cambiarPrecioAccion.bind(null, c.id)} textoBoton="Guardar precio" className="mt-4">
              <label htmlFor={`precio-${c.id}`} className="block text-sm font-medium text-navy-800">
                Precio nuevo
              </label>
              <input
                id={`precio-${c.id}`}
                name="precio"
                inputMode="decimal"
                defaultValue={c.precioTurno}
                className={clasesInput}
              />
            </FormularioAccion>
          </Tarjeta>
        ))}
      </div>
    </div>
  );
}
