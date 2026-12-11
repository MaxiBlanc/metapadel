import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { FormularioTurno } from "@/components/admin/formulario-turno";
import { Aviso, BotonLink, Tarjeta, Titulo } from "@/components/ui";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarCanchas, obtenerTurno } from "@/lib/turnos/consultas";
import { hoy, normalizarHora, yaPaso } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Modificar turno — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** CU4b - Modificar un turno existente. */
export default async function EditarTurnoPage({ params }: PageProps<"/admin/turnos/[id]/editar">) {
  const { id } = await params;
  await io(); // usa la fecha/hora actual: se calcula en cada pedido
  const fila = await obtenerTurno(Number(id));
  if (!fila) notFound();

  const { turno, cliente } = fila;
  const inicio = normalizarHora(turno.horaInicio);
  const volver = `/admin/turnos?desde=${turno.fechaTurno}&hasta=${turno.fechaTurno}`;

  if (!turno.estado || yaPaso(turno.fechaTurno, inicio)) {
    return (
      <div className="max-w-3xl space-y-4">
        <Titulo>Modificar turno</Titulo>
        <Aviso tipo="info">
          {turno.estado
            ? "Este turno ya ocurrió y no se puede modificar."
            : "Este turno está cancelado y no se puede modificar."}
        </Aviso>
        <BotonLink href={volver} variante="secundario">
          Volver a turnos
        </BotonLink>
      </div>
    );
  }

  const canchas = await listarCanchas();
  return (
    <div className="max-w-3xl">
      <Titulo subtitulo={`Turno #${turno.id}`}>Modificar turno</Titulo>
      <Tarjeta>
        <FormularioTurno
          hoy={hoy()}
          canchas={canchas.map((c) => ({ id: c.id, nombre: NOMBRE_CANCHA[c.tipoCancha] }))}
          inicial={{
            turnoId: turno.id,
            canchaId: turno.canchaId,
            fecha: turno.fechaTurno,
            hora: inicio,
            nombre: cliente?.nombre,
            telefono: cliente?.telefono,
            gmail: cliente?.gmail ?? undefined,
          }}
        />
      </Tarjeta>
    </div>
  );
}
