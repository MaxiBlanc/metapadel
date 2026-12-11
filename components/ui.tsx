/**
 * Piezas visuales reutilizables (botones, campos, mensajes) con la paleta del logo.
 * Son solo clases de Tailwind: así todas las pantallas se ven iguales.
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const clasesInput =
  "w-full rounded-lg border border-mist-300 bg-white px-3 py-2 text-navy-900 outline-none transition placeholder:text-navy-700/40 focus:border-royal-500 focus:ring-2 focus:ring-royal-100 disabled:bg-mist-100 aria-[invalid=true]:border-red-400";

const variantesBoton = {
  primario: "bg-navy-800 text-white hover:bg-navy-900",
  secundario: "border border-mist-300 bg-white text-navy-800 hover:bg-mist-100",
  peligro: "bg-red-600 text-white hover:bg-red-700",
  acento: "bg-lime-500 text-navy-950 hover:bg-lime-400",
};
export type VarianteBoton = keyof typeof variantesBoton;

export function clasesBoton(variante: VarianteBoton = "primario", chico = false) {
  return `inline-flex items-center justify-center gap-2 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
    chico ? "px-3 py-1.5 text-sm" : "px-4 py-2.5"
  } ${variantesBoton[variante]}`;
}

export function Boton({
  variante,
  chico,
  className = "",
  ...props
}: ComponentProps<"button"> & { variante?: VarianteBoton; chico?: boolean }) {
  return <button className={`${clasesBoton(variante, chico)} ${className}`} {...props} />;
}

export function BotonLink({
  variante,
  chico,
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variante?: VarianteBoton; chico?: boolean }) {
  return <Link className={`${clasesBoton(variante, chico)} ${className}`} {...props} />;
}

export function Campo({
  etiqueta,
  htmlFor,
  error,
  ayuda,
  children,
}: {
  etiqueta: string;
  htmlFor: string;
  error?: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-navy-800">
        {etiqueta}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        ayuda && <p className="text-xs text-navy-700/60">{ayuda}</p>
      )}
    </div>
  );
}

export function Aviso({
  tipo = "error",
  children,
}: {
  tipo?: "error" | "exito" | "info" | "advertencia";
  children: ReactNode;
}) {
  const estilos = {
    error: "bg-red-50 text-red-700 border-red-200",
    exito: "bg-lime-500/10 text-navy-900 border-lime-500/50",
    info: "bg-royal-100/60 text-navy-800 border-royal-100",
    advertencia: "bg-amber-50 text-amber-800 border-amber-200",
  };
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`rounded-lg border px-3 py-2 text-sm ${estilos[tipo]}`}>
      {children}
    </div>
  );
}

export function Tarjeta({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`rounded-2xl border border-mist-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

export function Titulo({ children, subtitulo }: { children: ReactNode; subtitulo?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-2xl font-bold text-navy-900 sm:text-3xl">{children}</h1>
      {subtitulo && <p className="mt-1 text-navy-700/70">{subtitulo}</p>}
    </div>
  );
}
