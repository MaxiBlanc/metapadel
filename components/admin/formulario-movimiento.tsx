"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Aviso, Boton, Campo, clasesBoton, clasesInput } from "@/components/ui";
import type { TipoMovimiento } from "@/lib/db/schema";
import type { EstadoFormularioMovimiento } from "@/lib/finanzas/acciones";
import { LARGO_MAXIMO_DESCRIPCION } from "@/lib/finanzas/validacion";

type Accion = (prev: EstadoFormularioMovimiento, formData: FormData) => Promise<EstadoFormularioMovimiento>;

/** Registrar o editar un movimiento: tipo, monto, descripción y (opcional) turno asociado. */
export function FormularioMovimiento({
  accion,
  turnos,
  inicial,
  automatico = false,
  textoBoton,
}: {
  accion: Accion;
  turnos: { id: number; texto: string }[];
  inicial?: { tipo: TipoMovimiento; monto: number; descripcion: string; turnoId: number | null };
  /** Ingreso generado por un turno: el tipo y el turno no se pueden cambiar. */
  automatico?: boolean;
  textoBoton: string;
}) {
  const [estado, ejecutar, enviando] = useActionState(accion, undefined);
  const errores = estado?.errores ?? {};
  const v = estado?.valores;
  const tipo = v?.tipo ?? inicial?.tipo ?? "egreso";
  const turnoId = v?.turnoId ?? (inicial?.turnoId ? String(inicial.turnoId) : "");

  return (
    <form action={ejecutar} className="space-y-5" noValidate>
      {automatico && (
        <Aviso tipo="advertencia">
          Este ingreso lo generó el sistema al reservar el turno. Podés corregir el monto y la descripción, pero si
          después se modifica o se cancela el turno, el sistema lo vuelve a actualizar (al cancelar, queda en el 50% o
          se elimina, según la anticipación).
        </Aviso>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-navy-800">Tipo</legend>
        {/* Si está deshabilitado no se envía: se manda el valor en un campo oculto. */}
        {automatico && <input type="hidden" name="tipo" value={tipo} />}
        <div className="grid grid-cols-2 gap-3" key={tipo}>
          {(["ingreso", "egreso"] as const).map((t) => (
            <label
              key={t}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-mist-200 p-3 text-sm transition has-[:checked]:border-royal-500 has-[:checked]:bg-royal-100/40 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
            >
              <input
                type="radio"
                name="tipo"
                value={t}
                defaultChecked={tipo === t}
                disabled={automatico}
                className="accent-royal-600"
              />
              <span className="font-semibold text-navy-900">{t === "ingreso" ? "Ingreso" : "Egreso"}</span>
              <span className="text-navy-700/60">{t === "ingreso" ? "(entra plata)" : "(sale plata)"}</span>
            </label>
          ))}
        </div>
        {errores.tipo && <p className="mt-1 text-sm text-red-600">{errores.tipo}</p>}
      </fieldset>

      <Campo etiqueta="Monto ($)" htmlFor="monto" error={errores.monto} ayuda="Ej. 15000 o 15000,50">
        <input
          id="monto"
          name="monto"
          inputMode="decimal"
          defaultValue={v?.monto ?? (inicial ? String(inicial.monto).replace(".", ",") : "")}
          aria-invalid={!!errores.monto}
          className={`${clasesInput} max-w-xs`}
        />
      </Campo>

      <Campo etiqueta="Descripción" htmlFor="descripcion" error={errores.descripcion}>
        <textarea
          id="descripcion"
          name="descripcion"
          rows={3}
          maxLength={LARGO_MAXIMO_DESCRIPCION}
          defaultValue={v?.descripcion ?? inicial?.descripcion}
          placeholder="Ej. Compra de pelotas, pago de luz, alquiler de paletas…"
          aria-invalid={!!errores.descripcion}
          className={clasesInput}
        />
      </Campo>

      <Campo
        etiqueta="Turno asociado (opcional)"
        htmlFor="turnoId"
        error={errores.turnoId}
        ayuda={automatico ? "El ingreso de un turno queda asociado a ese turno." : "Turnos de los últimos y próximos 60 días."}
      >
        {automatico && <input type="hidden" name="turnoId" value={turnoId} />}
        <select
          key={turnoId}
          id="turnoId"
          name="turnoId"
          defaultValue={turnoId}
          disabled={automatico}
          className={clasesInput}
        >
          <option value="">Sin turno asociado</option>
          {turnos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.texto}
            </option>
          ))}
        </select>
      </Campo>

      {estado?.error && <Aviso>{estado.error}</Aviso>}

      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : textoBoton}
        </Boton>
        <Link href="/admin/finanzas" className={clasesBoton("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
