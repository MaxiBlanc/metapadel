"use client";

import { type ReactNode, startTransition, useActionState } from "react";
import { Aviso, Boton, type VarianteBoton } from "@/components/ui";

type Estado = { error?: string; ok?: string } | undefined;
type Accion = (prev: Estado, formData: FormData) => Promise<Estado>;

/**
 * Formulario genérico para acciones simples del panel: muestra los campos que recibe
 * como children, un botón, y el mensaje de error u OK que devuelve la acción.
 * Si se pasa `confirmacion`, pide confirmar antes de enviar.
 */
export function FormularioAccion({
  accion,
  textoBoton,
  variante = "primario",
  chico = false,
  confirmacion,
  className = "",
  children,
}: {
  accion: Accion;
  textoBoton: string;
  variante?: VarianteBoton;
  chico?: boolean;
  confirmacion?: string;
  className?: string;
  children?: ReactNode;
}) {
  const [estado, ejecutar, enviando] = useActionState(accion, undefined);
  return (
    <form
      className={`space-y-3 ${className}`}
      // Se envía a mano (en vez de usar action={...}) para que React no vacíe los campos:
      // si la acción devuelve un error, el admin no pierde lo que escribió.
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmacion && !window.confirm(confirmacion)) return;
        const datos = new FormData(e.currentTarget);
        startTransition(() => ejecutar(datos));
      }}
    >
      {children}
      <Boton type="submit" variante={variante} chico={chico} disabled={enviando}>
        {enviando ? "Guardando…" : textoBoton}
      </Boton>
      {estado?.error && <Aviso>{estado.error}</Aviso>}
      {estado?.ok && !estado.error && <Aviso tipo="exito">{estado.ok}</Aviso>}
    </form>
  );
}
