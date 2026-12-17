import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { BotonConfirmar } from "@/components/admin/boton-confirmar";
import { FormularioAccion } from "@/components/admin/formulario-accion";
import { FormularioFormato } from "@/components/admin/formulario-formato";
import { FormularioTorneo } from "@/components/admin/formulario-torneo";
import { SelectorHorarios } from "@/components/admin/selector-horarios";
import { EtiquetaEstado } from "@/components/torneos/etiqueta-estado";
import { VistaFixture } from "@/components/torneos/vista-fixture";
import { Aviso, BotonLink, clasesInput, Tarjeta, Titulo } from "@/components/ui";
import * as acciones from "@/lib/torneos/acciones";
import {
  ESTADOS_ANTES_DEL_FIXTURE,
  esIndividual,
  NOMBRE_ESTADO_INSCRIPCION,
  NOMBRE_FORMATO,
  recibeSolicitudes,
} from "@/lib/torneos/config";
import { type InscripcionVista, obtenerTorneoAdmin, type PartidoVista } from "@/lib/torneos/consultas";
import { contarPartidos, tablaDeGrupo, validarConfig } from "@/lib/torneos/fixture";
import { NOMBRE_CANCHA } from "@/lib/turnos/config";
import { listarCanchas } from "@/lib/turnos/consultas";
import { fechaLarga, hoy } from "@/lib/turnos/horarios";

export const metadata: Metadata = { title: "Torneo — Panel Meta Padel" };

// Página del panel: depende de la sesión y de la fecha actual, se arma en cada pedido.
export const instant = false;

type Datos = NonNullable<Awaited<ReturnType<typeof obtenerTorneoAdmin>>>;

/**
 * CU10 - Gestión de un torneo. La pantalla muestra los pasos según el estado:
 * inscripción → evaluación → formato → fixture y horarios → publicación → resultados.
 */
