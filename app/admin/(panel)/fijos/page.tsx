import type { Metadata } from "next";
import { io } from "next/cache";
import { BotonConfirmar } from "@/components/admin/boton-confirmar";
import { FormularioFijo } from "@/components/admin/formulario-fijo";
import { Aviso, Tarjeta, Titulo } from "@/components/ui";
import { horasParaBloqueo } from "@/lib/bloqueos/horas";
import { eliminarFijoAccion } from "@/lib/fijos/acciones";
import { type FijoVista, listarFijos, NOMBRE_DIA } from "@/lib/fijos/consultas";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarCanchas } from "@/lib/turnos/consultas";
import { fechaCorta, franjasDelDia, hoy } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Fijos — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** Turnos y bloqueos fijos: se repiten todas las semanas hasta que se eliminan. */
export default async function FijosPage({ searchParams }: PageProps<"/admin/fijos">) {
  const sp = await searchParams;
  await io(); // usa la fecha actual: se calcula en cada pedido
  const [canchas, lista] = await Promise.all([listarCanchas(), listarFijos()]);

  return (
    <div>
      <Titulo subtitulo="Turnos y bloqueos que se repiten todas las semanas, el mismo día y horario.">
        Turnos y bloqueos fijos
      </Titulo>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1fr]">
        <Tarjeta>
          <h2 className="mb-4 font-display text-lg font-bold text-navy-900">Nuevo fijo</h2>
          <FormularioFijo
            hoy={hoy()}
            horas={horasParaBloqueo()}
            canchas={canchas.map((c) => ({
              id: c.id,
              nombre: NOMBRE_CANCHA[c.tipoCancha],
              franjas: franjasDelDia(c.tipoCancha),
            }))}
          />
        </Tarjeta>

        <div className="space-y-4">
          <AvisoCreado aviso={sp.aviso} creadas={sp.creadas} salteadas={sp.salteadas} />
          <h2 className="font-display text-lg font-bold text-navy-900">Vigentes</h2>
          {lista.length === 0 && <p className="text-navy-700/60">Todavía no hay turnos ni bloqueos fijos.</p>}
          {lista.map((f) => (
            <TarjetaFijo key={f.id} fijo={f} />
          ))}
          <p className="text-xs text-navy-700/60">
            Las semanas se cargan solas con dos meses de anticipación. Cada semana es un turno o bloqueo común: si una
            semana no se juega, se cancela esa sola desde Turnos o Bloqueos.
          </p>
        </div>
      </div>
    </div>
  );
}

function AvisoCreado({ aviso, creadas, salteadas }: { aviso?: string | string[]; creadas?: string | string[]; salteadas?: string | string[] }) {
  if (aviso !== "creado") return null;
  const n = Number(creadas) || 0;
  const texto = `Fijo guardado: se cargaron ${n === 1 ? "1 semana" : `${n} semanas`} de los próximos dos meses.`;
  if (typeof salteadas !== "string") return <Aviso tipo="exito">{texto}</Aviso>;
  const fechas = salteadas.split(",").map(fechaCorta).join(", ");
  return (
    <Aviso tipo="advertencia">
      {texto} Estas fechas se saltearon porque el horario ya estaba ocupado: {fechas}.
    </Aviso>
  );
}

function TarjetaFijo({ fijo: f }: { fijo: FijoVista }) {
  const titulo = f.tipo === "turno" ? f.cliente?.nombre ?? "Cliente" : f.motivo;
  return (
    <Tarjeta>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-royal-600">
            {f.tipo === "turno" ? "Turno fijo" : "Bloqueo fijo"} · {NOMBRE_CANCHA[f.tipoCancha]}
          </p>
          <p className="font-display text-lg font-bold text-navy-900">
            {NOMBRE_DIA[f.diaSemana]} de {f.inicio} a {f.fin}
          </p>
          <p className="break-words text-sm text-navy-800">
            {titulo}
            {f.cliente && <span className="text-navy-700/60"> · Tel. {f.cliente.telefono}</span>}
          </p>
        </div>
        <BotonConfirmar
          accion={eliminarFijoAccion.bind(null, f.id)}
          confirmacion={`¿Eliminar este ${f.tipo === "turno" ? "turno" : "bloqueo"} fijo (${NOMBRE_DIA[f.diaSemana].toLowerCase()} de ${f.inicio} a ${f.fin})?\n\nSe borran las semanas que todavía no pasaron${f.tipo === "turno" ? " (sin cargo)" : ""} y ese horario vuelve a quedar libre. Las semanas ya jugadas quedan registradas.`}
        >
          Eliminar
        </BotonConfirmar>
      </div>
      <p className="mt-3 text-sm text-navy-700/80">
        {f.proximas.length === 0 ? (
          "Sin semanas cargadas todavía."
        ) : (
          <>
            Próximas: <span className="text-navy-900">{f.proximas.map(fechaCorta).join(" · ")}</span>
          </>
        )}
      </p>
      {f.sinCargar.length > 0 && (
        <p className="mt-1 text-sm text-amber-700">
          Sin {f.tipo === "turno" ? "turno" : "bloqueo"} (horario ocupado o cancelado esa semana):{" "}
          {f.sinCargar.map(fechaCorta).join(", ")}
        </p>
      )}
    </Tarjeta>
  );
}
