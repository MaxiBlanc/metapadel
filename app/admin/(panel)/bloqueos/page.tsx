import type { Metadata } from "next";
import { io } from "next/cache";
import { BotonConfirmar } from "@/components/admin/boton-confirmar";
import { FormularioBloqueo } from "@/components/admin/formulario-bloqueo";
import { Aviso, BotonLink, Tarjeta, Titulo } from "@/components/ui";
import { eliminarBloqueoAccion } from "@/lib/bloqueos/acciones";
import { horasParaBloqueo } from "@/lib/bloqueos/horas";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarBloqueosDesde, listarCanchas } from "@/lib/turnos/consultas";
import { fechaLarga, hoy } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Bloqueos — Panel Meta Padel" };

const AVISOS: Record<string, string> = {
  creado: "El horario quedó bloqueado.",
  modificado: "El bloqueo se modificó correctamente.",
};

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** CU5 - Bloquear horarios (clases, mantenimiento, etc.). */
export default async function BloqueosPage({ searchParams }: PageProps<"/admin/bloqueos">) {
  const sp = await searchParams;
  await io(); // usa la fecha/hora actual: se calcula en cada pedido
  const hoyStr = hoy();
  const [canchas, bloqueos] = await Promise.all([listarCanchas(), listarBloqueosDesde(hoyStr)]);
  const nombreCancha = new Map(canchas.map((c) => [c.id, NOMBRE_CANCHA[c.tipoCancha]]));
  const aviso = typeof sp.aviso === "string" ? AVISOS[sp.aviso] : undefined;

  // Agrupa los bloqueos por fecha para mostrarlos ordenados.
  const porFecha = Map.groupBy(bloqueos, (b) => b.fecha);

  return (
    <div>
      <Titulo subtitulo="Reservá horarios para clases u otros usos. Quedan como no disponibles para el público.">
        Bloqueos de horario
      </Titulo>

      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        <Tarjeta>
          <h2 className="mb-4 font-display text-lg font-bold text-navy-900">Nuevo bloqueo</h2>
          <FormularioBloqueo
            hoy={hoyStr}
            horas={horasParaBloqueo()}
            canchas={canchas.map((c) => ({ id: c.id, nombre: NOMBRE_CANCHA[c.tipoCancha] }))}
          />
        </Tarjeta>

        <div className="space-y-4">
          {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
          <h2 className="font-display text-lg font-bold text-navy-900">Próximos bloqueos</h2>

          {bloqueos.length === 0 && (
            <p className="text-navy-700/60">No hay bloqueos cargados de hoy en adelante.</p>
          )}

          {[...porFecha].map(([fecha, lista]) => (
            <Tarjeta key={fecha} className="p-0 sm:p-0">
              <p className="border-b border-mist-200 px-4 py-2.5 font-semibold text-navy-900">
                {fechaLarga(fecha)}
              </p>
              <ul className="divide-y divide-mist-100">
                {lista.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div>
                      <p className="font-medium text-navy-900">
                        <span className="font-mono">
                          {b.inicio}–{b.fin}
                        </span>{" "}
                        · {nombreCancha.get(b.canchaId)}
                      </p>
                      <p className="text-navy-700/70">{b.motivo}</p>
                    </div>
                    {b.partidoId === null && b.torneoId === null ? (
                      <div className="flex gap-2">
                        <BotonLink href={`/admin/bloqueos/${b.id}/editar`} variante="secundario" chico>
                          Editar
                        </BotonLink>
                        <BotonConfirmar
                          accion={eliminarBloqueoAccion.bind(null, b.id)}
                          confirmacion={`¿Cancelar el bloqueo "${b.motivo}" (${b.inicio}–${b.fin})?\n\nEl horario vuelve a quedar disponible.`}
                        >
                          Cancelar
                        </BotonConfirmar>
                      </div>
                    ) : (
                      <span className="text-xs text-navy-700/60">Se administra desde el torneo</span>
                    )}
                  </li>
                ))}
              </ul>
            </Tarjeta>
          ))}
        </div>
      </div>
    </div>
  );
}
