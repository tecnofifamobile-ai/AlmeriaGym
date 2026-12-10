"use client";

import { useMemo, useState } from "react";

import { formatearRango } from "@/lib/calendario/formato";
import { macrocicloActivo } from "@/lib/planificacion/MacrocicloService";
import {
  FASE_MACROCICLO_COLOR,
  FASE_MACROCICLO_LABEL,
  FASE_MACROCICLO_FRANJA,
  type Macrociclo,
} from "@/types/macrociclo";

interface Props {
  macrociclos: Macrociclo[];
  ambitoLabel: string;
  macrocicloResaltadoId?: string | null;
  onIrAMacrociclo?: (macrociclo: Macrociclo) => void;
}

function tituloMacrociclo(m: Macrociclo): string {
  if (m.competicion_nombre) {
    return `${FASE_MACROCICLO_LABEL[m.fase]} — ${m.competicion_nombre}`;
  }
  return FASE_MACROCICLO_LABEL[m.fase];
}

export function PanelMacrociclos({
  macrociclos,
  ambitoLabel,
  macrocicloResaltadoId,
  onIrAMacrociclo,
}: Props) {
  const activo = macrocicloActivo(macrociclos);
  const [expandidoId, setExpandidoId] = useState<string | null>(activo?.id ?? null);

  const totalSemanas = useMemo(
    () => macrociclos.reduce((n, m) => n + m.semanas, 0) || 1,
    [macrociclos],
  );

  function seleccionar(m: Macrociclo) {
    setExpandidoId(m.id);
    onIrAMacrociclo?.(m);
  }

  function alternar(id: string) {
    const m = macrociclos.find((b) => b.id === id);
    if (m) seleccionar(m);
    else setExpandidoId((prev) => (prev === id ? null : id));
  }

  return (
    <div className="surface-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="card-title">Macrociclos</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {ambitoLabel} · {macrociclos.length} bloque{macrociclos.length !== 1 ? "s" : ""}
          </p>
        </div>
        {activo && (
          <span
            className={`rounded-full border px-2.5 py-1 text-xs font-semibold tracking-[0.03em] ${FASE_MACROCICLO_COLOR[activo.fase]}`}
          >
            Ahora: {FASE_MACROCICLO_LABEL[activo.fase]}
          </span>
        )}
      </div>

      {/* Barra índice visual de la temporada */}
      <div className="mt-4 flex h-3 overflow-hidden rounded-full border border-slate-200">
        {macrociclos.map((m) => {
          const ancho = Math.max((m.semanas / totalSemanas) * 100, 4);
          const esActivo = activo?.id === m.id;
          const esResaltado = macrocicloResaltadoId === m.id;
          return (
            <button
              key={`franja-${m.id}`}
              type="button"
              title={tituloMacrociclo(m)}
              onClick={() => seleccionar(m)}
              style={{ width: `${ancho}%` }}
              className={`${FASE_MACROCICLO_FRANJA[m.fase]} min-w-[6px] cursor-pointer transition hover:brightness-95 ${
                esActivo ? "ring-2 ring-inset ring-slate-950" : ""
              } ${esResaltado ? "ring-2 ring-offset-1 ring-violet-600" : ""}`}
              aria-label={tituloMacrociclo(m)}
            />
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
        {(
          Object.entries(FASE_MACROCICLO_LABEL) as [keyof typeof FASE_MACROCICLO_LABEL, string][]
        ).map(([fase, label]) => (
          <span key={fase} className="flex items-center gap-1">
            <span className={`h-2 w-2 rounded-sm ${FASE_MACROCICLO_FRANJA[fase]}`} />
            {label}
          </span>
        ))}
      </div>

      <ol className="mt-4 space-y-1.5">
        {macrociclos.map((m) => {
          const esActivo = activo?.id === m.id;
          const esResaltado = macrocicloResaltadoId === m.id;
          const abierto = expandidoId === m.id;
          const colores = FASE_MACROCICLO_COLOR[m.fase];

          return (
            <li key={m.id}>
              <div
                className={`overflow-hidden rounded-xl border ${colores} ${
                  esActivo ? "ring-2 ring-slate-950 ring-offset-1" : ""
                } ${esResaltado ? "ring-2 ring-violet-600 ring-offset-1" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => alternar(m.id)}
                  className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition hover:brightness-[0.98]"
                  aria-expanded={abierto}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/70 text-xs font-semibold tabular-nums shadow-sm">
                    {m.orden}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug">{tituloMacrociclo(m)}</span>
                    <span className="mt-0.5 block text-xs opacity-80">
                      {formatearRango(m.fecha_inicio, m.fecha_fin)} · {m.semanas} sem.
                    </span>
                  </span>
                  {esActivo && (
                    <span className="hidden shrink-0 rounded-md bg-white/60 px-2 py-0.5 text-xs font-semibold sm:inline">
                      Actual
                    </span>
                  )}
                  <span
                    className={`shrink-0 text-xs transition ${abierto ? "rotate-180" : ""}`}
                    aria-hidden
                  >
                    ▼
                  </span>
                </button>

                {abierto && (
                  <div className="border-t border-black/10 bg-white/40 px-4 py-3 text-xs leading-relaxed">
                    {m.objetivo}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
