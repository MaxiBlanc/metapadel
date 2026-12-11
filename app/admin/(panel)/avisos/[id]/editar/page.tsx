import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioAviso } from "@/components/admin/formulario-aviso";
import { Aviso, Tarjeta, Titulo } from "@/components/ui";
import { editarAvisoAccion } from "@/lib/avisos/acciones";
import { obtenerAviso } from "@/lib/avisos/consultas";

export const metadata: Metadata = { title: "Editar aviso — Panel Meta Padel" };

// Página del panel: depende de la sesión, se arma en cada pedido.
export const instant = false;

/** CU7 - Editar un aviso. */
export default async function EditarAvisoPage({ params }: PageProps<"/admin/avisos/[id]/editar">) {
  const { id } = await params;
  const aviso = await obtenerAviso(Number(id));
  if (!aviso) notFound();

  return (
    <div className="max-w-2xl space-y-4">
      <Titulo>Editar aviso</Titulo>
      {aviso.torneoId && (
        <Aviso tipo="info">
          Este aviso se creó al publicar un{" "}
          <Link href={`/admin/torneos/${aviso.torneoId}`} className="font-medium underline">
            torneo
          </Link>
          . Podés cambiar el texto; sigue vinculado al torneo.
        </Aviso>
      )}
      <Tarjeta>
        <FormularioAviso
          accion={editarAvisoAccion.bind(null, aviso.id)}
          inicial={{ titulo: aviso.titulo, descripcion: aviso.descripcion }}
          textoBoton="Guardar cambios"
          conCancelar
        />
      </Tarjeta>
    </div>
  );
}
