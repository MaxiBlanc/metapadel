import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { BotonConfirmar } from "@/components/admin/boton-confirmar";
import { Aviso, BotonLink, Tarjeta, Titulo, clasesInput } from "@/components/ui";
import { cancelarTurnoAccion } from "@/lib/turnos/acciones-admin";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import {
  type BloqueoAgenda,
  type Cancha,
  listarCanchas,
  obtenerAgenda,
  type TurnoAgenda,
} from "@/lib/turnos/consultas";
import {
  diferenciaDias,
  esFechaValida,
  fechaLarga,
  franjasDelDia,
  hoy,
  seSuperponen,
  sumarDias,
  yaPaso,
} from "@/lib/turnos/horarios";
import { esCancelacionTardia } from "@/lib/turnos/servicio";

export const metadata: Metadata = { title: "Turnos — Panel Meta Padel" };

const MAX_DIAS_RANGO = 14;

const AVISOS: Record<string, string> = {
  "turno-creado": "El turno se cargó correctamente.",
  "turno-modificado": "El turno se modificó correctamente.",
};

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** CU3 (visualizar panel de turnos) + CU4 (administrar turnos). */
export default async function TurnosPage({ searchParams }: PageProps<"/admin/turnos">) {
  const sp = await searchParams;
  await io(); // usa la fecha/hora actual: se calcula en cada pedido
  const hoyStr = hoy();

  // Rango de fechas pedido (por defecto, hoy). Se limita a MAX_DIAS_RANGO días.
  let desde = typeof sp.desde === "string" && esFechaValida(sp.desde) ? sp.desde : hoyStr;
  let hasta = typeof sp.hasta === "string" && esFechaValida(sp.hasta) ? sp.hasta : desde;
  if (hasta < desde) [desde, hasta] = [hasta, desde];
  const recortado = diferenciaDias(desde, hasta) >= MAX_DIAS_RANGO;
  if (recortado) hasta = sumarDias(desde, MAX_DIAS_RANGO - 1);

  const [canchas, agenda] = await Promise.all([listarCanchas(), obtenerAgenda(desde, hasta)]);
  const dias = Array.from({ length: diferenciaDias(desde, hasta) + 1 }, (_, i) =>
    sumarDias(desde, i),
  );
  const aviso = typeof sp.aviso === "string" ? AVISOS[sp.aviso] : undefined;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Titulo subtitulo="Turnos reservados por cancha y horario.">Turnos</Titulo>
        <BotonLink href={`/admin/turnos/nuevo?fecha=${desde < hoyStr ? hoyStr : desde}`} variante="acento">
          + Cargar turno
        </BotonLink>
      </div>

      {/* Filtro de fechas */}
      <Tarjeta className="mb-6">
        <form className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-navy-800">Desde</span>
            <input type="date" name="desde" defaultValue={desde} className={clasesInput} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-navy-800">Hasta</span>
            <input type="date" name="hasta" defaultValue={hasta} className={clasesInput} />
          </label>
          <button type="submit" className="rounded-lg bg-navy-800 px-4 py-2 font-medium text-white hover:bg-navy-900">
            Ver
          </button>
          <div className="flex flex-wrap gap-2 text-sm">
            <AtajoFecha desde={hoyStr} hasta={hoyStr} texto="Hoy" />
            <AtajoFecha desde={sumarDias(hoyStr, 1)} hasta={sumarDias(hoyStr, 1)} texto="Mañana" />
            <AtajoFecha desde={hoyStr} hasta={sumarDias(hoyStr, 6)} texto="Próximos 7 días" />
          </div>
        </form>
      </Tarjeta>

      <div className="space-y-4">
        {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
        {recortado && (
          <Aviso tipo="info">Se muestran como máximo {MAX_DIAS_RANGO} días a la vez.</Aviso>
        )}
      </div>

      <div className="mt-4 space-y-10">
        {dias.map((dia) => (
          <section key={dia}>
            <h2 className="mb-3 font-display text-xl font-bold text-navy-900">
              {fechaLarga(dia)}
              {dia === hoyStr && (
                <span className="ml-2 rounded-full bg-lime-500 px-2 py-0.5 align-middle font-sans text-xs font-semibold normal-case text-navy-950">
                  Hoy
                </span>
              )}
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {canchas.map((cancha) => (
                <ColumnaCancha
                  key={cancha.id}
                  cancha={cancha}
                  fecha={dia}
                  turnos={agenda.turnos.filter((t) => t.canchaId === cancha.id && t.fecha === dia)}
                  bloqueos={agenda.bloqueos.filter((b) => b.canchaId === cancha.id && b.fecha === dia)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function AtajoFecha({ desde, hasta, texto }: { desde: string; hasta: string; texto: string }) {
  return (
    <Link
      href={`/admin/turnos?desde=${desde}&hasta=${hasta}`}
      className="rounded-full border border-mist-300 bg-white px-3 py-1.5 text-navy-800 hover:border-royal-500"
    >
      {texto}
    </Link>
  );
}

function ColumnaCancha({
  cancha,
  fecha,
  turnos,
  bloqueos,
}: {
  cancha: Cancha;
  fecha: string;
  turnos: TurnoAgenda[];
  bloqueos: BloqueoAgenda[];
}) {
  const vigentes = turnos.filter((t) => t.vigente);
  const cancelados = turnos.filter((t) => !t.vigente);
  const ahora = new Date();

  return (
    <Tarjeta className="p-0 sm:p-0">
      <div className="flex items-center justify-between border-b border-mist-200 px-4 py-3">
        <h3 className="font-display font-bold text-navy-900">{NOMBRE_CANCHA[cancha.tipoCancha]}</h3>
        <span className="text-sm text-navy-700/60">
          {vigentes.length} {vigentes.length === 1 ? "turno" : "turnos"}
        </span>
      </div>

      <ul className="divide-y divide-mist-100">
        {franjasDelDia(cancha.tipoCancha).map((franja) => {
          const turno = vigentes.find((t) => seSuperponen(franja.inicio, franja.fin, t.inicio, t.fin));
          const bloqueo = bloqueos.find((b) => seSuperponen(franja.inicio, franja.fin, b.inicio, b.fin));
          const pasada = yaPaso(fecha, franja.inicio, ahora);

          return (
            <li key={franja.inicio} className="flex items-start gap-3 px-4 py-2.5 text-sm">
              <span className={`w-24 shrink-0 font-mono ${pasada ? "text-navy-700/40" : "text-navy-800"}`}>
                {franja.inicio}–{franja.fin}
              </span>

              {turno ? (
                <FilaTurno turno={turno} pasado={pasada} ahora={ahora} />
              ) : bloqueo ? (
                <div className="flex-1">
                  <span className="rounded bg-royal-100 px-1.5 py-0.5 text-xs font-medium text-royal-700">
                    Bloqueado
                  </span>{" "}
                  <span className="text-navy-800">{bloqueo.motivo}</span>
                  <span className="text-navy-700/50"> ({bloqueo.inicio}–{bloqueo.fin})</span>
                </div>
              ) : pasada ? (
                <span className="flex-1 text-navy-700/40">—</span>
              ) : (
                <Link
                  href={`/admin/turnos/nuevo?cancha=${cancha.id}&fecha=${fecha}&hora=${franja.inicio}`}
                  className="flex-1 text-royal-600 hover:underline"
                >
                  Libre · cargar turno
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      {cancelados.length > 0 && (
        <div className="border-t border-mist-200 bg-mist-50 px-4 py-3 text-sm">
          <p className="mb-1 font-medium text-navy-700/70">Cancelados</p>
          <ul className="space-y-1">
            {cancelados.map((t) => (
              <li key={t.id} className="text-navy-700/70">
                <span className="font-mono">{t.inicio}</span> · {t.cliente?.nombre ?? "Sin cliente"}
                {t.fechaCancelacion && (
                  <span>
                    {" "}
                    · cancelado el{" "}
                    {t.fechaCancelacion.toLocaleString("es-AR", {
                      timeZone: "America/Argentina/Buenos_Aires",
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                )}
                {t.cobroPendiente50 && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">
                    Cobro pendiente 50%
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Tarjeta>
  );
}

function FilaTurno({ turno, pasado, ahora }: { turno: TurnoAgenda; pasado: boolean; ahora: Date }) {
  const tardia = esCancelacionTardia(turno.fecha, turno.inicio, ahora);
  const nombre = turno.cliente?.nombre ?? "Sin cliente";
  const confirmacion =
    `¿Cancelar el turno de ${nombre} (${turno.inicio} hs)?\n\nEl horario quedará libre.` +
    (tardia
      ? "\n\nAtención: faltan menos de 24 hs. El turno quedará marcado con cobro pendiente del 50%."
      : "");

  return (
    <div className="flex flex-1 flex-wrap items-start justify-between gap-2">
      <div className={pasado ? "opacity-60" : ""}>
        <p className="font-semibold text-navy-900">{nombre}</p>
        {turno.cliente && (
          <p className="text-xs text-navy-700/60">
            {turno.cliente.telefono} · {turno.cliente.gmail}
          </p>
        )}
      </div>
      {!pasado && (
        <div className="flex gap-2">
          <BotonLink href={`/admin/turnos/${turno.id}/editar`} variante="secundario" chico>
            Editar
          </BotonLink>
          <BotonConfirmar accion={cancelarTurnoAccion.bind(null, turno.id)} confirmacion={confirmacion}>
            Cancelar
          </BotonConfirmar>
        </div>
      )}
    </div>
  );
}
