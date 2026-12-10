"use client";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { FiltroActivo, FiltroGenero } from "@/types/gimnasta";
import { GlassInputGroup } from "@/components/ui/input-group-glass";

interface Props {
  busqueda: string;
  activo: FiltroActivo;
  genero: FiltroGenero;
  onBusquedaChange: (valor: string) => void;
  onActivoChange: (valor: FiltroActivo) => void;
  onGeneroChange: (valor: FiltroGenero) => void;
}

export function FiltrosGimnastas({
  busqueda,
  activo,
  genero,
  onBusquedaChange,
  onActivoChange,
  onGeneroChange,
}: Props) {
  return (
    <div className="toolbar-card">
        <GlassInputGroup label="Buscar gimnasta" icon="search" containerClassName="w-full min-w-0 basis-full sm:w-auto sm:min-w-60 sm:flex-1 sm:basis-auto"
          type="search"
          placeholder="Buscar por nombre o apellidos…"
          value={busqueda}
          onChange={(event) => onBusquedaChange(event.target.value)}
        />

      <SegmentedControl
        value={activo}
        onChange={(valor) => onActivoChange(valor as FiltroActivo)}
        ariaLabel="Filtrar por estado"
        className="w-full sm:w-auto"
        options={[
          { value: "activos", label: "Activos" },
          { value: "inactivos", label: "Inactivos" },
          { value: "todos", label: "Todos" },
        ]}
      />

      <SegmentedControl
        value={genero}
        onChange={(valor) => onGeneroChange(valor as FiltroGenero)}
        ariaLabel="Filtrar por género"
        className="w-full sm:w-auto"
        options={[
          { value: "todos", label: "Todos" },
          { value: "M", label: "Masculino" },
          { value: "F", label: "Femenino" },
        ]}
      />
    </div>
  );
}
