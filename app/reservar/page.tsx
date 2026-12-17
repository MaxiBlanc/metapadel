import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { EncabezadoPublico, PiePublico } from "@/components/publico/encabezado";
import { FormularioReserva } from "@/components/publico/formulario-reserva";
import { Aviso, Tarjeta, Titulo } from "@/components/ui";
import { TIPOS_CANCHA, type TipoCancha } from "@/lib/db/schema";
import {
  DURACION_TURNO_MINUTOS,
  MAX_DIAS_ANTICIPACION_PUBLICA,
  NOMBRE_CANCHA,
} from "@/lib/turnos/config";
import { buscarCanchaPorTipo, obtenerDisponibilidad } from "@/lib/turnos/consultas";
import {
  diaDeLaSemana,
  esFechaValida,
  fechaLarga,
  formatearPrecio,
  hoy,
  sumarDias,
} from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Reservar turno — Meta Padel" };

/** CU2 (consultar disponibilidad) + CU1 (reservar turno). Página pública. */
export default function ReservarPage({ searchParams }: PageProps<"/reservar">) {
  return (
    <>
      <EncabezadoPublico />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Titulo subtitulo="Elegí la cancha y el día para ver los horarios disponibles.">
          Reservá tu turno
        </Titulo>
        <Suspense fallback={<p className="text-navy-700/60">Cargando horarios…</p>}>
          <Disponibilidad searchParams={searchParams} />
        </Suspense>
      </main>
      <PiePublico />
    </>
  );
}

type Busqueda = { cancha: TipoCancha; fecha: string; hora?: string };

function urlReservar({ cancha, fecha, hora }: Busqueda) {
  const params = new URLSearchParams({ cancha, fecha });
  if (hora) params.set("hora", hora);
  return `/reservar?${params}${hora ? "#reserva" : ""}`;
}

