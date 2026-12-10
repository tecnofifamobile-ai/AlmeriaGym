"use client";

import { useState } from "react";

import {
  eliminarGrupoTarifaAction,
} from "@/app/(app)/conjuntos/[id]/tarifa/actions";
import { IconoExcel, IconoPdf } from "@/components/conjuntos/IconosTarifa";
import { PortalCapa } from "@/components/ui/PortalCapa";
import { getPruebasTarifa, PRUEBA_LABEL } from "@/lib/tarifasPruebas";
import type { PruebaTarifa, TarifaConUrls } from "@/repositories/TarifaRepository";

interface Props {
  conjuntoId: string;
  via: "base" | "absoluto";
  categoriaId: string;
  tarifas: TarifaConUrls[];
}

interface GrupoCompeticion {
  campeonato: string;
  entrenador: string;
  items: TarifaConUrls[];
}

interface ConfirmarEliminarProps {
  grupo: GrupoCompeticion;
  eliminando: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}

function ConfirmarEliminarCompeticion({
  grupo,
  eliminando,
  onCancelar,
  onConfirmar,
}: ConfirmarEliminarProps) {
  const numArchivos = grupo.items.length * 2;

  return (
    <PortalCapa>
    <div
      className="modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirmar-eliminar-titulo"
      onClick={onCancelar}
    >
      <div
        className="glass-panel w-full max-w-md rounded-2xl border border-slate-200 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id="confirmar-eliminar-titulo"
          className="text-lg font-semibold text-slate-950"
        >
          ¿Eliminar esta competición?
        </h3>
        <p className="mt-2 text-sm font-medium text-slate-800">{grupo.campeonato}</p>
        <p className="text-xs text-slate-500">
          <span className="font-semibold text-slate-600">Entrenador Adjunto:</span>{" "}
          {grupo.entrenador}
        </p>

        <ul className="mt-4 space-y-2 text-sm text-slate-600">
          <li>• Se borrarán todos los archivos Excel y PDF asociados a esta competición.</li>
          <li>
            • Se eliminarán {grupo.items.length} registro
            {grupo.items.length !== 1 ? "s" : ""} de tarifa
            {numArchivos > 0 ? ` (${numArchivos} archivos en total)` : ""} de la plataforma.
          </li>
          <li>• Los datos se eliminarán también de la base de datos y del almacenamiento.</li>
          <li>• Esta acción no se puede deshacer.</li>
        </ul>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancelar}
            disabled={eliminando}
            className="secondary-action disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            disabled={eliminando}
            className="min-h-10 cursor-pointer rounded-md bg-[#D92D20] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#b82419] disabled:opacity-50"
          >
            {eliminando ? "Eliminando…" : "Eliminar competición"}
          </button>
        </div>
      </div>
    </div>
    </PortalCapa>
  );
}

export function ListaTarifasConjunto({
  conjuntoId,
  via,
  categoriaId,
  tarifas,
}: Props) {
  const pruebas = getPruebasTarifa(via, categoriaId);
  const [grupoAEliminar, setGrupoAEliminar] = useState<GrupoCompeticion | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const grupos: GrupoCompeticion[] = (() => {
    const map = new Map<string, GrupoCompeticion>();
    for (const t of tarifas) {
      const key = `${t.nombre_campeonato}__${t.entrenador}`;
      if (!map.has(key)) {
        map.set(key, { campeonato: t.nombre_campeonato, entrenador: t.entrenador, items: [] });
      }
      map.get(key)!.items.push(t);
    }
    return Array.from(map.values());
  })();

  if (grupos.length === 0) return null;

  async function confirmarEliminarGrupo() {
    if (!grupoAEliminar) return;
    setEliminando(true);
    const ids = grupoAEliminar.items.map((t) => t.id);
    const result = await eliminarGrupoTarifaAction(conjuntoId, ids);
    setEliminando(false);

    if (result.ok) {
      setGrupoAEliminar(null);
      window.location.reload();
    } else {
      alert(result.error ?? "Error al eliminar la competición.");
    }
  }

  return (
    <>
      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
        {grupos.map(({ campeonato, entrenador, items }) => (
          <div
            key={`${campeonato}__${entrenador}`}
            className="rounded-xl border border-slate-100 bg-slate-50 p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 pr-2">
                <p className="text-sm font-semibold leading-tight text-slate-900">{campeonato}</p>
                <p className="mt-0.5 text-xs leading-tight text-slate-500">
                  <span className="font-semibold text-slate-600">Entrenador Adjunto:</span>{" "}
                  {entrenador}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGrupoAEliminar({ campeonato, entrenador, items })}
                className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#E03A2F] text-white shadow-sm transition hover:bg-[#C93228]"
                title="Eliminar competición"
                aria-label={`Eliminar competición ${campeonato}`}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <ul className="mt-2.5 space-y-1.5">
              {pruebas.map((prueba: PruebaTarifa) => {
                const tarifa = items.find((t) => t.prueba === prueba);
                const tieneArchivos = Boolean(tarifa?.urlExcel && tarifa?.urlPdf);

                return (
                  <li
                    key={prueba}
                    className={`flex items-center gap-2 rounded-lg bg-white px-3 ${
                      tieneArchivos ? "py-3" : "py-2"
                    }`}
                  >
                    <span className="w-20 shrink-0 text-xs font-semibold text-slate-600">
                      {PRUEBA_LABEL[prueba]}
                    </span>

                    <div className="ml-auto flex shrink-0 items-center gap-2">
                      {tieneArchivos && tarifa ? (
                        <>
                          <a
                            href={tarifa.urlExcel!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 min-w-[4.75rem] -translate-x-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                          >
                            <IconoExcel size={13} igualarPdf />
                            Excel
                          </a>
                          <a
                            href={tarifa.urlPdf!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 min-w-[4.75rem] items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                          >
                            <IconoPdf size={13} />
                            PDF
                          </a>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Pendiente</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {grupoAEliminar && (
        <ConfirmarEliminarCompeticion
          grupo={grupoAEliminar}
          eliminando={eliminando}
          onCancelar={() => !eliminando && setGrupoAEliminar(null)}
          onConfirmar={confirmarEliminarGrupo}
        />
      )}
    </>
  );
}
