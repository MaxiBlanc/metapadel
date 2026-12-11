import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { FormularioMovimiento } from "@/components/admin/formulario-movimiento";
import { Tarjeta, Titulo } from "@/components/ui";
import { editarMovimientoAccion } from "@/lib/finanzas/acciones";
import { obtenerMovimiento, turnosParaAsociar } from "@/lib/finanzas/consultas";

export const metadata: Metadata = { title: "Editar movimiento — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** CU6 - Editar un movimiento existente. */
export default async function EditarMovimientoPage({ params }: PageProps<"/admin/finanzas/[id]/editar">) {
  const { id } = await params;
  await io(); // la lista de turnos depende de la fecha actual
  const movimiento = await obtenerMovimiento(Number(id));
  if (!movimiento) notFound();
  const turnos = await turnosParaAsociar(movimiento.turnoId);

  return (
    <div className="max-w-2xl">
      <Titulo>Editar movimiento</Titulo>
      <Tarjeta>
        <FormularioMovimiento
          accion={editarMovimientoAccion.bind(null, movimiento.id)}
          turnos={turnos}
          inicial={movimiento}
          automatico={movimiento.automatico}
          textoBoton="Guardar cambios"
        />
      </Tarjeta>
    </div>
  );
}