async function Disponibilidad({ searchParams }: Pick<PageProps<"/reservar">, "searchParams">) {
  const sp = await searchParams;
  await io(); // usa la fecha/hora actual: se calcula en cada pedido
  const hoyStr = hoy();
  const fechaMaxima = sumarDias(hoyStr, MAX_DIAS_ANTICIPACION_PUBLICA);

  // Parámetros de la URL, con valores por defecto si faltan o no son válidos.
  const tipo: TipoCancha = TIPOS_CANCHA.includes(sp.cancha as TipoCancha)
    ? (sp.cancha as TipoCancha)
    : "padel";
  const fechaPedida = typeof sp.fecha === "string" && esFechaValida(sp.fecha) ? sp.fecha : hoyStr;
  const fecha = fechaPedida < hoyStr ? hoyStr : fechaPedida;
  const horaElegida = typeof sp.hora === "string" ? sp.hora : undefined;
  const fueraDeRango = fecha > fechaMaxima;

  const cancha = await buscarCanchaPorTipo(tipo);
  if (!cancha) return <Aviso>No se encontró la cancha.</Aviso>;

  const franjas = fueraDeRango ? [] : await obtenerDisponibilidad(cancha, fecha);
  const franjaElegida = franjas.find((f) => f.inicio === horaElegida);
  const proximosDias = Array.from({ length: 7 }, (_, i) => sumarDias(hoyStr, i));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-5">
        {/* Selector de cancha */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-mist-100 p-1">
          {TIPOS_CANCHA.map((t) => (
            <Link
              key={t}
              href={urlReservar({ cancha: t, fecha })}
              scroll={false}
              className={`rounded-lg px-4 py-2.5 text-center font-medium transition ${
                t === tipo ? "bg-navy-800 text-white shadow" : "text-navy-800 hover:bg-white"
              }`}
            >
              {NOMBRE_CANCHA[t]}
            </Link>
          ))}
        </div>

        {/* Selector de fecha */}
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {proximosDias.map((dia, i) => (
              <Link
                key={dia}
                href={urlReservar({ cancha: tipo, fecha: dia })}
                scroll={false}
                className={`min-w-[4.5rem] rounded-lg border px-3 py-2 text-center text-sm transition ${
                  dia === fecha
                    ? "border-navy-800 bg-navy-800 text-white"
                    : "border-mist-200 bg-white text-navy-800 hover:border-royal-500"
                }`}
              >
                <span className="block text-xs opacity-80">
                  {i === 0 ? "Hoy" : i === 1 ? "Mañana" : diaDeLaSemana(dia)}
                </span>
                <span className="font-semibold">{dia.slice(8)}/{dia.slice(5, 7)}</span>
              </Link>
            ))}
          </div>
          <form action="/reservar" className="flex items-center gap-2 text-sm">
            <input type="hidden" name="cancha" value={tipo} />
            <label htmlFor="fecha" className="text-navy-700/70">
              Otra fecha:
            </label>
            <input
              id="fecha"
              name="fecha"
              type="date"
              min={hoyStr}
              max={fechaMaxima}
              defaultValue={fecha}
              className="rounded-lg border border-mist-300 bg-white px-2 py-1.5 text-navy-900"
            />
            <button type="submit" className="rounded-lg border border-mist-300 bg-white px-3 py-1.5 font-medium text-navy-800 hover:bg-mist-100">
              Ver
            </button>
          </form>
        </div>

        {/* Horarios */}
        <Tarjeta>
          <h2 className="mb-1 font-display text-lg font-bold text-navy-900">
            {fechaLarga(fecha)}
          </h2>
          <p className="mb-4 text-sm text-navy-700/70">
            {NOMBRE_CANCHA[tipo]} · turnos de {DURACION_TURNO_MINUTOS[tipo]} minutos ·{" "}
            {formatearPrecio(cancha.precioTurno)}
          </p>

          {fueraDeRango ? (
            <Aviso tipo="info">
              Podés reservar con hasta {MAX_DIAS_ANTICIPACION_PUBLICA} días de anticipación. Elegí
              una fecha anterior.
            </Aviso>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {franjas.map((f) => {
                  const rango = `${f.inicio} – ${f.fin}`;
                  if (f.estado !== "libre") {
                    return (
                      <div
                        key={f.inicio}
                        className="rounded-lg border border-mist-200 bg-mist-100 px-3 py-2.5 text-center text-navy-700/40"
                      >
                        <span className="block font-semibold line-through">{rango}</span>
                        <span className="text-xs">
                          {f.estado === "ocupado" ? "Ocupado" : "No disponible"}
                        </span>
                      </div>
                    );
                  }
                  const elegido = f.inicio === horaElegida;
                  return (
                    <Link
                      key={f.inicio}
                      href={urlReservar({ cancha: tipo, fecha, hora: f.inicio })}
                      className={`rounded-lg border px-3 py-2.5 text-center transition ${
                        elegido
                          ? "border-lime-500 bg-lime-500 text-navy-950 shadow"
                          : "border-royal-100 bg-royal-100/40 text-navy-900 hover:border-royal-500"
                      }`}
                    >
                      <span className="block font-semibold">{rango}</span>
                      <span className="text-xs">{elegido ? "Elegido" : "Disponible"}</span>
                    </Link>
                  );
                })}
              </div>
              {franjas.every((f) => f.estado !== "libre") && (
                <p className="mt-4 text-sm text-navy-700/70">
                  No quedan horarios disponibles este día. Probá con otra fecha o la otra cancha.
                </p>
              )}
            </>
          )}
        </Tarjeta>
      </div>

      {/* Panel lateral: datos para reservar */}
      <aside id="reserva" className="scroll-mt-4">
        {franjaElegida ? (
          <FormularioReserva
            key={`${tipo}-${fecha}-${franjaElegida.inicio}`}
            canchaId={cancha.id}
            canchaNombre={NOMBRE_CANCHA[tipo]}
            fecha={fecha}
            fechaTexto={fechaLarga(fecha)}
            inicio={franjaElegida.inicio}
            fin={franjaElegida.fin}
            precioTexto={formatearPrecio(cancha.precioTurno)}
            libre={franjaElegida.estado === "libre"}
            urlVolver={urlReservar({ cancha: tipo, fecha })}
          />
        ) : (
          <Tarjeta className="bg-mist-50">
            <p className="font-display text-lg font-bold text-navy-900">¿Cómo reservar?</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-navy-700/80">
              <li>Elegí la cancha y el día.</li>
              <li>Tocá un horario disponible.</li>
              <li>Completá tus datos y confirmá.</li>
            </ol>
          </Tarjeta>
        )}
      </aside>
    </div>
  );
}
