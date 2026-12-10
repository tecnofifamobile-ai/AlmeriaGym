"use client";

import { IconButton } from "@/components/ui/IconButton";
import type { Festivo } from "@/lib/calendario/festivos";

import { useEffect, useMemo, useRef, useState } from "react";

import { formatearRango } from "@/lib/calendario/formato";
import {
  competicionesEnDia,
  construirGrillaMes,
  DIAS_SEMANA,
  esHoy,
  esPasado,
  etiquetaMesAnio,
} from "@/lib/calendario/mes";
import { macrocicloEnFecha } from "@/lib/planificacion/MacrocicloService";
import { NIVEL_COMPETICION_LABEL, type Competicion } from "@/types/competicion";
import {
  FASE_MACROCICLO_CELDA,
  FASE_MACROCICLO_FRANJA,
  FASE_MACROCICLO_LABEL,
  coloresBordeRejilla,
  type FaseMacrociclo,
  type Macrociclo,
} from "@/types/macrociclo";

interface MesVista {
  anio: number;
  mes: number;
}

interface Props {
  competiciones: Competicion[];
  macrociclos: Macrociclo[];
  mesVista?: MesVista | null;
  macrocicloResaltado?: Macrociclo | null;
  fechasConNota?: string[];
  festivos?: Festivo[];
  onDiaClick: (fecha: string) => void;
  onMesChange?: (anio: number, mes: number) => void;
}

const COLOR_EVENTO_COMPETICION = "bg-slate-700 text-white";
const COLOR_EVENTO_PICO_FORMA = "bg-amber-500 text-white";

function colorEvento(c: Competicion): string {
  if (c.es_pico_forma) return COLOR_EVENTO_PICO_FORMA;
  return COLOR_EVENTO_COMPETICION;
}

