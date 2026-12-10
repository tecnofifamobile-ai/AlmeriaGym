"use client";

import type { GimnastaResumen } from "@/types/gimnasta";
import { calcularEdad } from "@/lib/validacion";
import { GimnastaAcciones } from "./GimnastaAcciones";
import { GimnastaNombre } from "./GimnastaNombre";
import { BadgeGenero } from "./BadgeGenero";
import { BadgeRol } from "./BadgeRol";

export function GimnastaRow({
  gimnasta,
  anioCompeticion,
}: {
  gimnasta: GimnastaResumen;
  anioCompeticion: number;
}) {
  return (
    <tr className="data-row gimnasta-row border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50">
      <td className="py-2 pl-6 pr-3">
        <GimnastaNombre
          gimnastaId={gimnasta.id}
          nombre={gimnasta.nombre}
          apellidos={gimnasta.apellidos}
          urlFoto={gimnasta.urlFoto}
          urlFotoFull={gimnasta.urlFotoFull}
          size="md"
          className="whitespace-nowrap"
          textoClassName="font-semibold text-slate-950"
        />
      </td>
      <td className="px-3 py-2 text-center text-sm text-slate-700">
        {calcularEdad(gimnasta.fecha_nacimiento, anioCompeticion)} años
      </td>
      <td className="px-3 py-2">
        <BadgeGenero genero={gimnasta.genero} />
      </td>
      <td className="px-3 py-2">
        {gimnasta.rol_preferido ? (
          <BadgeRol rol={gimnasta.rol_preferido} />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )}
      </td>
      <td className="px-3 py-2">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            gimnasta.activo
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-slate-200 bg-slate-100 text-slate-500"
          }`}
        >
          {gimnasta.activo ? "Activo" : "Inactivo"}
        </span>
      </td>
      <td className="px-3 py-2">
        {gimnasta.matricula_realizada ? (
          <svg className="h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="h-5 w-5 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
      </td>
      <td className="px-3 py-2 pr-6 text-right">
        <div className="flex items-center justify-end">
          <GimnastaAcciones
            id={gimnasta.id}
            nombre={gimnasta.nombre}
            apellidos={gimnasta.apellidos}
            activo={gimnasta.activo}
          />
        </div>
      </td>
    </tr>
  );
}
