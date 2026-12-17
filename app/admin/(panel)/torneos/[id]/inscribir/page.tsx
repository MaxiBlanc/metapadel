import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { FormularioEquipo } from "@/components/admin/formulario-equipo";
import { Aviso, BotonLink, Tarjeta, Titulo } from "@/components/ui";
import { inscribirEquipoAccion } from "@/lib/torneos/acciones";
import { esIndividual } from "@/lib/torneos/config";
import { obtenerTorneoAdmin } from "@/lib/torneos/consultas";

export const metadata: Metadata = { title: "Inscribir — Panel Meta Padel" };

// Página del panel: depende de la sesión, se arma en cada pedido.
export const instant = false;

/** CU10 paso 2 - Inscribir un equipo con sus jugadores. */
export default async function InscribirEquipoPage({ params }: PageProps<"/admin/torneos/[id]/inscribir">) {
  const { id } = await params;
  await io();
  const datos = await obtenerTorneoAdmin(Number(id));
  if (!datos) notFound();
  const { torneo } = datos;
  const volver = `/admin/torneos/${torneo.id}`;

  return (
    <div className="max-w-3xl">
      <Titulo subtitulo={`Torneo ${torneo.nombreTorneo}`}>
        {esIndividual(torneo) ? "Inscribir jugador" : "Inscribir equipo"}
      </Titulo>
      {torneo.estado !== "inscripcion_abierta" ? (
        <div className="space-y-4">
          <Aviso tipo="info">La inscripción de este torneo está cerrada.</Aviso>
          <BotonLink href={volver} variante="secundario">
            Volver al torneo
          </BotonLink>
        </div>
      ) : (
        <Tarjeta>
          <FormularioEquipo
            accion={inscribirEquipoAccion.bind(null, torneo.id)}
            urlVolver={volver}
            individual={esIndividual(torneo)}
          />
        </Tarjeta>
      )}
    </div>
  );
}
