import Image from "next/image";
import Link from "next/link";
import { NavAdmin } from "@/components/admin/nav-admin";
import { logout } from "@/lib/auth/actions";
import { requireAdmin } from "@/lib/auth/dal";

// El panel siempre depende de la cookie de sesión, así que no se prerenderiza:
// se permite que la ruta "bloquee" hasta tener los datos del request (Cache Components).
export const instant = false;

/** Layout de todas las páginas del panel (todo menos /admin/login). */
export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b-4 border-lime-500 bg-navy-900 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-3">
          <Link href="/admin" className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt=""
              width={40}
              height={40}
              className="rounded-full bg-white"
            />
            <span className="font-display text-lg font-bold tracking-wide">META PADEL</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-mist-200 sm:inline">Hola, {admin.nombre}</span>
            <form action={logout}>
              <button
                type="submit"
                className="rounded-lg border border-white/30 px-3 py-1.5 transition hover:bg-white/10"
              >
                Cerrar sesión
              </button>
            </form>
          </div>
        </div>
        <div className="mx-auto mt-3 max-w-6xl px-4">
          <NavAdmin />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
