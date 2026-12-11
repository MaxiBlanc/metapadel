import type { Metadata } from "next";
import { BotonConfirmar } from "@/components/admin/boton-confirmar";
import { FormularioAviso } from "@/components/admin/formulario-aviso";
import { TarjetaAviso } from "@/components/avisos/tarjeta-aviso";
import { Aviso, BotonLink, Tarjeta, Titulo } from "@/components/ui";
import { crearAvisoAccion, eliminarAvisoAccion } from "@/lib/avisos/acciones";
import { listarAvisosAdmin } from "@/lib/avisos/consultas";

export const metadata: Metadata = { title: "Avisos — Panel Meta Padel" };

// Página del panel: depende de la sesión, se arma en cada pedido.
export const instant = false;

/** CU7 - Publicar, editar y eliminar avisos. Incluye los creados al publicar torneos. */
export default async function AvisosPage({ searchParams }: PageProps<"/admin/avisos">) {
  const { aviso: mensaje } = await searchParams;
  const avisos = await listarAvisosAdmin();

  return (
    <div>
      <Titulo subtitulo="Novedades que se muestran en la página pública, de la más nueva a la más vieja.">
        Avisos
      </Titulo>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-3">
          {mensaje === "editado" && <Aviso tipo="exito">Aviso actualizado.</Aviso>}
          {avisos.length === 0 && <p className="text-navy-700/60">Todavía no hay avisos publicados.</p>}
          {avisos.map((a) => (
            <TarjetaAviso
              key={a.id}
              aviso={a}
              enlaceTorneo={a.torneo ? `/admin/torneos/${a.torneo.id}` : undefined}
              acciones={
                <div className="flex gap-2">
                  <BotonLink href={`/admin/avisos/${a.id}/editar`} variante="secundario" chico>
                    Editar
                  </BotonLink>
                  <BotonConfirmar
                    accion={eliminarAvisoAccion.bind(null, a.id)}
                    confirmacion={`¿Eliminar el aviso "${a.titulo}"? Deja de verse en la página y no se puede deshacer.`}
                  >
                    Eliminar
                  </BotonConfirmar>
                </div>
              }
            />
          ))}
        </div>

        <Tarjeta>
          <h2 className="mb-4 font-display text-lg font-bold text-navy-900">Nuevo aviso</h2>
          <FormularioAviso accion={crearAvisoAccion} textoBoton="Publicar aviso" />
        </Tarjeta>
      </div>
    </div>
  );
}
