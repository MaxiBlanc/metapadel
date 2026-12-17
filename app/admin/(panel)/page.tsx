import { and, count, eq } from "drizzle-orm";
import { io } from "next/cache";
import Link from "next/link";
import { Tarjeta, Titulo } from "@/components/ui";
import { db } from "@/lib/db";
import { turnos } from "@/lib/db/schema";
import { listarAvisosAdmin } from "@/lib/avisos/consultas";
import { obtenerBalance } from "@/lib/finanzas/consultas";
import { formatearMonto, mesActual, nombreMes } from "@/lib/finanzas/formato";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarBloqueosDesde, listarCanchas } from "@/lib/turnos/consultas";
import { fechaLarga, formatearPrecio, hoy } from "@/lib/turnos/horarios";

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

export default async function AdminHomePage() {
  await io(); // la página depende de la fecha actual: se arma en cada pedido
  const hoyStr = hoy();
  const mes = mesActual();
  const [[{ turnosHoy }], bloqueos, balanceMes, avisos, canchas] = await Promise.all([
    db
      .select({ turnosHoy: count() })
      .from(turnos)
      .where(and(eq(turnos.fechaTurno, hoyStr), eq(turnos.estado, true))),
    listarBloqueosDesde(hoyStr),
    obtenerBalance(mes),
    listarAvisosAdmin(),
    listarCanchas(),
  ]);

  return (
    <div>
      <Titulo subtitulo={<span>{fechaLarga(hoyStr)}</span>}>
        Panel de administración
      </Titulo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Acceso
          href="/admin/turnos"
          titulo="Turnos"
          dato={`${turnosHoy} ${turnosHoy === 1 ? "turno reservado" : "turnos reservados"} para hoy`}
          descripcion="Ver la agenda, cargar, modificar o cancelar turnos."
        />
        <Acceso
          href="/admin/bloqueos"
          titulo="Bloqueos"
          dato={`${bloqueos.length} ${bloqueos.length === 1 ? "bloqueo próximo" : "bloqueos próximos"}`}
          descripcion="Bloquear horarios para clases u otros usos."
        />
        <Acceso
          href="/admin/finanzas"
          titulo="Finanzas"
          dato={`${formatearMonto(balanceMes.balance)} de balance`}
          descripcion={`Ingresos y egresos de ${nombreMes(mes).toLowerCase()}. Registrar gastos y ver balances.`}
        />
        <Acceso
          href="/admin/avisos"
          titulo="Avisos"
          dato={`${avisos.length} ${avisos.length === 1 ? "aviso publicado" : "avisos publicados"}`}
          descripcion="Publicar novedades para los clientes en la página."
        />
        <Acceso
          href="/admin/precios"
          titulo="Precios"
          dato={canchas.map((c) => `${NOMBRE_CANCHA[c.tipoCancha]} ${formatearPrecio(c.precioTurno)}`).join(" · ")}
          descripcion="Cambiar el precio del turno de cada cancha."
        />
      </div>
    </div>
  );
}

function Acceso(props: { href: string; titulo: string; dato: string; descripcion: string }) {
  return (
    <Link href={props.href} className="group">
      <Tarjeta className="h-full transition group-hover:border-royal-500 group-hover:shadow-md">
        <p className="font-display text-xl font-bold text-navy-900">{props.titulo}</p>
        <p className="mt-2 text-2xl font-semibold text-royal-600">{props.dato}</p>
        <p className="mt-2 text-sm text-navy-700/70">{props.descripcion}</p>
      </Tarjeta>
    </Link>
  );
}
