import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { BotonConfirmar } from "@/components/admin/boton-confirmar";
import { Aviso, BotonLink, clasesBoton, clasesInput, Tarjeta, Titulo } from "@/components/ui";
import { eliminarMovimientoAccion } from "@/lib/finanzas/acciones";
import { type Balance, listarMovimientos, obtenerBalance } from "@/lib/finanzas/consultas";
import { esMesValido, fechaHoraMovimiento, formatearMonto, mesActual, nombreMes } from "@/lib/finanzas/formato";

export const metadata: Metadata = { title: "Finanzas — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

/**
 * CU6 - Ingresos, egresos y balances.
 * Arriba siempre el balance total; el listado se puede filtrar por mes (?mes=2026-12)
 * o ver completo (?mes=todos). Por defecto muestra el mes actual.
 */
export default async function FinanzasPage({ searchParams }: PageProps<"/admin/finanzas">) {
  const sp = await searchParams;
  await io(); // usa la fecha actual para el mes por defecto
  const verTodos = sp.mes === "todos";
  const mes = typeof sp.mes === "string" && esMesValido(sp.mes) ? sp.mes : mesActual();
  const filtro = verTodos ? undefined : mes;

  const [total, delPeriodo, movimientos] = await Promise.all([
    obtenerBalance(),
    verTodos ? undefined : obtenerBalance(mes),
    listarMovimientos(filtro),
  ]);
  const aviso = { creado: "Movimiento registrado.", editado: "Movimiento actualizado." }[String(sp.aviso)];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Titulo subtitulo="Ingresos de los turnos, gastos del complejo y balance.">Finanzas</Titulo>
        <BotonLink href="/admin/finanzas/nuevo">Registrar movimiento</BotonLink>
      </div>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}

      <TarjetaBalance titulo="Balance total" balance={total} destacado />

      <Tarjeta>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-navy-900">
            {verTodos ? "Todos los movimientos" : `Movimientos de ${nombreMes(mes).toLowerCase()}`}
          </h2>
          <form className="flex flex-wrap items-end gap-2" action="/admin/finanzas">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-navy-800">Mes</span>
              <input type="month" name="mes" defaultValue={mes} className={`${clasesInput} py-1.5`} />
            </label>
            <button type="submit" className={clasesBoton("secundario", true)}>
              Ver
            </button>
            {!verTodos && (
              <Link href="/admin/finanzas?mes=todos" className={clasesBoton("secundario", true)}>
                Ver todos
              </Link>
            )}
          </form>
        </div>

        {delPeriodo && <TarjetaBalance titulo={`Balance de ${nombreMes(mes).toLowerCase()}`} balance={delPeriodo} />}

        {movimientos.length === 0 ? (
          <p className="mt-4 text-sm text-navy-700/60">No hay movimientos en este período.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-mist-200 text-left text-xs text-navy-700/60">
                <tr>
                  <th className="py-2 pr-3 font-medium">Fecha</th>
                  <th className="py-2 pr-3 font-medium">Descripción</th>
                  <th className="py-2 pr-3 text-right font-medium">Monto</th>
                  <th className="py-2 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-mist-100">
                {movimientos.map((m) => (
                  <tr key={m.id} className="align-top">
                    <td className="whitespace-nowrap py-3 pr-3 text-navy-700/70">{fechaHoraMovimiento(m.fecha)}</td>
                    <td className="py-3 pr-3">
                      <p className="text-navy-900">{m.descripcion}</p>
                      <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-navy-700/60">
                        {m.automatico && <span className="font-medium text-royal-600">Automático (turno)</span>}
                        {m.turnoTexto && <span>Turno: {m.turnoTexto}</span>}
                      </p>
                    </td>
                    <td
                      className={`whitespace-nowrap py-3 pr-3 text-right font-semibold ${
                        m.tipo === "ingreso" ? "text-green-700" : "text-red-600"
                      }`}
                    >
                      {m.tipo === "ingreso" ? "+" : "−"} {formatearMonto(m.monto)}
                    </td>
                    <td className="py-2">
                      <div className="flex justify-end gap-2">
                        <BotonLink href={`/admin/finanzas/${m.id}/editar`} variante="secundario" chico>
                          Editar
                        </BotonLink>
                        <BotonConfirmar
                          accion={eliminarMovimientoAccion.bind(null, m.id)}
                          confirmacion={`¿Eliminar el ${m.tipo} "${m.descripcion}" por ${formatearMonto(m.monto)}? No se puede deshacer.`}
                        >
                          Eliminar
                        </BotonConfirmar>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
    </div>
  );
}

function TarjetaBalance({ titulo, balance, destacado = false }: { titulo: string; balance: Balance; destacado?: boolean }) {
  const positivo = balance.balance >= 0;
  return (
    <div
      className={`grid gap-4 rounded-2xl p-5 sm:grid-cols-3 ${
        destacado ? "bg-navy-900 text-white shadow-md" : "border border-mist-200 bg-mist-50"
      }`}
    >
      <div>
        <p className={`text-sm ${destacado ? "text-mist-200" : "text-navy-700/70"}`}>{titulo}</p>
        <p
          className={`font-display text-3xl font-bold ${
            destacado ? (positivo ? "text-lime-400" : "text-red-300") : positivo ? "text-green-700" : "text-red-600"
          }`}
        >
          {formatearMonto(balance.balance)}
        </p>
      </div>
      <div>
        <p className={`text-sm ${destacado ? "text-mist-200" : "text-navy-700/70"}`}>Ingresos</p>
        <p className="text-xl font-semibold">{formatearMonto(balance.ingresos)}</p>
      </div>
      <div>
        <p className={`text-sm ${destacado ? "text-mist-200" : "text-navy-700/70"}`}>Egresos</p>
        <p className="text-xl font-semibold">{formatearMonto(balance.egresos)}</p>
      </div>
    </div>
  );
}
