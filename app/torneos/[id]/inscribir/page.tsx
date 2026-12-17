import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormularioEquipo } from "@/components/admin/formulario-equipo";
import { EncabezadoPublico, PiePublico } from "@/components/publico/encabezado";
import { Aviso, BotonLink, Tarjeta, Titulo } from "@/components/ui";
import { solicitarInscripcion } from "@/lib/torneos/acciones-publicas";
import { esIndividual, recibeSolicitudes } from "@/lib/torneos/config";
import { obtenerTorneoPublico } from "@/lib/torneos/consultas";
import { fechaLarga, hoy } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Inscripción — Meta Padel" };

/** Solicitud de inscripción a un torneo desde la web (el admin la aprueba o rechaza). */
export default function InscribirPublicoPage({ params }: PageProps<"/torneos/[id]/inscribir">) {
  return (
    <div className="flex min-h-screen flex-col bg-mist-50">
      <EncabezadoPublico />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <Suspense fallback={<p className="text-navy-700/60">Cargando torneo…</p>}>
          <Solicitud params={params} />
        </Suspense>
      </main>
      <PiePublico />
    </div>
  );
}

async function Solicitud({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await io(); // usa la fecha actual: se calcula en cada pedido
  const datos = await obtenerTorneoPublico(Number(id));
  if (!datos) notFound();
  const { torneo } = datos;
  const volver = `/torneos/${torneo.id}`;

  return (
    <>
      <Titulo subtitulo={`${torneo.nombreTorneo} · ${fechaLarga(torneo.fechaTorneo)}`}>
        {esIndividual(torneo) ? "Inscribirme al americano" : "Inscribir equipo"}
      </Titulo>
      {recibeSolicitudes(torneo, hoy()) ? (
        <Tarjeta>
          <FormularioEquipo
            accion={solicitarInscripcion.bind(null, torneo.id)}
            urlVolver={volver}
            esSolicitud
            individual={esIndividual(torneo)}
          />
        </Tarjeta>
      ) : (
        <div className="space-y-4">
          <Aviso tipo="info">La inscripción de este torneo está cerrada.</Aviso>
          <BotonLink href={volver} variante="secundario">
            Volver al torneo
          </BotonLink>
        </div>
      )}
    </>
  );
}
