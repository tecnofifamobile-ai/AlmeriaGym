"use client";

import { ETIQUETAS_VIA } from "@/lib/dominio";
import type { ConjuntoDetallado } from "@/lib/dominio";

import { FadeIn } from "@/components/ui/FadeIn";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

interface Props {
  conjuntos: ConjuntoDetallado[];
  conjuntoId: string | null;
  onCambiar: (id: string | null) => void;
}

export function SelectorConjuntoPlanificacion({ conjuntos, conjuntoId, onCambiar }: Props) {
  const conjunto = conjuntos.find((c) => c.id === conjuntoId) ?? null;

  return (
    <div className="surface-card p-5">
      <p className="text-sm font-semibold text-slate-950">Ámbito de planificación</p>
      <p className="mt-0.5 text-xs text-slate-500">
        Calendario general del club o calendario competitivo de un conjunto concreto.
      </p>

      <div className="mt-4 min-w-0">
        <SegmentedControl
          value={conjuntoId ?? "club"}
          onChange={(id) => onCambiar(id === "club" ? null : id)}
          ariaLabel="Ámbito de planificación"
          options={[{ value: "club", label: "Todo el club" }, ...conjuntos.map((c) => ({ value: c.id, label: c.nombre }))]}
        />
      </div>

      {conjunto && (
        <FadeIn animationKey={conjunto.id} className="mt-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">{conjunto.nombre}</p>
            <p className="mt-1">
              {conjunto.modalidad?.nombre ?? "—"} · {conjunto.categoria?.nombre ?? "—"} ·{" "}
              {ETIQUETAS_VIA[conjunto.via]}
            </p>
            <p className="mt-2 text-slate-500">
              Solo se muestran competiciones de vía{" "}
              <strong>{conjunto.via === "base" ? "Base" : "Absoluto"}</strong> y mixtas.
            </p>
          </div>
        </FadeIn>
      )}
    </div>
  );
}