export default async function TorneoPage({ params, searchParams }: PageProps<"/admin/torneos/[id]">) {
  const { id } = await params;
  const { aviso, bloqueados } = await searchParams;
  await io(); // usa la fecha actual: se calcula en cada pedido
  const datos = await obtenerTorneoAdmin(Number(id));
  if (!datos) notFound();
  const { torneo, tipoCancha, inscripciones, partidos } = datos;
  const canchas = await listarCanchas();

  const antesDelFixture = ESTADOS_ANTES_DEL_FIXTURE.includes(torneo.estado);
  const pendientes = inscripciones.filter((i) => i.estado === "pendiente").length;
  const aceptados = inscripciones.filter((i) => i.estado === "aceptada").length;
  const evaluacionTerminada = torneo.estado === "inscripcion_cerrada" && pendientes === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Titulo
          subtitulo={
            <>
              {fechaLarga(torneo.fechaTorneo)} · {NOMBRE_CANCHA[tipoCancha]}
              {torneo.formato && ` · ${NOMBRE_FORMATO[torneo.formato]}`}
              {torneo.formato === "grupos_eliminacion" &&
                ` (${torneo.cantidadGrupos} grupos, clasifican ${torneo.clasificadosPorGrupo})`}
            </>
          }
        >
          {torneo.nombreTorneo}
        </Titulo>
        <div className="flex items-center gap-3">
          <EtiquetaEstado estado={torneo.estado} />
          <BotonLink href="/admin/torneos" variante="secundario" chico>
            Volver
          </BotonLink>
        </div>
      </div>

      <AvisoDeRedireccion aviso={aviso} bloqueados={bloqueados} />

      {antesDelFixture && (
        <details className="rounded-2xl border border-mist-200 bg-white p-5 shadow-sm">
          <summary className="cursor-pointer font-display font-bold text-navy-900">Datos del torneo</summary>
          <div className="mt-4">
            <FormularioTorneo
              accion={acciones.editarTorneoAccion.bind(null, torneo.id)}
              hoy={hoy()}
              canchas={canchas.map((c) => ({ id: c.id, nombre: NOMBRE_CANCHA[c.tipoCancha] }))}
              tipoBloqueado={inscripciones.length > 0}
              inicial={{
                tipo: torneo.formato === "americano" ? "americano" : "equipos",
                nombre: torneo.nombreTorneo,
                fecha: torneo.fechaTorneo,
                canchaId: torneo.canchaId,
                cantidadPrevista: torneo.cantidadEquiposPrevista,
              }}
              textoBoton="Guardar cambios"
            />
          </div>
        </details>
      )}

      <SeccionInscripciones datos={datos} pendientes={pendientes} aceptados={aceptados} />

      {antesDelFixture && torneo.formato === "americano" && (
        <Paso numero={2} titulo="Formato del torneo">
          <p className="text-sm text-navy-800">
            <strong>Americano:</strong> 8 jugadores, 7 rondas de 2 partidos (14 en total). Cada jugador forma pareja una
            vez con cada uno de los otros y se enfrenta 2 veces con cada rival. Los lugares se sortean al generar el
            fixture.
          </p>
        </Paso>
      )}

      {antesDelFixture && torneo.formato !== "americano" && (
        <Paso numero={2} titulo="Formato del torneo">
          <FormularioFormato
            accion={acciones.definirFormatoAccion.bind(null, torneo.id)}
            inicial={{
              formato: torneo.formato,
              cantidadGrupos: torneo.cantidadGrupos,
              clasificadosPorGrupo: torneo.clasificadosPorGrupo,
            }}
          />
        </Paso>
      )}

      {evaluacionTerminada && <SeccionGenerarFixture datos={datos} aceptados={aceptados} />}

      {!antesDelFixture && <SeccionFixture datos={datos} />}

      <ZonaEliminar torneoId={torneo.id} nombre={torneo.nombreTorneo} />

      {partidos.length === 0 && !evaluacionTerminada && (
        <p className="text-sm text-navy-700/60">
          El fixture se genera cuando la inscripción está cerrada y todos los equipos fueron evaluados.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Piezas de la pantalla
// ---------------------------------------------------------------------------

function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <Tarjeta>
      <h2 className="mb-4 flex items-center gap-3 font-display text-lg font-bold text-navy-900">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-800 text-sm text-white">
          {numero}
        </span>
        {titulo}
      </h2>
      {children}
    </Tarjeta>
  );
}

function AvisoDeRedireccion({ aviso, bloqueados }: { aviso?: string | string[]; bloqueados?: string | string[] }) {
  if (aviso === "inscripto") return <Aviso tipo="exito">Equipo inscripto. Queda pendiente de evaluación.</Aviso>;
  if (aviso !== "fixture" && aviso !== "horarios") return null;
  const n = Number(bloqueados) || 0;
  const horarios = n === 1 ? "1 horario bloqueado" : `${n} horarios bloqueados`;
  if (aviso === "horarios") return <Aviso tipo="exito">Listo: {horarios} más para el torneo.</Aviso>;
  return n === 0 ? (
    <Aviso tipo="advertencia">
      Fixture generado. Todavía no bloqueaste horarios de la cancha: podés hacerlo más abajo.
    </Aviso>
  ) : (
    <Aviso tipo="exito">Fixture generado, con {horarios} para el torneo.</Aviso>
  );
}

function SeccionInscripciones({ datos, pendientes, aceptados }: { datos: Datos; pendientes: number; aceptados: number }) {
  const { torneo, inscripciones } = datos;
  const abierta = torneo.estado === "inscripcion_abierta";
  const cerrada = torneo.estado === "inscripcion_cerrada";
  const prevista = torneo.cantidadEquiposPrevista;
  const individual = esIndividual(torneo);
  const unidad = individual ? "jugadores" : "equipos";

  return (
    <Paso numero={1} titulo="Inscripciones">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-navy-800">
          {inscripciones.length} inscriptos · {aceptados} aceptados · {pendientes} pendientes · {prevista} previstos
        </p>
        <div className="flex flex-wrap gap-2">
          {abierta && (
            <>
              <BotonLink href={`/admin/torneos/${torneo.id}/inscribir`} chico>
                {individual ? "Inscribir jugador" : "Inscribir equipo"}
              </BotonLink>
              <BotonConfirmar
                accion={acciones.cerrarInscripcionAccion.bind(null, torneo.id)}
                confirmacion="¿Cerrar la inscripción? No se van a poder anotar más inscriptos, ni desde la web ni desde el panel."
                variante="acento"
              >
                Cerrar inscripción
              </BotonConfirmar>
            </>
          )}
          {cerrada && (
            <BotonConfirmar
              accion={acciones.reabrirInscripcionAccion.bind(null, torneo.id)}
              confirmacion="¿Reabrir la inscripción para sumar más equipos?"
              variante="secundario"
            >
              Reabrir inscripción
            </BotonConfirmar>
          )}
        </div>
      </div>

      {abierta &&
        (recibeSolicitudes(torneo, hoy()) ? (
          <p className="mb-3 text-xs text-navy-700/60">
            El torneo se ve en la web y cualquiera puede solicitar la inscripción. Los {unidad} participan recién
            cuando los aceptás.
          </p>
        ) : (
          <div className="mb-4">
            <Aviso tipo="advertencia">
              La fecha del torneo ya pasó, por eso no se ve en la web. Para recibir inscripciones, cambiala en
              &quot;Datos del torneo&quot;.
            </Aviso>
          </div>
        ))}

      {cerrada && pendientes === 0 && individual && aceptados !== prevista && (
        <div className="mb-4">
          <Aviso tipo="advertencia">
            Hay {aceptados} jugadores aceptados y el americano necesita exactamente {prevista}. Reabrí la inscripción
            para sumar jugadores, o rechazá a los que sobran.
          </Aviso>
        </div>
      )}

      {cerrada && pendientes === 0 && !individual && aceptados < prevista && (
        <div className="mb-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p>
            <strong>Hay {aceptados} equipos aceptados y estaban previstos {prevista}.</strong> Podés ajustar la cantidad
            prevista, reabrir la inscripción para sumar equipos, o seguir igual y generar el fixture con los aceptados.
          </p>
          <FormularioAccion
            accion={acciones.reprogramarCantidadAccion.bind(null, torneo.id)}
            textoBoton="Cambiar cantidad prevista"
            variante="secundario"
            chico
            className="flex flex-wrap items-start gap-2 space-y-0"
          >
            <input
              name="cantidadPrevista"
              type="number"
              min={2}
              defaultValue={Math.max(aceptados, 2)}
              aria-label="Cantidad de equipos prevista"
              className={`${clasesInput} w-24 py-1.5`}
            />
          </FormularioAccion>
        </div>
      )}

      {inscripciones.length === 0 ? (
        <p className="text-sm text-navy-700/60">Todavía no hay {unidad} inscriptos.</p>
      ) : (
        <ul className="divide-y divide-mist-200 rounded-xl border border-mist-200">
          {inscripciones.map((i) => (
            <FilaInscripcion key={i.id} inscripcion={i} evaluable={abierta || cerrada} individual={individual} />
          ))}
        </ul>
      )}
    </Paso>
  );
}

const COLOR_INSCRIPCION = {
  pendiente: "bg-amber-100 text-amber-800",
  aceptada: "bg-lime-500/20 text-navy-900",
  rechazada: "bg-red-50 text-red-700",
};

function FilaInscripcion({
  inscripcion: i,
  evaluable,
  individual,
}: {
  inscripcion: InscripcionVista;
  evaluable: boolean;
  individual: boolean;
}) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 p-3">
      <div className="min-w-0">
        <p className="font-semibold text-navy-900">
          {i.equipo.nombre}{" "}
          <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${COLOR_INSCRIPCION[i.estado]}`}>
            {NOMBRE_ESTADO_INSCRIPCION[i.estado]}
          </span>
        </p>
        <p className="text-sm text-navy-700/70">
          Categoría {i.equipo.categoria} · Tel. {i.equipo.telefono}
        </p>
        <p className="text-sm text-navy-800">
          {individual
            ? `DNI ${i.equipo.jugadores[0]?.dni ?? "-"}`
            : i.equipo.jugadores.map((j) => `${j.nombre} (DNI ${j.dni})`).join(" · ")}
        </p>
      </div>
      {evaluable && (
        <div className="flex gap-2">
          {i.estado !== "aceptada" && (
            <BotonConfirmar accion={acciones.evaluarInscripcionAccion.bind(null, i.id, "aceptada")} variante="primario">
              Aceptar
            </BotonConfirmar>
          )}
          {i.estado !== "rechazada" && (
            <BotonConfirmar accion={acciones.evaluarInscripcionAccion.bind(null, i.id, "rechazada")} variante="secundario">
              Rechazar
            </BotonConfirmar>
          )}
        </div>
      )}
    </li>
  );
}

function SeccionGenerarFixture({ datos, aceptados }: { datos: Datos; aceptados: number }) {
  const { torneo } = datos;
  if (!torneo.formato) {
    return (
      <Paso numero={3} titulo="Fixture y horarios">
        <Aviso tipo="advertencia">Formato de torneo no definido: elegí el formato para poder generar el fixture.</Aviso>
      </Paso>
    );
  }
  const config = {
    formato: torneo.formato,
    cantidadGrupos: torneo.cantidadGrupos,
    clasificadosPorGrupo: torneo.clasificadosPorGrupo,
  };
  const error = validarConfig(config, aceptados);
  return (
    <Paso numero={3} titulo="Fixture y horarios">
      {error ? (
        <Aviso tipo="advertencia">{error}</Aviso>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-navy-800">
            Con {aceptados} {esIndividual(torneo) ? "jugadores" : "equipos"} se juegan{" "}
            <strong>{contarPartidos(config, aceptados)} partidos</strong>, que se juegan en orden (#1, #2, #3…).
          </p>
          <p className="text-sm text-navy-800">
            Marcá los horarios de la cancha que quieras bloquear para el torneo, los que te parezcan: no hace falta
            uno por partido, porque un partido suele durar menos que un turno. Esos horarios no se pueden reservar.
            Después podés sumar más o liberar los que sobren.
          </p>
          <SelectorHorarios
            accion={acciones.generarFixtureAccion.bind(null, torneo.id)}
            canchaId={torneo.canchaId}
            fechaInicial={torneo.fechaTorneo < hoy() ? hoy() : torneo.fechaTorneo}
            hoy={hoy()}
            textoBoton="Generar fixture"
          />
        </div>
      )}
    </Paso>
  );
}

/**
 * Horarios de la cancha bloqueados para el torneo: se pueden liberar los que no se usen y
 * sumar más mientras el torneo no termine.
 */
function SeccionHorarios({ datos }: { datos: Datos }) {
  const { torneo, horarios } = datos;
  const editable = torneo.estado === "fixture_generado" || torneo.estado === "publicado";
  const ultimaFecha = horarios.at(-1)?.fecha ?? torneo.fechaTorneo;

  return (
    <Paso numero={3} titulo="Horarios de la cancha para el torneo">
      {horarios.length === 0 ? (
        <Aviso tipo="advertencia">Todavía no hay horarios bloqueados para el torneo.</Aviso>
      ) : (
        <ul className="divide-y divide-mist-100 rounded-xl border border-mist-200">
          {horarios.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <span className="text-navy-900">
                <span className="font-medium">{fechaLarga(h.fecha)}</span> · {h.inicio} a {h.fin}
              </span>
              {editable && !h.deUnPartido && (
                <BotonConfirmar
                  accion={acciones.liberarHorarioAccion.bind(null, h.id)}
                  confirmacion={`¿Liberar el horario del ${fechaLarga(h.fecha).toLowerCase()} de ${h.inicio} a ${h.fin}?\n\nVuelve a quedar disponible para reservas.`}
                  variante="secundario"
                >
                  Liberar
                </BotonConfirmar>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-royal-600">Bloquear más horarios</summary>
          <div className="mt-4">
            <SelectorHorarios
              accion={acciones.agregarHorariosAccion.bind(null, torneo.id)}
              canchaId={torneo.canchaId}
              fechaInicial={[ultimaFecha, hoy()].sort().at(-1)!}
              hoy={hoy()}
              textoBoton="Bloquear horarios"
            />
          </div>
        </details>
      )}
    </Paso>
  );
}

function SeccionFixture({ datos }: { datos: Datos }) {
  const { torneo, tipoCancha, partidos, aviso } = datos;
  const conResultados = torneo.estado === "publicado" || torneo.estado === "finalizado";
  const eliminacionIniciada = partidos.some((p) => p.fase === "eliminacion" && (p.equipo1 || p.equipo2));

  return (
    <>
      <SeccionHorarios datos={datos} />

      {torneo.estado === "fixture_generado" && (
        <Paso numero={4} titulo="Publicar">
          <p className="mb-3 text-sm text-navy-800">
            Al publicar, el fixture se ve en la página pública de torneos y se crea un aviso para los clientes.
          </p>
          <BotonConfirmar
            accion={acciones.publicarTorneoAccion.bind(null, torneo.id)}
            confirmacion="¿Publicar el torneo? El fixture va a quedar visible en la página."
            variante="acento"
          >
            Publicar torneo
          </BotonConfirmar>
        </Paso>
      )}

      {aviso && (
        <Aviso tipo="info">
          <strong>Aviso publicado:</strong> {aviso.titulo}. {aviso.descripcion}
        </Aviso>
      )}

      {torneo.formato === "grupos_eliminacion" && torneo.estado === "publicado" && !eliminacionIniciada && (
        <SeccionClasificados datos={datos} />
      )}

      <Tarjeta>
        <h2 className="mb-4 font-display text-lg font-bold text-navy-900">
          {conResultados ? "Fixture y resultados" : "Fixture"}
        </h2>
        <VistaFixture
          partidos={partidos}
          tipoCancha={tipoCancha}
          clasificadosPorGrupo={torneo.clasificadosPorGrupo}
          accionesPartido={
            conResultados
              ? (p) =>
                  p.fase === "americano" ? (
                    <FormularioResultadoAmericano partido={p} />
                  ) : (
                    <FormularioResultado partido={p} permiteEmpate={tipoCancha === "futbol" && p.fase === "grupos"} bloqueado={p.fase === "grupos" && eliminacionIniciada} />
                  )
              : undefined
          }
        />
      </Tarjeta>
    </>
  );
}

/** Cargar o corregir el resultado (texto libre) y marcar quién ganó. */
function FormularioResultado({
  partido: p,
  permiteEmpate,
  bloqueado,
}: {
  partido: PartidoVista;
  permiteEmpate: boolean;
  bloqueado: boolean;
}) {
  if (!p.equipo1 || !p.equipo2 || bloqueado) return null;
  const opciones = [
    { valor: String(p.equipo1.id), texto: `Ganó ${p.equipo1.nombre}` },
    { valor: String(p.equipo2.id), texto: `Ganó ${p.equipo2.nombre}` },
    ...(permiteEmpate ? [{ valor: "empate", texto: "Empate" }] : []),
  ];
  const actual = p.empate ? "empate" : p.ganadorId !== null ? String(p.ganadorId) : undefined;

  return (
    <details className="mt-2 border-t border-mist-200 pt-2">
      <summary className="cursor-pointer text-xs font-medium text-royal-600">
        {p.resultado ? "Corregir resultado" : "Cargar resultado"}
      </summary>
      <FormularioAccion
        accion={acciones.cargarResultadoAccion.bind(null, p.id)}
        textoBoton="Guardar"
        chico
        className="mt-2"
      >
        <input
          name="resultado"
          defaultValue={p.resultado ?? ""}
          placeholder={permiteEmpate || p.fase === "eliminacion" ? "Ej. 3 a 1 / 6-4 6-3" : "Ej. 6-4 6-3"}
          aria-label="Resultado"
          className={`${clasesInput} py-1.5 text-sm`}
        />
        <div className="space-y-1 text-sm">
          {opciones.map((o) => (
            <label key={o.valor} className="flex items-center gap-2">
              <input type="radio" name="ganador" value={o.valor} defaultChecked={actual === o.valor} className="accent-royal-600" />
              {o.texto}
            </label>
          ))}
        </div>
      </FormularioAccion>
    </details>
  );
}

/** Americano: los games de cada pareja (gana la que hizo más; no hay empates). */
function FormularioResultadoAmericano({ partido: p }: { partido: PartidoVista }) {
  const pareja = (a: PartidoVista["equipo1"], b: PartidoVista["companero1"]) => `${a?.nombre} y ${b?.nombre}`;
  return (
    <details className="mt-2 border-t border-mist-200 pt-2">
      <summary className="cursor-pointer text-xs font-medium text-royal-600">
        {p.resultado ? "Corregir resultado" : "Cargar resultado"}
      </summary>
      <FormularioAccion
        accion={acciones.cargarResultadoAmericanoAccion.bind(null, p.id)}
        textoBoton="Guardar"
        chico
        className="mt-2"
      >
        {(
          [
            ["games1", pareja(p.equipo1, p.companero1), p.games1],
            ["games2", pareja(p.equipo2, p.companero2), p.games2],
          ] as const
        ).map(([campo, nombre, valor]) => (
          <label key={campo} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 break-words text-navy-800">{nombre}</span>
            <input
              name={campo}
              type="number"
              inputMode="numeric"
              min={0}
              max={30}
              defaultValue={valor ?? ""}
              aria-label={`Games de ${nombre}`}
              className={`${clasesInput.replace("w-full", "")} w-16 shrink-0 py-1.5 text-center`}
            />
          </label>
        ))}
      </FormularioAccion>
    </details>
  );
}

/** Formato con grupos: el admin confirma quiénes pasan (y el orden, si hay empates en la tabla). */
function SeccionClasificados({ datos }: { datos: Datos }) {
  const { torneo, partidos } = datos;
  const deGrupos = partidos.filter((p) => p.fase === "grupos");
  const faltan = deGrupos.filter((p) => !p.resultado).length;
  const k = torneo.clasificadosPorGrupo!;
  const grupos = [...Map.groupBy(deGrupos, (p) => p.grupo!)].sort(([a], [b]) => a.localeCompare(b));

  return (
    <Paso numero={5} titulo="Clasificados a la eliminación">
      {faltan > 0 ? (
        <p className="text-sm text-navy-700/70">
          Cuando estén todos los resultados de los grupos (faltan {faltan}), vas a poder confirmar los clasificados.
        </p>
      ) : (
        <FormularioAccion
          accion={acciones.confirmarClasificadosAccion.bind(null, torneo.id)}
          textoBoton="Confirmar clasificados"
          confirmacion="¿Confirmar los clasificados? Después no se pueden cambiar los resultados de los grupos."
        >
          <p className="text-sm text-navy-800">
            Ya vienen ordenados según la tabla. Si hay equipos empatados en puntos, elegí vos el orden.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {grupos.map(([letra, lista]) => {
              const equipos = new Map(lista.flatMap((p) => [p.equipo1!, p.equipo2!]).map((e) => [e.id, e.nombre]));
              const tabla = tablaDeGrupo(
                [...equipos.keys()],
                lista.map((p) => ({ ...p, equipo1Id: p.equipo1!.id, equipo2Id: p.equipo2!.id })),
              );
              return (
                <fieldset key={letra} className="space-y-2">
                  <legend className="mb-1 text-sm font-semibold text-navy-900">Grupo {letra}</legend>
                  {Array.from({ length: k }, (_, i) => (
                    <label key={i} className="flex items-center gap-2 text-sm">
                      <span className="w-6 text-navy-700/60">{i + 1}°</span>
                      <select
                        name={`clasificado_${letra}_${i + 1}`}
                        defaultValue={tabla[i].equipoId}
                        className={`${clasesInput} py-1.5`}
                      >
                        {tabla.map((f) => (
                          <option key={f.equipoId} value={f.equipoId}>
                            {equipos.get(f.equipoId)} ({f.puntos} pts)
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </fieldset>
              );
            })}
          </div>
        </FormularioAccion>
      )}
    </Paso>
  );
}

/** Eliminar el torneo: pide confirmación porque se borra todo y no se puede deshacer. */
function ZonaEliminar({ torneoId, nombre }: { torneoId: number; nombre: string }) {
  return (
    <details className="rounded-2xl border border-red-200 bg-white p-5">
      <summary className="cursor-pointer text-sm font-medium text-red-700">Eliminar torneo</summary>
      <p className="mt-3 text-sm text-navy-800">
        Se borran el torneo, sus inscripciones (equipos y jugadores), el fixture con los resultados y el aviso
        publicado. Los horarios de la cancha bloqueados para el torneo vuelven a quedar libres para reservas.{" "}
        <strong>No se puede deshacer.</strong>
      </p>
      <div className="mt-3">
        <BotonConfirmar
          accion={acciones.eliminarTorneoAccion.bind(null, torneoId)}
          confirmacion={`¿Eliminar el torneo "${nombre}"?\n\nSe borran sus inscripciones, el fixture, los resultados y el aviso, y se liberan sus horarios. No se puede deshacer.`}
        >
          Eliminar torneo
        </BotonConfirmar>
      </div>
    </details>
  );
}
