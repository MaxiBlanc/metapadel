import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EncabezadoPublico, PiePublico } from "@/components/publico/encabezado";
import { EtiquetaEstado } from "@/components/torneos/etiqueta-estado";
import { VistaFixture } from "@/components/torneos/vista-fixture";
import { BotonLink, Tarjeta, Titulo } from "@/components/ui";
import { NOMBRE_FORMATO } from "@/lib/torneos/config";
import { obtenerTorneoPublico } from "@/lib/torneos/consultas";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { fechaLarga } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Torneo — Meta Padel" };

/** CU11 - Torneo: inscripción mientras está abierta y, una vez publicado, fixture y resultados. */
export default function TorneoPublicoPage({ params }: PageProps<"/torneos/[id]">) {
  return (
    <div className="flex min-h-screen flex-col bg-mist-50">
      <EncabezadoPublico />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Link href="/torneos" className="mb-4 inline-block text-sm text-royal-600 hover:underline">
          ← Todos los torneos
        </Link>
        <Suspense fallback={<p className="text-navy-700/60">Cargando torneo…</p>}>
          <DetalleTorneo params={params} />
        </Suspense>
      </main>
      <PiePublico />
    </div>
  );
}

async function DetalleTorneo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await io(); // usa la fecha actual: se calcula en cada pedido
  const datos = await obtenerTorneoPublico(Number(id));
  if (!datos) notFound();
  const { torneo, tipoCancha, partidos, fixturePublicado, equiposAceptados } = datos;
  const campeon = torneo.estado === "finalizado" ? partidos.find((p) => p.etiqueta === "Final") : undefined;
  const nombreCampeon =
    campeon && [campeon.equipo1, campeon.equipo2].find((e) => e && e.id === campeon.ganadorId)?.nombre;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Titulo
          subtitulo={`${fechaLarga(torneo.fechaTorneo)} · ${NOMBRE_CANCHA[tipoCancha]}${
            torneo.formato ? ` · ${NOMBRE_FORMATO[torneo.formato]}` : ""
          }`}
        >
          {torneo.nombreTorneo}
        </Titulo>
        <EtiquetaEstado estado={torneo.estado} />
      </div>
      {nombreCampeon && (
        <div className="rounded-2xl bg-navy-900 px-5 py-4 text-white">
          <p className="text-xs uppercase tracking-[0.2em] text-lime-400">Campeón</p>
          <p className="font-display text-2xl font-bold">{nombreCampeon}</p>
        </div>
      )}
      {torneo.estado === "inscripcion_abierta" && (
        <Tarjeta className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-display text-lg font-bold text-navy-900">¡La inscripción está abierta!</p>
            <p className="text-sm text-navy-700/70">Enviá la solicitud de tu equipo y el complejo la confirma.</p>
          </div>
          <BotonLink href={`/torneos/${torneo.id}/inscribir`} variante="acento">
            Inscribir equipo
          </BotonLink>
        </Tarjeta>
      )}
      {fixturePublicado ? (
        <Tarjeta>
          <VistaFixture partidos={partidos} tipoCancha={tipoCancha} clasificadosPorGrupo={torneo.clasificadosPorGrupo} />
        </Tarjeta>
      ) : (
        <Tarjeta>
          <h2 className="mb-3 font-display text-lg font-bold text-navy-900">
            Equipos confirmados ({equiposAceptados.length})
          </h2>
          {equiposAceptados.length === 0 ? (
            <p className="text-sm text-navy-700/60">Todavía no hay equipos confirmados.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {equiposAceptados.map((e) => (
                <li key={e.id} className="break-words rounded-lg bg-mist-50 px-3 py-2 font-medium text-navy-800">
                  {e.nombre}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-navy-700/60">El fixture se publica acá cuando esté listo.</p>
        </Tarjeta>
      )}
    </div>
  );
}
