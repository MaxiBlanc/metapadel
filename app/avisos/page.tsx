import type { Metadata } from "next";
import { Suspense } from "react";
import { TarjetaAviso } from "@/components/avisos/tarjeta-aviso";
import { EncabezadoPublico, PiePublico } from "@/components/publico/encabezado";
import { Titulo } from "@/components/ui";
import { listarAvisosPublicos } from "@/lib/avisos/consultas";

export const metadata: Metadata = { title: "Avisos — Meta Padel" };

/** CU7 - Novedades del complejo, de la más reciente a la más vieja. */
export default function AvisosPublicosPage() {
  return (
    <div className="flex min-h-screen flex-col bg-mist-50">
      <EncabezadoPublico />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <Titulo subtitulo="Novedades, horarios especiales y torneos del complejo.">Avisos</Titulo>
        <Suspense fallback={<p className="text-navy-700/60">Cargando avisos…</p>}>
          <ListaAvisos />
        </Suspense>
      </main>
      <PiePublico />
    </div>
  );
}

async function ListaAvisos() {
  const avisos = await listarAvisosPublicos();
  if (avisos.length === 0) return <p className="text-navy-700/60">Por ahora no hay avisos publicados.</p>;
  return (
    <div className="space-y-4">
      {avisos.map((a) => (
        <TarjetaAviso key={a.id} aviso={a} enlaceTorneo={a.torneo?.publico ? `/torneos/${a.torneo.id}` : undefined} />
      ))}
    </div>
  );
}
