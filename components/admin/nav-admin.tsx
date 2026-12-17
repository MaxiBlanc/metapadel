"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const secciones = [
  { href: "/admin", nombre: "Inicio" },
  { href: "/admin/turnos", nombre: "Turnos" },
  { href: "/admin/bloqueos", nombre: "Bloqueos" },
  { href: "/admin/fijos", nombre: "Fijos" },
  { href: "/admin/torneos", nombre: "Torneos" },
  { href: "/admin/finanzas", nombre: "Finanzas" },
  { href: "/admin/avisos", nombre: "Avisos" },
  { href: "/admin/precios", nombre: "Precios" },
];

export function NavAdmin() {
  const pathname = usePathname();
  return (
    // En el celular las secciones bajan de renglón (botones); desde tablet, pestañas en una fila.
    <nav className="flex flex-wrap gap-1 pb-2 sm:flex-nowrap sm:overflow-x-auto sm:pb-0">
      {secciones.map((s) => {
        const activa = s.href === "/admin" ? pathname === "/admin" : pathname.startsWith(s.href);
        return (
          <Link
            key={s.href}
            href={s.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition sm:rounded-b-none sm:px-4 sm:py-2 ${
              activa ? "bg-mist-50 text-navy-900" : "text-mist-200 hover:text-white"
            }`}
          >
            {s.nombre}
          </Link>
        );
      })}
    </nav>
  );
}
