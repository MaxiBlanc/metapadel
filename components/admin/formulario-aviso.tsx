"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Aviso, Boton, Campo, clasesBoton, clasesInput } from "@/components/ui";
import type { EstadoFormularioAviso } from "@/lib/avisos/acciones";
import { LARGO_MAXIMO_DESCRIPCION, LARGO_MAXIMO_TITULO } from "@/lib/avisos/validacion";

type Accion = (prev: EstadoFormularioAviso, formData: FormData) => Promise<EstadoFormularioAviso>;

/** Publicar o editar un aviso (título + texto libre). */
export function FormularioAviso({
  accion,
  inicial,
  textoBoton,
  conCancelar = false,
}: {
  accion: Accion;
  inicial?: { titulo: string; descripcion: string };
  textoBoton: string;
  conCancelar?: boolean;
}) {
  const [estado, ejecutar, enviando] = useActionState(accion, undefined);
  const errores = estado?.errores ?? {};
  const v = estado?.valores;

  return (
    <form action={ejecutar} className="space-y-4" noValidate>
      <Campo etiqueta="Título" htmlFor="titulo" error={errores.titulo}>
        <input
          id="titulo"
          name="titulo"
          maxLength={LARGO_MAXIMO_TITULO}
          defaultValue={v?.titulo ?? inicial?.titulo}
          placeholder="Ej. Horario especial por feriado"
          aria-invalid={!!errores.titulo}
          className={clasesInput}
        />
      </Campo>
      <Campo etiqueta="Texto del aviso" htmlFor="descripcion" error={errores.descripcion}>
        <textarea
          id="descripcion"
          name="descripcion"
          rows={5}
          maxLength={LARGO_MAXIMO_DESCRIPCION}
          defaultValue={v?.descripcion ?? inicial?.descripcion}
          aria-invalid={!!errores.descripcion}
          className={clasesInput}
        />
      </Campo>
      {estado?.error && <Aviso>{estado.error}</Aviso>}
      {estado?.ok && <Aviso tipo="exito">{estado.ok}</Aviso>}
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : textoBoton}
        </Boton>
        {conCancelar && (
          <Link href="/admin/avisos" className={clasesBoton("secundario")}>
            Cancelar
          </Link>
        )}
      </div>
    </form>
  );
}
