"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const secciones = [
  { href: "/admin", nombre: "Inicio" },
  { href: "/admin/turnos", nombre: "Turnos" },
  { href: "/admin/bloqueos", nombre: "Bloqueos" },
  { href: "/admin/torneos", nombre: "Torneos" },
  { href: "/admin/finanzas", nombre: "Finanzas" },
  { href: "/admin/avisos", nombre: "Avisos" },
];

export function NavAdmin() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto">
      {secciones.map((s) => {
        const activa = s.href === "/admin" ? pathname === "/admin" : pathname.startsWith(s.href);
        return (
          <Link
            key={s.href}
            href={s.href}
            className={`whitespace-nowrap rounded-t-lg px-4 py-2 text-sm font-medium transition ${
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
