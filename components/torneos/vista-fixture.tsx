/**
 * Fixture de un torneo: tablas y partidos de grupos, y el cuadro de eliminación por rondas.
 * Lo usan la página pública (CU11) y el panel (que agrega los formularios de resultado
 * mediante `accionesPartido`).
 */
import type { ReactNode } from "react";
import type { TipoCancha } from "@/lib/db/schema";
import type { PartidoVista } from "@/lib/torneos/consultas";
import { tablaDeGrupo } from "@/lib/torneos/fixture";
import { fechaCorta, fechaLarga } from "@/lib/turnos/horarios";

type Props = {
  partidos: PartidoVista[];
  tipoCancha: TipoCancha;
  clasificadosPorGrupo?: number | null;
  accionesPartido?: (partido: PartidoVista) => ReactNode;
};

export function VistaFixture({ partidos, tipoCancha, clasificadosPorGrupo, accionesPartido }: Props) {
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
          <div className="flex gap-4 overflow-x-auto pb-2">
            {[...rondas].sort(([a], [b]) => a - b).map(([ronda, lista]) => (
              <div key={ronda} className="w-72 shrink-0 space-y-3">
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
      <table className="w-full text-sm">
        <thead className="text-xs text-navy-700/60">
          <tr>
            <th className="px-4 py-2 text-left font-medium">Equipo</th>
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
              <td className="px-4 py-2 font-medium text-navy-900">{nombres.get(f.equipoId)}</td>
              <td className="px-2 py-2 text-center">{f.jugados}</td>
              <td className="px-2 py-2 text-center">{f.ganados}</td>
              {esFutbol && <td className="px-2 py-2 text-center">{f.empatados}</td>}
              <td className="px-2 py-2 text-center">{f.perdidos}</td>
              {esFutbol && <td className="px-4 py-2 text-center font-semibold">{f.puntos}</td>}
            </tr>
          ))}
        </tbody>
      </table>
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
  const fila = (equipo: PartidoVista["equipo1"]) => {
    const gano = equipo !== null && p.ganadorId === equipo.id;
    return (
      <p className={`flex justify-between gap-2 ${gano ? "font-bold text-navy-900" : "text-navy-800"}`}>
        <span className={equipo ? "" : "italic text-navy-700/40"}>{equipo?.nombre ?? "A definir"}</span>
        {gano && <span className="text-lime-500" aria-label="ganador">●</span>}
      </p>
    );
  };

  return (
    <div className={`rounded-xl border border-mist-200 ${compacta ? "bg-mist-50 p-3" : "bg-white p-3 shadow-sm"}`}>
      <div className="mb-1.5 flex justify-between gap-2 text-xs text-navy-700/60">
        <span>
          #{p.numero} · {p.etiqueta}
        </span>
        <span title={p.fecha ? fechaLarga(p.fecha) : undefined}>
          {p.fecha ? `${fechaCorta(p.fecha)} · ${p.hora} hs` : "Horario a confirmar"}
        </span>
      </div>
      <div className="space-y-0.5 text-sm">
        {fila(p.equipo1)}
        {fila(p.equipo2)}
      </div>
      {p.resultado && (
        <p className="mt-1.5 text-sm text-royal-600">
          {p.resultado}
          {p.empate && " (empate)"}
        </p>
      )}
      {acciones}
    </div>
  );
}