function MarcaDiaPasado() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 z-[5] h-full w-full text-red-400/45"
      viewBox="0 0 100 100"
      aria-hidden
    >
      <path
        d="M12 18 C18 22, 42 48, 88 82"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M88 14 C80 20, 48 52, 14 88"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CalendarioMensual({
  competiciones,
  macrociclos,
  mesVista,
  macrocicloResaltado,
  fechasConNota = [],
  festivos = [],
  onDiaClick,
  onMesChange,
}: Props) {
  const hoy = new Date();
  const [anio, setAnio] = useState(mesVista?.anio ?? hoy.getUTCFullYear());
  const [mes, setMes] = useState(mesVista?.mes ?? hoy.getUTCMonth());
  const [seleccionada, setSeleccionada] = useState<Competicion | null>(null);
  const [direccionMes, setDireccionMes] = useState(0);
  const mesActualRef = useRef({ anio, mes });
  mesActualRef.current = { anio, mes };

  useEffect(() => {
    if (!mesVista) return;
    const prev = mesActualRef.current.anio * 12 + mesActualRef.current.mes;
    const next = mesVista.anio * 12 + mesVista.mes;
    if (next !== prev) {
      setDireccionMes(next > prev ? 1 : -1);
    }
    setAnio(mesVista.anio);
    setMes(mesVista.mes);
  }, [mesVista]);

  const grilla = useMemo(() => construirGrillaMes(anio, mes), [anio, mes]);
  const notasSet = useMemo(() => new Set(fechasConNota), [fechasConNota]);
  const festivosPorFecha = useMemo(() => new Map(festivos.map((festivo) => [festivo.fecha, festivo.nombre])), [festivos]);
  const resaltando = Boolean(macrocicloResaltado);
  const mesClave = `${anio}-${mes}`;
  const claseAnimacionMes =
    direccionMes > 0
      ? "animate-cal-month-next"
      : direccionMes < 0
        ? "animate-cal-month-prev"
        : "";

  function cambiarMes(nuevoAnio: number, nuevoMes: number, direccion: number) {
    setDireccionMes(direccion);
    setAnio(nuevoAnio);
    setMes(nuevoMes);
    onMesChange?.(nuevoAnio, nuevoMes);
  }

  function mesAnterior() {
    if (mes === 0) {
      cambiarMes(anio - 1, 11, -1);
    } else {
      cambiarMes(anio, mes - 1, -1);
    }
    setSeleccionada(null);
  }

  function mesSiguiente() {
    if (mes === 11) {
      cambiarMes(anio + 1, 0, 1);
    } else {
      cambiarMes(anio, mes + 1, 1);
    }
    setSeleccionada(null);
  }

  function irAHoy() {
    const hoyAnio = hoy.getUTCFullYear();
    const hoyMes = hoy.getUTCMonth();
    const prev = anio * 12 + mes;
    const next = hoyAnio * 12 + hoyMes;
    cambiarMes(hoyAnio, hoyMes, next > prev ? 1 : next < prev ? -1 : 0);
    setSeleccionada(null);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <IconButton icon="chevron-left" label="Mes anterior" onClick={mesAnterior} />
          <h3
            key={mesClave}
            className={`min-w-[10rem] text-center text-base font-semibold capitalize text-slate-950 ${claseAnimacionMes}`}
          >
            {etiquetaMesAnio(anio, mes)}
          </h3>
          <IconButton icon="chevron-right" label="Mes siguiente" onClick={mesSiguiente} />
        </div>
        <button
          type="button"
          onClick={irAHoy}
          className="secondary-action"
        >
          Hoy
        </button>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
        <div key={mesClave} className={claseAnimacionMes}>
        <div className="grid grid-cols-7 border-l border-t border-slate-200">
        {DIAS_SEMANA.map((dia) => (
          <div
            key={dia}
            className="bg-slate-50 px-1 py-2 text-center text-xs font-semibold tracking-[0.03em] text-slate-500 border-b border-r border-slate-200"
          >
            {dia}
          </div>
        ))}

        {grilla.map(({ fecha, enMesActual }, indice) => {
          const eventos = competicionesEnDia(competiciones, fecha);
          const numero = parseInt(fecha.slice(8), 10);
          const hoyDia = esHoy(fecha);
          const pasado = esPasado(fecha);
          const macro = enMesActual ? macrocicloEnFecha(fecha, macrociclos) : null;
          const col = indice % 7;
          const vecinoAbajo = grilla[indice + 7];
          const vecinoDerecha = col < 6 ? grilla[indice + 1] : undefined;
          const faseVecinoDerecha: FaseMacrociclo | null =
            vecinoDerecha?.enMesActual
              ? (macrocicloEnFecha(vecinoDerecha.fecha, macrociclos)?.fase ?? null)
              : null;
          const faseVecinoAbajo: FaseMacrociclo | null =
            vecinoAbajo?.enMesActual
              ? (macrocicloEnFecha(vecinoAbajo.fecha, macrociclos)?.fase ?? null)
              : null;
          const bordes = coloresBordeRejilla(
            macro?.fase ?? null,
            faseVecinoDerecha,
            faseVecinoAbajo,
          );
          const enResaltado =
            resaltando &&
            macro &&
            macrocicloResaltado &&
            fecha >= macrocicloResaltado.fecha_inicio &&
            fecha <= macrocicloResaltado.fecha_fin;
          const tintaOpacity = resaltando ? (enResaltado ? 0.14 : 0.03) : 0.07;
          const tituloMacro = macro
            ? `${FASE_MACROCICLO_LABEL[macro.fase]}${macro.competicion_nombre ? ` — ${macro.competicion_nombre}` : ""}`
            : undefined;
          const tieneNota = notasSet.has(fecha);
          const festivo = festivosPorFecha.get(fecha);

          return (
            <button
              key={fecha}
              type="button"
              onClick={() => onDiaClick(fecha)}
              title={[festivo ? `Festivo: ${festivo}` : null, tituloMacro].filter(Boolean).join(" · ") || undefined}
              aria-label={festivo ? `${fecha}, festivo: ${festivo}` : undefined}
              className={`relative min-h-[5.5rem] cursor-pointer border-b border-r text-left transition max-md:min-h-[4.25rem] ${
                enMesActual ? "bg-white hover:bg-slate-50/90" : "bg-slate-100 hover:bg-slate-50"
              }`}
              style={bordes}
            >
              {macro && (
                <span
                  className={`pointer-events-none absolute inset-0 z-0 ${FASE_MACROCICLO_CELDA[macro.fase]}`}
                  style={{ opacity: tintaOpacity }}
                  aria-hidden
                />
              )}

              {pasado && enMesActual && <MarcaDiaPasado />}

              <span
                className={`absolute left-2 top-2 z-10 text-xs font-semibold ${
                  !enMesActual
                    ? "text-slate-400"
                    : hoyDia
                      ? "text-slate-950 underline decoration-2 underline-offset-[3px]"
                      : pasado
                        ? "text-slate-400"
                        : "text-slate-700"
                }`}
              >
                {numero}
              </span>

              {tieneNota && enMesActual && (
                <span
                  className="absolute right-1 top-1 z-10 h-1.5 w-1.5 rounded-full bg-amber-500"
                  title="Tiene nota"
                  aria-hidden
                />
              )}

              <div
                className={`absolute inset-x-1 bottom-1.5 top-7 z-10 space-y-0.5 overflow-hidden ${
                  !enMesActual ? "opacity-60" : ""
                }`}
              >
                {festivo ? <span className="block truncate rounded bg-rose-100 px-1 py-0.5 text-xs font-semibold leading-snug text-rose-800" title={festivo}>Festivo</span> : null}
                {eventos.slice(0, 2).map((ev) => (
                  <span
                    key={ev.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSeleccionada(ev);
                    }}
                    className={`block truncate rounded px-1 py-0.5 text-xs font-medium leading-snug ${colorEvento(ev)}`}
                    title={ev.nombre}
                  >
                    {ev.nombre}
                  </span>
                ))}
                {eventos.length > 2 && (
                  <span className="block text-xs font-medium text-slate-400">
                    +{eventos.length - 2} más
                  </span>
                )}
              </div>
            </button>
          );
        })}
        </div>
        </div>
      </div>

      <div className="mt-4 space-y-3 text-xs text-slate-500">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Calendario
          </p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-2">
            <span className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-950 underline decoration-2 underline-offset-2">
                26
              </span>{" "}
              Hoy
            </span>
            <span className="flex items-center gap-1.5">
              <svg className="h-3.5 w-3.5 text-red-400/70" viewBox="0 0 100 100" aria-hidden>
                <path
                  d="M12 18 C18 22, 42 48, 88 82"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  d="M88 14 C80 20, 48 52, 14 88"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
              </svg>{" "}
              Día pasado
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-700" /> Competición
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Pico de forma
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Nota del día
            </span>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500">
            Macrociclos
          </p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-2">
            {(
              Object.entries(FASE_MACROCICLO_LABEL) as [
                keyof typeof FASE_MACROCICLO_LABEL,
                string,
              ][]
            ).map(([fase, label]) => (
              <span key={fase} className="flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-4 rounded-sm border border-black/5 ${FASE_MACROCICLO_FRANJA[fase]}`}
                />
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {seleccionada && (
        <div className="animate-panel-in mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-950">{seleccionada.nombre}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {formatearRango(seleccionada.fecha_inicio, seleccionada.fecha_fin)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {NIVEL_COMPETICION_LABEL[seleccionada.nivel]}
                {seleccionada.es_pico_forma && " · Pico de forma"}
                {seleccionada.es_oficial && " · Oficial"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSeleccionada(null)}
              className="secondary-action h-11 w-11 !p-0 text-slate-500"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
