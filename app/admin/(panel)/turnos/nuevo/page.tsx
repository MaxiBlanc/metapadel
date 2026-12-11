import type { Metadata } from "next";
import { io } from "next/cache";
import { FormularioTurno } from "@/components/admin/formulario-turno";
import { Tarjeta, Titulo } from "@/components/ui";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarCanchas } from "@/lib/turnos/consultas";
import { esFechaValida, hoy } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Cargar turno — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/** CU4a - Cargar un turno a mano. Acepta ?cancha=&fecha=&hora= para venir precargado. */
export default async function NuevoTurnoPage({ searchParams }: PageProps<"/admin/turnos/nuevo">) {
  const sp = await searchParams;
  await io(); // usa la fecha/hora actual: se calcula en cada pedido
  const canchas = await listarCanchas();
  const hoyStr = hoy();

  const canchaId = canchas.some((c) => c.id === Number(sp.cancha)) ? Number(sp.cancha) : canchas[0].id;
  const fecha = typeof sp.fecha === "string" && esFechaValida(sp.fecha) && sp.fecha >= hoyStr ? sp.fecha : hoyStr;
  const hora = typeof sp.hora === "string" ? sp.hora : "";

  return (
    <div className="max-w-3xl">
      <Titulo subtitulo="Para reservas tomadas por teléfono o en persona.">Cargar turno</Titulo>
      <Tarjeta>
        <FormularioTurno
          hoy={hoyStr}
          canchas={canchas.map((c) => ({ id: c.id, nombre: NOMBRE_CANCHA[c.tipoCancha] }))}
          inicial={{ canchaId, fecha, hora }}
        />
      </Tarjeta>
    </div>
  );
}
