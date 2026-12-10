"use client";

import type { CampoOrdenGimnasta } from "@/lib/gimnastas/ordenarGimnastas";

interface Props {
  label: string;
  campo: CampoOrdenGimnasta;
  ordenActual: CampoOrdenGimnasta;
  dirActual: "asc" | "desc";
  onOrdenar: (campo: CampoOrdenGimnasta) => void;
  align?: "left" | "center" | "right";
  className?: string;
}

export function ColumnaOrdenable({
  label,
  campo,
  ordenActual,
  dirActual,
  onOrdenar,
  align = "left",
  className = "",
}: Props) {
  const activo = ordenActual === campo;

  const alineacion =
    align === "center" ? "justify-center" : align === "right" ? "justify-end" : "justify-start";

  return (
    <button
      type="button"
      onClick={() => onOrdenar(campo)}
      className={`inline-flex w-full cursor-pointer items-center gap-1 transition hover:text-slate-950 ${alineacion} ${
        activo ? "text-slate-950" : "text-slate-500"
      } ${className}`}
    >
      <span>{label}</span>
      <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {activo ? (
          <path d={dirActual === "asc" ? "M8 13V3m-4 4 4-4 4 4" : "M8 3v10m-4-4 4 4 4-4"} />
        ) : (
          <path d="M8 2v12M5 5l3-3 3 3M5 11l3 3 3-3" />
        )}
      </svg>
    </button>
  );
}
