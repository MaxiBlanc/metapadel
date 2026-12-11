/** Un aviso con su fecha y, si viene de un torneo, el enlace al torneo. */
import Link from "next/link";
import type { ReactNode } from "react";
import type { AvisoVista } from "@/lib/avisos/consultas";
import { ZONA_HORARIA } from "@/lib/turnos/config";

export function fechaAviso(fecha: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: ZONA_HORARIA,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(fecha);
}

export function TarjetaAviso({
  aviso,
  enlaceTorneo,
  acciones,
}: {
  aviso: AvisoVista;
  /** A dónde lleva el enlace del torneo (en el panel, a la gestión; en lo público, al fixture). */
  enlaceTorneo?: string;
  acciones?: ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-mist-200 bg-white p-5 text-left shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-xs text-navy-700/60">
            <time dateTime={aviso.fechaPublicacion.toISOString()}>{fechaAviso(aviso.fechaPublicacion)}</time>
            {aviso.torneo && (
              <span className="rounded-full bg-lime-500/20 px-2 py-0.5 font-semibold text-navy-900">Torneo</span>
            )}
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-navy-900">{aviso.titulo}</h3>
        </div>
        {acciones}
      </div>
      <p className="mt-2 whitespace-pre-line text-sm text-navy-800">{aviso.descripcion}</p>
      {aviso.torneo && enlaceTorneo && (
        <Link href={enlaceTorneo} className="mt-3 inline-block text-sm font-medium text-royal-600 hover:underline">
          Ver el torneo {aviso.torneo.nombre} →
        </Link>
      )}
    </article>
  );
}
