import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EncabezadoPublico, PiePublico } from "@/components/publico/encabezado";
import { EtiquetaEstado } from "@/components/torneos/etiqueta-estado";
import { VistaFixture } from "@/components/torneos/vista-fixture";
import { BotonLink, Tarjeta, Titulo } from "@/components/ui";
import { esIndividual, NOMBRE_FORMATO } from "@/lib/torneos/config";
import { obtenerTorneoPublico, type PartidoVista } from "@/lib/torneos/consultas";
import { empatadosEnTabla, tablaAmericano } from "@/lib/torneos/fixture";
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
  const { torneo, tipoCancha, partidos, fixturePublicado, equiposAceptados, horarios } = datos;
  // Los torneos anteriores tienen un horario por partido; los nuevos se juegan en orden.
  const enOrden = partidos.every((p) => !p.fecha);
  const nombreCampeon = torneo.estado === "finalizado" ? campeonDe(partidos) : undefined;
  const individual = esIndividual(torneo);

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
            <p className="text-sm text-navy-700/70">
              {individual
                ? "Es un americano: te anotás solo y vas rotando de pareja. Son 8 lugares."
                : "Enviá la solicitud de tu equipo y el complejo la confirma."}
            </p>
          </div>
          <BotonLink href={`/torneos/${torneo.id}/inscribir`} variante="acento">
            {individual ? "Inscribirme" : "Inscribir equipo"}
          </BotonLink>
        </Tarjeta>
      )}
      {fixturePublicado && horarios.length > 0 && (
        <Tarjeta>
          <h2 className="mb-3 font-display text-lg font-bold text-navy-900">Días y horarios</h2>
          <ul className="space-y-1.5 text-sm">
            {horarios.map((h) => (
              <li key={`${h.fecha} ${h.inicio}`} className="flex flex-wrap justify-between gap-x-3 rounded-lg bg-mist-50 px-3 py-2">
                <span className="font-medium text-navy-900">{fechaLarga(h.fecha)}</span>
                <span className="text-navy-800">
                  de {h.inicio} a {h.fin} hs
                </span>
              </li>
            ))}
          </ul>
          {enOrden && (
            <p className="mt-3 text-sm text-navy-700/70">Los partidos se juegan en orden: #1, #2, #3…</p>
          )}
        </Tarjeta>
      )}
      {fixturePublicado ? (
        <Tarjeta>
          <VistaFixture partidos={partidos} tipoCancha={tipoCancha} clasificadosPorGrupo={torneo.clasificadosPorGrupo} />
        </Tarjeta>
      ) : (
        <Tarjeta>
          <h2 className="mb-3 font-display text-lg font-bold text-navy-900">
            {individual ? "Jugadores" : "Equipos"} confirmados ({equiposAceptados.length}
            {individual && " de 8"})
          </h2>
          {equiposAceptados.length === 0 ? (
            <p className="text-sm text-navy-700/60">Todavía no hay {individual ? "jugadores" : "equipos"} confirmados.</p>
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

/** Campeón: el ganador de la final, o en el americano el primero de la tabla (si no hay empate). */
function campeonDe(partidos: PartidoVista[]): string | undefined {
  if (partidos.some((p) => p.fase === "americano")) {
    const nombres = new Map(
      partidos.flatMap((p) => [p.equipo1, p.companero1, p.equipo2, p.companero2]).filter((j) => j !== null).map((j) => [j.id, j.nombre]),
    );
    const tabla = tablaAmericano(
      [...nombres.keys()],
      partidos.map((p) => ({
        equipo1Id: p.equipo1?.id ?? null,
        companero1Id: p.companero1?.id ?? null,
        equipo2Id: p.equipo2?.id ?? null,
        companero2Id: p.companero2?.id ?? null,
        games1: p.games1,
        games2: p.games2,
      })),
    );
    if (tabla.length === 0 || (tabla.length > 1 && empatadosEnTabla(tabla[0], tabla[1]))) return undefined;
    return nombres.get(tabla[0].jugadorId);
  }
  const final = partidos.find((p) => p.etiqueta === "Final");
  return final ? [final.equipo1, final.equipo2].find((e) => e && e.id === final.ganadorId)?.nombre : undefined;
}
