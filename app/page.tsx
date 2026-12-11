import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { PiePublico } from "@/components/publico/encabezado";
import { listarCanchas } from "@/lib/turnos/consultas";
import { DURACION_TURNO_MINUTOS, NOMBRE_CANCHA } from "@/lib/turnos/config";
import { formatearPrecio } from "@/lib/turnos/horarios";

export default function HomePage() {
  return (
    <>
      <main className="flex flex-1 flex-col items-center bg-white px-4 py-10 text-center">
        <Image
          src="/logo.png"
          alt="Meta Padel — Herrera, Entre Ríos"
          width={280}
          height={280}
          priority
        />
        <h1 className="mt-2 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
          Reservá tu cancha en minutos
        </h1>
        <p className="mt-2 max-w-md text-navy-700/70">
          Elegí la cancha, el día y el horario que te quede cómodo. Abierto todos los días de 11 a
          23 hs.
        </p>

        <Suspense fallback={<div className="mt-8 h-40" />}>
          <TarjetasCanchas />
        </Suspense>
      </main>
      <PiePublico />
    </>
  );
}

async function TarjetasCanchas() {
  const canchas = await listarCanchas();
  return (
    <div className="mt-8 grid w-full max-w-2xl gap-4 sm:grid-cols-2">
      {canchas.map((cancha) => (
        <Link
          key={cancha.id}
          href={`/reservar?cancha=${cancha.tipoCancha}`}
          className="group rounded-2xl border border-mist-200 bg-mist-50 p-6 text-left transition hover:border-royal-500 hover:shadow-md"
        >
          <p className="font-display text-xl font-bold text-navy-900">
            {NOMBRE_CANCHA[cancha.tipoCancha]}
          </p>
          <p className="mt-1 text-sm text-navy-700/70">
            Turnos de {DURACION_TURNO_MINUTOS[cancha.tipoCancha]} minutos
          </p>
          <p className="mt-4 text-2xl font-semibold text-royal-600">
            {formatearPrecio(cancha.precioTurno)}
            <span className="text-sm font-normal text-navy-700/60"> / turno</span>
          </p>
          <p className="mt-4 text-sm font-medium text-navy-800 group-hover:text-royal-600">
            Ver horarios disponibles →
          </p>
        </Link>
      ))}
    </div>
  );
}
