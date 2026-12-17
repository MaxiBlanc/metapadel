"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Aviso, Boton, Campo, clasesBoton, clasesInput } from "@/components/ui";
import type { EstadoFormularioEquipo } from "@/lib/torneos/acciones";
import { MAX_JUGADORES_POR_EQUIPO, MIN_JUGADORES_POR_EQUIPO } from "@/lib/torneos/config";

type Accion = (prev: EstadoFormularioEquipo, formData: FormData) => Promise<EstadoFormularioEquipo>;

let siguienteId = 0;
const filaVacia = () => ({ id: siguienteId++, dni: "", nombre: "" });

/**
 * Inscripción de un equipo con sus jugadores (mínimo 2). La usan el panel (inscribe el
 * admin) y la página pública (`esSolicitud`: queda pendiente de aprobación).
 */
export function FormularioEquipo({
  accion,
  urlVolver,
  esSolicitud = false,
  individual = false,
}: {
  accion: Accion;
  urlVolver: string;
  esSolicitud?: boolean;
  /** Americano: se anota un jugador solo (nombre, DNI, teléfono y categoría). */
  individual?: boolean;
}) {
  const [estado, ejecutar, enviando] = useActionState(accion, undefined);
  const [filas, setFilas] = useState(() =>
    Array.from({ length: MIN_JUGADORES_POR_EQUIPO }, filaVacia),
  );
  const errores = estado?.errores ?? {};
  const v = estado?.valores;

  const actualizar = (id: number, campo: "dni" | "nombre", valor: string) =>
    setFilas((actual) => actual.map((f) => (f.id === id ? { ...f, [campo]: valor } : f)));

  if (estado?.ok) {
    return (
      <div className="space-y-4">
        <Aviso tipo="exito">
          <strong>¡Solicitud enviada!</strong> El complejo la va a revisar. Cuando la apruebe, vas a aparecer en la
          lista de {individual ? "jugadores" : "equipos"} confirmados del torneo.
        </Aviso>
        <Link href={urlVolver} className={clasesBoton("secundario")}>
          Volver al torneo
        </Link>
      </div>
    );
  }

  const textoBoton = enviando
    ? "Enviando…"
    : esSolicitud
      ? "Enviar solicitud"
      : individual
        ? "Inscribir jugador"
        : "Inscribir equipo";

  if (individual) {
    return (
      <form action={ejecutar} className="space-y-6" noValidate>
        <input type="hidden" name="modalidad" value="individual" />
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-display text-lg font-bold text-navy-900">Jugador</legend>
          <Campo etiqueta="Nombre y apellido" htmlFor="nombre" error={errores.nombre}>
            <input id="nombre" name="nombre" defaultValue={v?.nombre} aria-invalid={!!errores.nombre} className={clasesInput} />
          </Campo>
          <Campo etiqueta="DNI" htmlFor="jugadorDni" error={errores.jugadores} ayuda="8 números, sin puntos.">
            <input
              id="jugadorDni"
              name="jugadorDni"
              inputMode="numeric"
              maxLength={8}
              defaultValue={v?.jugadores[0]?.dni}
              aria-invalid={!!errores.jugadores}
              className={clasesInput}
            />
          </Campo>
          <Campo etiqueta="Teléfono de contacto" htmlFor="telefono" error={errores.telefono}>
            <input id="telefono" name="telefono" type="tel" defaultValue={v?.telefono} aria-invalid={!!errores.telefono} className={clasesInput} />
          </Campo>
          <Campo etiqueta="Categoría" htmlFor="categoria" error={errores.categoria}>
            <input
              id="categoria"
              name="categoria"
              list="categorias"
              defaultValue={v?.categoria}
              placeholder="Ej. 6ta, Libre, Mixto"
              aria-invalid={!!errores.categoria}
              className={clasesInput}
            />
            <ListaCategorias />
          </Campo>
        </fieldset>
        {estado?.error && <Aviso>{estado.error}</Aviso>}
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" disabled={enviando}>
            {textoBoton}
          </Boton>
          <Link href={urlVolver} className={clasesBoton("secundario")}>
            Volver
          </Link>
        </div>
      </form>
    );
  }

  return (
    <form action={ejecutar} className="space-y-6" noValidate>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-display text-lg font-bold text-navy-900">Equipo</legend>
        <Campo etiqueta="Nombre del equipo" htmlFor="nombre" error={errores.nombre}>
          <input id="nombre" name="nombre" defaultValue={v?.nombre} aria-invalid={!!errores.nombre} className={clasesInput} />
        </Campo>
        <Campo etiqueta="Teléfono de contacto" htmlFor="telefono" error={errores.telefono}>
          <input
            id="telefono"
            name="telefono"
            type="tel"
            defaultValue={v?.telefono}
            aria-invalid={!!errores.telefono}
            className={clasesInput}
          />
        </Campo>
        <Campo etiqueta="Categoría" htmlFor="categoria" error={errores.categoria}>
          <input
            id="categoria"
            name="categoria"
            list="categorias"
            defaultValue={v?.categoria}
            placeholder="Ej. 6ta, Libre, Mixto"
            aria-invalid={!!errores.categoria}
            className={clasesInput}
          />
          <ListaCategorias />
        </Campo>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-3 font-display text-lg font-bold text-navy-900">Jugadores</legend>
        {filas.map((f, i) => (
          <div key={f.id} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-2 sm:grid-cols-[2rem_9rem_1fr_auto]">
            <span className="text-sm text-navy-700/50">{i + 1}.</span>
            <input
              name="jugadorDni"
              inputMode="numeric"
              maxLength={8}
              placeholder="DNI (8 números)"
              aria-label={`DNI del jugador ${i + 1}`}
              value={f.dni}
              onChange={(e) => actualizar(f.id, "dni", e.target.value.replace(/\D/g, ""))}
              className={clasesInput}
            />
            <input
              name="jugadorNombre"
              placeholder="Nombre y apellido"
              aria-label={`Nombre del jugador ${i + 1}`}
              value={f.nombre}
              onChange={(e) => actualizar(f.id, "nombre", e.target.value)}
              // En el celular, el nombre va debajo del DNI.
              className={`${clasesInput} col-[2/4] row-[2] sm:col-auto sm:row-auto`}
            />
            <button
              type="button"
              onClick={() => setFilas((actual) => actual.filter((x) => x.id !== f.id))}
              disabled={filas.length <= MIN_JUGADORES_POR_EQUIPO}
              className="px-2 text-sm text-red-600 hover:underline disabled:invisible"
            >
              quitar
            </button>
          </div>
        ))}
        {filas.length < MAX_JUGADORES_POR_EQUIPO && (
          <button
            type="button"
            onClick={() => setFilas((actual) => [...actual, filaVacia()])}
            className="text-sm font-medium text-royal-600 hover:underline"
          >
            + Agregar jugador
          </button>
        )}
        {errores.jugadores && <p className="text-sm text-red-600">{errores.jugadores}</p>}
      </fieldset>

      {estado?.error && <Aviso>{estado.error}</Aviso>}

      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={enviando}>
          {textoBoton}
        </Boton>
        <Link href={urlVolver} className={clasesBoton("secundario")}>
          Volver
        </Link>
      </div>
    </form>
  );
}

function ListaCategorias() {
  return (
    <datalist id="categorias">
      {["Libre", "Mixto", "Damas", "Caballeros", "4ta", "5ta", "6ta", "7ma"].map((c) => (
        <option key={c} value={c} />
      ))}
    </datalist>
  );
}
