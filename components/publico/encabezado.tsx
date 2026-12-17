import Image from "next/image";
import Link from "next/link";

export function EncabezadoPublico() {
  return (
    <header className="border-b-4 border-lime-500 bg-white">
      {/* En el celular el menú baja a una segunda fila, a todo el ancho. */}
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2">
        <Link href="/" className="flex items-center gap-3">
          <Image src="/logo.png" alt="" width={52} height={52} priority className="h-11 w-11 sm:h-13 sm:w-13" />
          <div className="leading-tight">
            <p className="font-display text-lg font-bold tracking-wide text-navy-900">META PADEL</p>
            <p className="text-xs tracking-[0.2em] text-royal-600">HERRERA · ENTRE RÍOS</p>
          </div>
        </Link>
        <nav className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
          <Link href="/avisos" className="text-sm font-medium text-navy-800 hover:text-royal-600">
            Avisos
          </Link>
          <Link href="/torneos" className="text-sm font-medium text-navy-800 hover:text-royal-600">
            Torneos
          </Link>
          <Link
            href="/reservar"
            className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-navy-900"
          >
            Reservar turno
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PiePublico() {
  return (
    <footer className="mt-auto border-t border-mist-200 bg-white">
      <div className="mx-auto max-w-5xl px-4 py-4 text-center text-sm text-navy-700/60">
        Meta Padel · Herrera, Entre Ríos · Abierto todos los días de 11 a 23 hs
      </div>
    </footer>
  );
}
