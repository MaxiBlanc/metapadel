import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EncabezadoPublico, PiePublico } from "@/components/publico/encabezado";
import { EtiquetaEstado } from "@/components/torneos/etiqueta-estado";
import { VistaFixture } from "@/components/torneos/vista-fixture";
import { Tarjeta, Titulo } from "@/components/ui";
import { NOMBRE_FORMATO } from "@/lib/torneos/config";
import { obtenerTorneoPublico } from "@/lib/torneos/consultas";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { fechaLarga } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Fixture — Meta Padel" };

/** CU11 - Fixture y resultados de un torneo publicado. */
export default function FixturePublicoPage({ params }: PageProps<"/torneos/[id]">) {
  return (
    <div className="flex min-h-screen flex-col bg-mist-50">
      <EncabezadoPublico />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Link href="/torneos" className="mb-4 inline-block text-sm text-royal-600 hover:underline">
          ← Todos los torneos
        </Link>
        <Suspense fallback={<p className="text-navy-700/60">Cargando fixture…</p>}>
          <Fixture params={params} />
        </Suspense>
      </main>
      <PiePublico />
    </div>
  );
}

async function Fixture({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const datos = await obtenerTorneoPublico(Number(id));
  if (!datos) notFound(); // solo se ven los torneos publicados o finalizados
  const { torneo, tipoCancha, partidos } = datos;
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
      <Tarjeta>
        <VistaFixture partidos={partidos} tipoCancha={tipoCancha} clasificadosPorGrupo={torneo.clasificadosPorGrupo} />
      </Tarjeta>
    </div>
  );
}
