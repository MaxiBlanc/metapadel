"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Aviso, Boton, Campo, Tarjeta, clasesBoton, clasesInput } from "@/components/ui";
import { reservarTurnoPublico } from "@/lib/turnos/acciones-publicas";

type Props = {
  canchaId: number;
  canchaNombre: string;
  fecha: string;
  fechaTexto: string;
  inicio: string;
  fin: string;
  precioTexto: string;
  /** false si el horario se ocupó mientras el cliente completaba los datos */
  libre: boolean;
  urlVolver: string;
};

export function FormularioReserva(props: Props) {
  const [estado, accion, enviando] = useActionState(reservarTurnoPublico, undefined);

  // Reserva confirmada
  if (estado?.ok) {
    const t = estado.turno;
    return (
      <Tarjeta className="border-lime-500 bg-lime-500/5">
        <p className="text-3xl" aria-hidden>
          ✅
        </p>
        <h2 className="mt-2 font-display text-xl font-bold text-navy-900">¡Turno reservado!</h2>
        <p className="mt-1 text-sm text-navy-700/80">Gracias, {t.cliente}. Te esperamos.</p>
        <dl className="mt-4 space-y-2 rounded-lg bg-white p-4 text-sm">
          <Dato nombre="Cancha" valor={t.cancha} />
          <Dato nombre="Día" valor={<span>{props.fechaTexto}</span>} />
          <Dato nombre="Horario" valor={`${t.inicio} a ${t.fin} hs`} />
          <Dato nombre="Valor" valor={props.precioTexto} />
          <Dato nombre="N° de reserva" valor={`#${t.id}`} />
        </dl>
        <Link href={props.urlVolver} className={`${clasesBoton("secundario")} mt-4 w-full`}>
          Reservar otro turno
        </Link>
      </Tarjeta>
    );
  }

  // El horario dejó de estar libre (lo reservó otra persona o se bloqueó)
  if (!props.libre) {
    return (
      <Tarjeta>
        <Aviso>{estado?.error ?? "Este horario ya no está disponible. Elegí otro."}</Aviso>
        <Link href={props.urlVolver} className={`${clasesBoton("secundario")} mt-4 w-full`}>
          Ver otros horarios
        </Link>
      </Tarjeta>
    );
  }

  const errores = estado?.errores ?? {};
  const valores = estado?.valores ?? {};

  return (
    <Tarjeta>
      <h2 className="font-display text-lg font-bold text-navy-900">Confirmá tu reserva</h2>
      <div className="mt-3 rounded-lg bg-mist-50 p-3 text-sm">
        <p className="font-semibold text-navy-900">
          {props.canchaNombre} · {props.inicio} a {props.fin} hs
        </p>
        <p className="text-navy-700/70">{props.fechaTexto}</p>
        <p className="mt-1 text-royal-600">{props.precioTexto}</p>
      </div>

      <form action={accion} className="mt-4 space-y-4" noValidate>
        <input type="hidden" name="canchaId" value={props.canchaId} />
        <input type="hidden" name="fecha" value={props.fecha} />
        <input type="hidden" name="hora" value={props.inicio} />

        <Campo etiqueta="Nombre y apellido" htmlFor="nombre" error={errores.nombre}>
          <input
            id="nombre"
            name="nombre"
            autoComplete="name"
            required
            defaultValue={valores.nombre}
            aria-invalid={!!errores.nombre}
            className={clasesInput}
          />
        </Campo>
        <Campo
          etiqueta="Teléfono"
          htmlFor="telefono"
          error={errores.telefono}
          ayuda="Con código de área, ej. 3442 123456"
        >
          <input
            id="telefono"
            name="telefono"
            type="tel"
            autoComplete="tel"
            required
            defaultValue={valores.telefono}
            aria-invalid={!!errores.telefono}
            className={clasesInput}
          />
        </Campo>
        <Campo etiqueta="Gmail" htmlFor="gmail" error={errores.gmail}>
          <input
            id="gmail"
            name="gmail"
            type="email"
            autoComplete="email"
            required
            placeholder="tunombre@gmail.com"
            defaultValue={valores.gmail}
            aria-invalid={!!errores.gmail}
            className={clasesInput}
          />
        </Campo>

        {estado?.error && <Aviso>{estado.error}</Aviso>}

        <Boton type="submit" variante="acento" disabled={enviando} className="w-full">
          {enviando ? "Reservando…" : "Confirmar reserva"}
        </Boton>
      </form>
    </Tarjeta>
  );
}

function Dato({ nombre, valor }: { nombre: string; valor: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-navy-700/60">{nombre}</dt>
      <dd className="text-right font-medium text-navy-900">{valor}</dd>
    </div>
  );
}
