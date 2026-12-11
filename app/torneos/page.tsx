import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EncabezadoPublico, PiePublico } from "@/components/publico/encabezado";
import { EtiquetaEstado } from "@/components/torneos/etiqueta-estado";
import { Tarjeta, Titulo } from "@/components/ui";
import { NOMBRE_FORMATO } from "@/lib/torneos/config";
import { listarTorneosPublicos } from "@/lib/torneos/consultas";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { fechaLarga } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Torneos — Meta Padel" };

/** CU11 - Torneos publicados. */
export default function TorneosPublicosPage() {
  return (
    <div className="flex min-h-screen flex-col bg-mist-50">
      <EncabezadoPublico />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Titulo subtitulo="Fixture, horarios y resultados de los torneos del complejo.">Torneos</Titulo>
        <Suspense fallback={<p className="text-navy-700/60">Cargando torneos…</p>}>
          <ListaTorneos />
        </Suspense>
      </main>
      <PiePublico />
    </div>
  );
}

async function ListaTorneos() {
  const torneos = await listarTorneosPublicos();
  if (torneos.length === 0) {
    return <p className="text-navy-700/60">Por ahora no hay torneos publicados. ¡Volvé pronto!</p>;
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {torneos.map(({ torneo, tipoCancha }) => (
        <Link key={torneo.id} href={`/torneos/${torneo.id}`} className="group block">
          <Tarjeta className="h-full transition group-hover:border-royal-500 group-hover:shadow-md">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-xl font-bold text-navy-900">{torneo.nombreTorneo}</p>
              <EtiquetaEstado estado={torneo.estado} />
            </div>
            <p className="mt-1 text-sm text-navy-700/70">
              {fechaLarga(torneo.fechaTorneo)} · {NOMBRE_CANCHA[tipoCancha]}
              {torneo.formato && ` · ${NOMBRE_FORMATO[torneo.formato]}`}
            </p>
            <p className="mt-4 text-sm font-medium text-royal-600 group-hover:underline">Ver fixture →</p>
          </Tarjeta>
        </Link>
      ))}
    </div>
  );
}
