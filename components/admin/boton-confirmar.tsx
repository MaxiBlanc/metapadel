"use client";

import { useActionState } from "react";
import { Boton, type VarianteBoton } from "@/components/ui";

type Accion = (prev: { error?: string } | undefined, formData: FormData) => Promise<{ error?: string } | undefined>;

/**
 * Botón que pide confirmación (ventana del navegador) antes de ejecutar una acción
 * del servidor. Si la acción devuelve un error, lo muestra debajo.
 */
export function BotonConfirmar({
  accion,
  confirmacion,
  children,
  variante = "peligro",
}: {
  accion: Accion;
  /** Texto de la ventana de confirmación. Si no se pasa, se ejecuta sin preguntar. */
  confirmacion?: string;
  children: React.ReactNode;
  variante?: VarianteBoton;
}) {
  const [estado, ejecutar, enviando] = useActionState(accion, undefined);

  return (
    <form
      action={ejecutar}
      onSubmit={(e) => {
        if (confirmacion && !window.confirm(confirmacion)) e.preventDefault();
      }}
    >
      <Boton type="submit" variante={variante} chico disabled={enviando}>
        {enviando ? "…" : children}
      </Boton>
      {estado?.error && <p className="mt-1 max-w-56 text-xs text-red-600">{estado.error}</p>}
    </form>
  );
}
