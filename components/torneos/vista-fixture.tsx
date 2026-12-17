/**
 * Fixture de un torneo: tablas y partidos de grupos, el cuadro de eliminación por rondas,
 * o (americano) la tabla de jugadores y las 7 rondas.
 * Lo usan la página pública (CU11) y el panel (que agrega los formularios de resultado
 * mediante `accionesPartido`).
 */
import type { ReactNode } from "react";
import type { TipoCancha } from "@/lib/db/schema";
import type { PartidoVista } from "@/lib/torneos/consultas";
import { tablaAmericano, tablaDeGrupo } from "@/lib/torneos/fixture";
import { fechaCorta, fechaLarga } from "@/lib/turnos/horarios";

type Props = {
  partidos: PartidoVista[];
  tipoCancha: TipoCancha;
  clasificadosPorGrupo?: number | null;
  accionesPartido?: (partido: PartidoVista) => ReactNode;
};

export function VistaFixture({ partidos, tipoCancha, clasificadosPorGrupo, accionesPartido }: Props) {
  if (partidos.some((p) => p.fase === "americano")) {
    return <VistaAmericano partidos={partidos} accionesPartido={accionesPartido} />;
  }
  const deGrupos = partidos.filter((p) => p.fase === "grupos");
  const deEliminacion = partidos.filter((p) => p.fase === "eliminacion");
  const grupos = Map.groupBy(deGrupos, (p) => p.grupo!);
  const rondas = Map.groupBy(deEliminacion, (p) => p.ronda!);
  // Si ya se confirmaron los clasificados, se resaltan esos equipos (el admin pudo desempatar).
  const enEliminacion = new Set(deEliminacion.flatMap((p) => [p.equipo1?.id, p.equipo2?.id]).filter((id) => id !== undefined));

  return (
    <div className="space-y-8">
      {grupos.size > 0 && (
        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-navy-900">Fase de grupos</h3>
          <div className="grid gap-4 lg:grid-cols-2">
            {[...grupos].sort(([a], [b]) => a.localeCompare(b)).map(([letra, lista]) => (
              <TarjetaGrupo
                key={letra}
                letra={letra}
                partidos={lista}
                tipoCancha={tipoCancha}
                esClasificado={(equipoId, puesto) =>
                  enEliminacion.size > 0 ? enEliminacion.has(equipoId) : puesto < (clasificadosPorGrupo ?? 0)
                }
                accionesPartido={accionesPartido}
              />
            ))}
          </div>
        </section>
      )}

      {rondas.size > 0 && (
        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-navy-900">
            {grupos.size > 0 ? "Eliminación" : "Cuadro"}
          </h3>
          {/* En el celular las rondas se desplazan de costado. */}
          <div className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2">
            {[...rondas].sort(([a], [b]) => a - b).map(([ronda, lista]) => (
              <div key={ronda} className="w-64 shrink-0 snap-start space-y-3 sm:w-72">
                <p className="text-sm font-semibold uppercase tracking-wide text-royal-600">
                  {lista[0].etiqueta.replace(/ \d+$/, "")}
                </p>
                {lista.map((p) => (
                  <TarjetaPartido key={p.id} partido={p} acciones={accionesPartido?.(p)} />
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function TarjetaGrupo({
  letra,
  partidos,
  tipoCancha,
  esClasificado,
  accionesPartido,
}: {
  letra: string;
  partidos: PartidoVista[];
  tipoCancha: TipoCancha;
  esClasificado: (equipoId: number, puesto: number) => boolean;
  accionesPartido?: (p: PartidoVista) => ReactNode;
}) {
  const nombres = new Map<number, string>();
  for (const p of partidos) {
    if (p.equipo1) nombres.set(p.equipo1.id, p.equipo1.nombre);
    if (p.equipo2) nombres.set(p.equipo2.id, p.equipo2.nombre);
  }
  const tabla = tablaDeGrupo(
    [...nombres.keys()],
    partidos.map((p) => ({ ...p, equipo1Id: p.equipo1?.id ?? null, equipo2Id: p.equipo2?.id ?? null })),
  );
  const esFutbol = tipoCancha === "futbol";

  return (
    <div className="rounded-2xl border border-mist-200 bg-white shadow-sm">
      <p className="border-b border-mist-200 px-4 py-3 font-display font-bold text-navy-900">Grupo {letra}</p>
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-navy-700/60">
          <tr>
            <th className="px-3 py-2 text-left font-medium sm:px-4">Equipo</th>
            <th className="px-2 py-2 font-medium" title="Partidos jugados">PJ</th>
            <th className="px-2 py-2 font-medium" title="Ganados">G</th>
            {esFutbol && <th className="px-2 py-2 font-medium" title="Empatados">E</th>}
            <th className="px-2 py-2 font-medium" title="Perdidos">P</th>
            {esFutbol && <th className="px-4 py-2 font-medium" title="Puntos">Pts</th>}
          </tr>
        </thead>
        <tbody>
          {tabla.map((f, i) => (
            <tr key={f.equipoId} className={`border-t border-mist-100 ${esClasificado(f.equipoId, i) ? "bg-lime-500/10" : ""}`}>
              <td className="px-3 py-2 font-medium text-navy-900 sm:px-4">{nombres.get(f.equipoId)}</td>
              <td className="px-2 py-2 text-center">{f.jugados}</td>
              <td className="px-2 py-2 text-center">{f.ganados}</td>
              {esFutbol && <td className="px-2 py-2 text-center">{f.empatados}</td>}
              <td className="px-2 py-2 text-center">{f.perdidos}</td>
              {esFutbol && <td className="px-4 py-2 text-center font-semibold">{f.puntos}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="space-y-2 border-t border-mist-200 p-3">
        {partidos.map((p) => (
          <TarjetaPartido key={p.id} partido={p} acciones={accionesPartido?.(p)} compacta />
        ))}
      </div>
    </div>
  );
}

function TarjetaPartido({
  partido: p,
  acciones,
  compacta = false,
}: {
  partido: PartidoVista;
  acciones?: ReactNode;
  compacta?: boolean;
}) {
  const fila = (equipo: PartidoVista["equipo1"], companero: PartidoVista["companero1"], games: number | null) => {
    const gano = equipo !== null && p.ganadorId === equipo.id;
    // Americano: cada lado es una pareja ("Ana y Beto") y se muestran sus games.
    const nombre = equipo ? (companero ? `${equipo.nombre} y ${companero.nombre}` : equipo.nombre) : "A definir";
    return (
      <p className={`flex justify-between gap-2 ${gano ? "font-bold text-navy-900" : "text-navy-800"}`}>
        <span className={`min-w-0 break-words ${equipo ? "" : "italic text-navy-700/40"}`}>{nombre}</span>
        <span className="shrink-0">
          {games !== null && <span className="mr-1.5">{games}</span>}
          {gano && <span className="text-lime-500" aria-label="ganador">●</span>}
        </span>
      </p>
    );
  };
  const esAmericano = p.fase === "americano";

  return (
    <div className={`rounded-xl border border-mist-200 ${compacta ? "bg-mist-50 p-3" : "bg-white p-3 shadow-sm"}`}>
      <div className="mb-1.5 flex flex-wrap justify-between gap-x-2 text-xs text-navy-700/60">
        <span>
          #{p.numero} · {p.etiqueta}
        </span>
        {/* Los partidos se juegan en orden (#1, #2...). Solo los torneos anteriores tienen horario por partido. */}
        {p.fecha && <span title={fechaLarga(p.fecha)}>{`${fechaCorta(p.fecha)} · ${p.hora} hs`}</span>}
      </div>
      <div className="space-y-0.5 text-sm">
        {fila(p.equipo1, p.companero1, p.games1)}
        {fila(p.equipo2, p.companero2, p.games2)}
      </div>
      {p.resultado && !esAmericano && (
        <p className="mt-1.5 text-sm text-royal-600">
          {p.resultado}
          {p.empate && " (empate)"}
        </p>
      )}
      {acciones}
    </div>
  );
}

/** Americano: tabla de jugadores (partidos ganados y games) y los partidos ronda por ronda. */
function VistaAmericano({
  partidos,
  accionesPartido,
}: {
  partidos: PartidoVista[];
  accionesPartido?: (p: PartidoVista) => ReactNode;
}) {
  const nombres = new Map<number, string>();
  for (const p of partidos) {
    for (const j of [p.equipo1, p.companero1, p.equipo2, p.companero2]) if (j) nombres.set(j.id, j.nombre);
  }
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
  const rondas = [...Map.groupBy(partidos, (p) => p.ronda!)].sort(([a], [b]) => a - b);

  return (
    <div className="space-y-8">
      <section>
        <h3 className="mb-3 font-display text-lg font-bold text-navy-900">Tabla de jugadores</h3>
        <div className="overflow-x-auto rounded-2xl border border-mist-200">
          <table className="w-full text-sm">
            <thead className="bg-mist-50 text-xs text-navy-700/60">
              <tr>
                <th className="px-3 py-2 text-left font-medium">#</th>
                <th className="px-3 py-2 text-left font-medium">Jugador</th>
                <th className="px-2 py-2 font-medium" title="Partidos jugados">PJ</th>
                <th className="px-2 py-2 font-medium" title="Partidos ganados">PG</th>
                <th className="px-2 py-2 font-medium" title="Games a favor y en contra">Games</th>
                <th className="px-3 py-2 font-medium" title="Diferencia de games">Dif.</th>
              </tr>
            </thead>
            <tbody>
              {tabla.map((f, i) => (
                <tr key={f.jugadorId} className={`border-t border-mist-100 ${i === 0 && f.jugados > 0 ? "bg-lime-500/10" : ""}`}>
                  <td className="px-3 py-2 text-navy-700/60">{i + 1}</td>
                  <td className="px-3 py-2 font-medium text-navy-900">{nombres.get(f.jugadorId)}</td>
                  <td className="px-2 py-2 text-center">{f.jugados}</td>
                  <td className="px-2 py-2 text-center font-semibold">{f.ganados}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-center">
                    {f.gamesAFavor}-{f.gamesEnContra}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {f.gamesAFavor - f.gamesEnContra > 0 ? "+" : ""}
                    {f.gamesAFavor - f.gamesEnContra}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-navy-700/60">
          Gana quien suma más partidos ganados; si empatan, desempata la diferencia de games.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="font-display text-lg font-bold text-navy-900">Rondas</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rondas.map(([ronda, lista]) => (
            <div key={ronda} className="space-y-2 rounded-2xl border border-mist-200 bg-mist-50 p-3">
              <p className="text-sm font-semibold uppercase tracking-wide text-royal-600">Ronda {ronda}</p>
              {lista.map((p) => (
                <TarjetaPartido key={p.id} partido={p} acciones={accionesPartido?.(p)} />
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
