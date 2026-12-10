"use client";

import type { GimnastaResumen } from "@/types/gimnasta";
import { calcularEdad } from "@/lib/validacion";
import { GimnastaAcciones } from "./GimnastaAcciones";
import { GimnastaNombre } from "./GimnastaNombre";
import { BadgeGenero } from "./BadgeGenero";
import { BadgeRol } from "./BadgeRol";

export function GimnastaCard({
  gimnasta,
  anioCompeticion,
}: {
  gimnasta: GimnastaResumen;
  anioCompeticion: number;
}) {
  return (
    <article className="border-b border-slate-100 bg-white p-4 transition-colors last:border-b-0 hover:bg-emerald-50/30">
      <div className="flex items-center justify-between gap-3">
        <GimnastaNombre
          gimnastaId={gimnasta.id}
          nombre={gimnasta.nombre}
          apellidos={gimnasta.apellidos}
          urlFoto={gimnasta.urlFoto}
          urlFotoFull={gimnasta.urlFotoFull}
          size="md"
          className="min-w-0 flex-1"
          textoClassName="min-w-0 [overflow-wrap:anywhere] font-semibold text-slate-950"
        />
        <GimnastaAcciones
          id={gimnasta.id}
          nombre={gimnasta.nombre}
          apellidos={gimnasta.apellidos}
          activo={gimnasta.activo}
          compacto
        />
      </div>

      {gimnasta.matricula_realizada && (
        <div className="mt-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Matrícula realizada
          </span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-600">
          {calcularEdad(gimnasta.fecha_nacimiento, anioCompeticion)} años
        </span>
        <BadgeGenero genero={gimnasta.genero} />
        {gimnasta.rol_preferido ? (
          <BadgeRol rol={gimnasta.rol_preferido} />
        ) : (
          <span className="text-xs text-slate-400">Sin rol</span>
        )}
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            gimnasta.activo
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-slate-200 bg-slate-100 text-slate-500"
          }`}
        >
          {gimnasta.activo ? "Activo" : "Inactivo"}
        </span>
      </div>
    </article>
  );
}
