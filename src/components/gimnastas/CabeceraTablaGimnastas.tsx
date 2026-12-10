"use client";

import { ColumnaOrdenable } from "@/components/ui/ColumnaOrdenable";
import type { CampoOrdenGimnasta } from "@/lib/gimnastas/ordenarGimnastas";

interface Props {
  anioCompeticion: number;
  orden: CampoOrdenGimnasta;
  dir: "asc" | "desc";
  onOrdenChange: (campo: CampoOrdenGimnasta) => void;
}

export function CabeceraTablaGimnastas({
  anioCompeticion,
  orden,
  dir,
  onOrdenChange,
}: Props) {
  return (
    <thead>
      <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold tracking-[0.03em]">
        <th className="py-3 pl-6 pr-3 text-left">
          <ColumnaOrdenable
            label="Nombre"
            campo="nombre"
            ordenActual={orden}
            dirActual={dir}
            onOrdenar={onOrdenChange}
          />
        </th>
        <th className="px-3 py-3 text-center">
          <ColumnaOrdenable
            label={`Edad (${anioCompeticion})`}
            campo="edad"
            ordenActual={orden}
            dirActual={dir}
            onOrdenar={onOrdenChange}
            align="center"
          />
        </th>
        <th className="px-3 py-3 text-left">
          <ColumnaOrdenable
            label="Género"
            campo="genero"
            ordenActual={orden}
            dirActual={dir}
            onOrdenar={onOrdenChange}
          />
        </th>
        <th className="px-3 py-3 text-left">
          <ColumnaOrdenable
            label="Rol"
            campo="rol"
            ordenActual={orden}
            dirActual={dir}
            onOrdenar={onOrdenChange}
          />
        </th>
        <th className="px-3 py-3 text-left">
          <ColumnaOrdenable
            label="Estado"
            campo="estado"
            ordenActual={orden}
            dirActual={dir}
            onOrdenar={onOrdenChange}
          />
        </th>
        <th className="px-3 py-3 text-left">
          <ColumnaOrdenable
            label="Matrícula"
            campo="matricula"
            ordenActual={orden}
            dirActual={dir}
            onOrdenar={onOrdenChange}
          />
        </th>
        <th className="px-3 py-3 pr-6 text-right text-slate-500">Acciones</th>
      </tr>
    </thead>
  );
}
