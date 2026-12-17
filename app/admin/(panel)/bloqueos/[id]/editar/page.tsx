import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { FormularioBloqueo } from "@/components/admin/formulario-bloqueo";
import { Aviso, BotonLink, Tarjeta, Titulo } from "@/components/ui";
import { horasParaBloqueo } from "@/lib/bloqueos/horas";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarCanchas, obtenerBloqueo } from "@/lib/turnos/consultas";
import { hoy } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Modificar bloqueo — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** CU5 - Editar un bloqueo existente. */
export default async function EditarBloqueoPage({ params }: PageProps<"/admin/bloqueos/[id]/editar">) {
  const { id } = await params;
  await io(); // usa la fecha/hora actual: se calcula en cada pedido
  const bloqueo = await obtenerBloqueo(Number(id));
  if (!bloqueo) notFound();

  if (bloqueo.partidoId !== null || bloqueo.torneoId !== null) {
    return (
      <div className="max-w-xl space-y-4">
        <Titulo>Modificar bloqueo</Titulo>
        <Aviso tipo="info">Este bloqueo pertenece a un torneo y se administra desde el torneo.</Aviso>
        <BotonLink href="/admin/bloqueos" variante="secundario">
          Volver
        </BotonLink>
      </div>
    );
  }

  const canchas = await listarCanchas();
  return (
    <div className="max-w-xl">
      <Titulo>Modificar bloqueo</Titulo>
      <Tarjeta>
        <FormularioBloqueo
          hoy={hoy()}
          horas={horasParaBloqueo()}
          canchas={canchas.map((c) => ({ id: c.id, nombre: NOMBRE_CANCHA[c.tipoCancha] }))}
          inicial={{
            bloqueoId: bloqueo.id,
            canchaId: bloqueo.canchaId,
            fecha: bloqueo.fecha,
            horaInicio: bloqueo.inicio,
            horaFin: bloqueo.fin,
            motivo: bloqueo.motivo,
          }}
        />
      </Tarjeta>
    </div>
  );
}
