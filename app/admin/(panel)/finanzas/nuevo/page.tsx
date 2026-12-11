import type { Metadata } from "next";
import { io } from "next/cache";
import { FormularioMovimiento } from "@/components/admin/formulario-movimiento";
import { Tarjeta, Titulo } from "@/components/ui";
import { crearMovimientoAccion } from "@/lib/finanzas/acciones";
import { turnosParaAsociar } from "@/lib/finanzas/consultas";

export const metadata: Metadata = { title: "Registrar movimiento — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** CU6 - Registrar un ingreso o egreso cargado a mano. */
export default async function NuevoMovimientoPage() {
  await io(); // la lista de turnos depende de la fecha actual
  const turnos = await turnosParaAsociar();
  return (
    <div className="max-w-2xl">
      <Titulo subtitulo="Por ejemplo, un gasto del complejo o un cobro que no sea de un turno.">
        Registrar movimiento
      </Titulo>
      <Tarjeta>
        <FormularioMovimiento accion={crearMovimientoAccion} turnos={turnos} textoBoton="Registrar" />
      </Tarjeta>
    </div>
  );
}
