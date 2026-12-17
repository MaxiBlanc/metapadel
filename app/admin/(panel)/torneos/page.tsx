import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { FormularioTorneo } from "@/components/admin/formulario-torneo";
import { EtiquetaEstado } from "@/components/torneos/etiqueta-estado";
import { Aviso, Tarjeta, Titulo } from "@/components/ui";
import { crearTorneoAccion } from "@/lib/torneos/acciones";
import { NOMBRE_FORMATO } from "@/lib/torneos/config";
import { listarTorneos } from "@/lib/torneos/consultas";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarCanchas } from "@/lib/turnos/consultas";
import { fechaLarga, hoy } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Torneos — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** CU10 - Listado de torneos y alta de uno nuevo. */
export default async function TorneosPage({ searchParams }: PageProps<"/admin/torneos">) {
  const { aviso } = await searchParams;
  await io(); // usa la fecha actual: se calcula en cada pedido
  const [torneos, canchas] = await Promise.all([listarTorneos(), listarCanchas()]);

  return (
    <div>
      <Titulo subtitulo="Creá torneos, gestioná las inscripciones, el fixture y los resultados.">
        Torneos
      </Titulo>

      {aviso === "eliminado" && (
        <div className="mb-4">
          <Aviso tipo="exito">Torneo eliminado.</Aviso>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_420px]">
        <div className="space-y-3">
          {torneos.length === 0 && (
            <p className="text-navy-700/60">Todavía no hay torneos. Creá el primero con el formulario.</p>
          )}
          {torneos.map((t) => (
            <Link key={t.id} href={`/admin/torneos/${t.id}`} className="group block">
              <Tarjeta className="transition group-hover:border-royal-500 group-hover:shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-lg font-bold text-navy-900">{t.nombreTorneo}</p>
                    <p className="text-sm text-navy-700/70">
                      {fechaLarga(t.fechaTorneo)} · {NOMBRE_CANCHA[t.tipoCancha]}
                      {t.formato && ` · ${NOMBRE_FORMATO[t.formato]}`}
                    </p>
                  </div>
                  <EtiquetaEstado estado={t.estado} />
                </div>
                <p className="mt-3 text-sm text-navy-800">
                  {t.inscriptos} inscriptos · {t.aceptados} aceptados · {t.cantidadEquiposPrevista} previstos
                  {t.pendientes > 0 && (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      {t.pendientes} para evaluar
                    </span>
                  )}
                </p>
              </Tarjeta>
            </Link>
          ))}
        </div>

        <Tarjeta>
          <h2 className="mb-4 font-display text-lg font-bold text-navy-900">Nuevo torneo</h2>
          <FormularioTorneo
            accion={crearTorneoAccion}
            hoy={hoy()}
            canchas={canchas.map((c) => ({ id: c.id, nombre: NOMBRE_CANCHA[c.tipoCancha] }))}
            textoBoton="Crear torneo"
          />
        </Tarjeta>
      </div>
    </div>
  );
}
