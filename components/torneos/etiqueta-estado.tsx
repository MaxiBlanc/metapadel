import type { EstadoTorneo } from "@/lib/db/schema";
import { NOMBRE_ESTADO_TORNEO } from "@/lib/torneos/config";

const COLORES: Record<EstadoTorneo, string> = {
  inscripcion_abierta: "bg-lime-500/20 text-navy-900",
  inscripcion_cerrada: "bg-amber-100 text-amber-800",
  fixture_generado: "bg-royal-100 text-royal-700",
  publicado: "bg-navy-800 text-white",
  finalizado: "bg-mist-200 text-navy-700",
};

export function EtiquetaEstado({ estado }: { estado: EstadoTorneo }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLORES[estado]}`}>
      {NOMBRE_ESTADO_TORNEO[estado]}
    </span>
  );
}
