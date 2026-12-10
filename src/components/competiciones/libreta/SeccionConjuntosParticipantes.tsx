"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Puede } from '@/components/auth/PermisosProvider';

import {
  asignarConjuntoAction,
  quitarConjuntoAction,
} from "@/app/(app)/competiciones/[id]/actions";
import { GimnastaNombre } from "@/components/gimnastas/GimnastaNombre";
import { ETIQUETAS_VIA, type ConjuntoDetallado } from "@/lib/dominio";
import type { Competicion } from "@/types/competicion";

interface Props {
  competicion: Competicion;
  participantes: ConjuntoDetallado[];
  conjuntosDisponibles: ConjuntoDetallado[];
}

export function SeccionConjuntosParticipantes({
  competicion,
  participantes,
  conjuntosDisponibles,
}: Props) {
  const [conjuntoId, setConjuntoId] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const idsParticipantes = useMemo(
    () => new Set(participantes.map((p) => p.id)),
    [participantes],
  );

  const opciones = conjuntosDisponibles.filter((c) => !idsParticipantes.has(c.id));

  async function handleAsignar() {
    if (!conjuntoId) return;
    setError(null);
    setGuardando(true);
    const result = await asignarConjuntoAction(competicion.id, conjuntoId);
    setGuardando(false);
    if (result.ok) {
      window.location.reload();
    } else {
      setError(result.error);
    }
  }

  async function handleQuitar(id: string) {
    if (!confirm("¿Quitar este conjunto de la competición?")) return;
    setGuardando(true);
    const result = await quitarConjuntoAction(competicion.id, id);
    setGuardando(false);
    if (result.ok) window.location.reload();
    else alert(result.error);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="card-title">Conjuntos participantes</h2>
        <p className="mt-1 text-sm text-slate-500">
          Conjuntos del club inscritos en esta competición. Solo se muestran conjuntos compatibles
          con el nivel ({competicion.nivel}).
        </p>
      </div>

      {opciones.length > 0 && (
        <Puede permiso="competiciones.participantes"><div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="min-w-[200px] flex-1">
            <label htmlFor="conjunto-participante" className="mb-1.5 block text-sm font-medium text-slate-700">
              Añadir conjunto
            </label>
            <select
              id="conjunto-participante"
              value={conjuntoId}
              onChange={(e) => setConjuntoId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10"
            >
              <option value="">Seleccionar conjunto…</option>
              {opciones.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} · {ETIQUETAS_VIA[c.via]} · {c.categoria?.nombre ?? "—"}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleAsignar}
            disabled={!conjuntoId || guardando}
            className="primary-action disabled:opacity-50"
          >
            {guardando ? "Guardando…" : "Añadir"}
          </button>
        </div></Puede>
      )}

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      {participantes.length === 0 ? (
        <p className="text-sm text-slate-500">
          Aún no hay conjuntos asignados a esta competición.
        </p>
      ) : (
        <ul className="space-y-3">
          {participantes.map((conjunto) => (
            <li
              key={conjunto.id}
              className="settings-row p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/conjuntos/${conjunto.id}`}
                    className="text-base font-semibold text-slate-950 transition hover:text-slate-600"
                  >
                    {conjunto.nombre}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ETIQUETAS_VIA[conjunto.via]} · {conjunto.modalidad?.nombre ?? "—"} ·{" "}
                    {conjunto.categoria?.nombre ?? "—"}
                  </p>
                </div>
                <Puede permiso="competiciones.participantes"><button
                  type="button"
                  onClick={() => handleQuitar(conjunto.id)}
                  disabled={guardando}
                  className="secondary-action h-11 w-11 shrink-0 !p-0 text-red-600 disabled:opacity-50"
                  aria-label={`Quitar ${conjunto.nombre}`}
                >
                  ✕
                </button></Puede>
              </div>

              {conjunto.miembros.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3 border-t border-slate-100 pt-4">
                  {conjunto.miembros.map((m) => (
                    <li
                      key={m.gimnasta_id}
                      className="rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <GimnastaNombre
                        nombre={m.nombre}
                        apellidos={m.apellidos}
                        urlFoto={m.urlFoto}
                        urlFotoFull={m.urlFotoFull}
                        size="sm"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
