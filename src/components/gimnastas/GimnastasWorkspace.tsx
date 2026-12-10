"use client";
import {Puede} from '@/components/auth/PermisosProvider';


import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";

import { CabeceraTablaGimnastas } from "@/components/gimnastas/CabeceraTablaGimnastas";
import { FiltrosGimnastas } from "@/components/gimnastas/FiltrosGimnastas";
import { GimnastaCard } from "@/components/gimnastas/GimnastaCard";
import { GimnastaRow } from "@/components/gimnastas/GimnastaRow";
import {
  ordenarGimnastas,
  type CampoOrdenGimnasta,
} from "@/lib/gimnastas/ordenarGimnastas";
import { siguienteDireccion, type DireccionOrden } from "@/lib/ordenacion";
import type { FiltroActivo, FiltroGenero, GimnastaResumen } from "@/types/gimnasta";
import { AppIcon } from "@/components/ui/AppIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

interface Props {
  gimnastas: GimnastaResumen[];
  anioCompeticion: number;
  initialBusqueda: string;
  initialActivo: FiltroActivo;
  initialGenero: FiltroGenero;
  initialOrden: CampoOrdenGimnasta;
  initialDir: DireccionOrden;
}

function normalizarBusqueda(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim();
}

function actualizarUrl(cambios: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);

  Object.entries(cambios).forEach(([clave, valor]) => {
    if (valor === null || valor === "") params.delete(clave);
    else params.set(clave, valor);
  });
  params.delete("page");

  const query = params.toString();
  window.history.replaceState(null, "", query ? `/gimnastas?${query}` : "/gimnastas");
}

export function GimnastasWorkspace({
  gimnastas,
  anioCompeticion,
  initialBusqueda,
  initialActivo,
  initialGenero,
  initialOrden,
  initialDir,
}: Props) {
  const [busqueda, setBusqueda] = useState(initialBusqueda);
  const [activo, setActivo] = useState(initialActivo);
  const [genero, setGenero] = useState(initialGenero);
  const [orden, setOrden] = useState(initialOrden);
  const [dir, setDir] = useState(initialDir);
  const busquedaDiferida = useDeferredValue(busqueda);

  const gimnastasVisibles = useMemo(() => {
    const termino = normalizarBusqueda(busquedaDiferida);
    const filtrados = gimnastas.filter((gimnasta) => {
      if (activo === "activos" && !gimnasta.activo) return false;
      if (activo === "inactivos" && gimnasta.activo) return false;
      if (genero !== "todos" && gimnasta.genero !== genero) return false;

      if (termino) {
        const texto = normalizarBusqueda(
          `${gimnasta.nombre} ${gimnasta.apellidos}`,
        );
        if (!texto.includes(termino)) return false;
      }

      return true;
    });

    return ordenarGimnastas(filtrados, orden, dir, anioCompeticion);
  }, [activo, anioCompeticion, busquedaDiferida, dir, genero, gimnastas, orden]);

  function cambiarBusqueda(valor: string) {
    setBusqueda(valor);
    actualizarUrl({ q: valor.trim() || null });
  }

  function cambiarActivo(valor: FiltroActivo) {
    setActivo(valor);
    actualizarUrl({ activo: valor === "activos" ? null : valor });
  }

  function cambiarGenero(valor: FiltroGenero) {
    setGenero(valor);
    actualizarUrl({ genero: valor === "todos" ? null : valor });
  }

  function cambiarOrden(campo: CampoOrdenGimnasta) {
    const siguienteDir = siguienteDireccion(orden, campo, dir);
    setOrden(campo);
    setDir(siguienteDir);
    actualizarUrl({
      orden: campo === "nombre" && siguienteDir === "asc" ? null : campo,
      dir: siguienteDir === "asc" ? null : siguienteDir,
    });
  }

  return (
    <div className="animate-panel-in space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Plantilla deportiva"
        title="Gimnastas"
        icon="users"
        description={<span aria-live="polite">{gimnastasVisibles.length} resultado{gimnastasVisibles.length !== 1 ? "s" : ""} en la plantilla actual.</span>}
        actions={(
          <Puede permiso="gimnastas.crear"><Link href="/gimnastas/nuevo" className="primary-action">
            <AppIcon name="plus" className="h-4 w-4" /> Nuevo gimnasta
          </Link></Puede>
        )}
      />

      <FiltrosGimnastas
        busqueda={busqueda}
        activo={activo}
        genero={genero}
        onBusquedaChange={cambiarBusqueda}
        onActivoChange={cambiarActivo}
        onGeneroChange={cambiarGenero}
      />

      <div className="surface-card overflow-hidden">
        {gimnastasVisibles.length === 0 ? (
          <EmptyState icon="search" title="Sin resultados" description="No hay gimnastas que coincidan con los filtros aplicados." />
        ) : (
          <>
            <div className="divide-y divide-slate-100 md:hidden">
              {gimnastasVisibles.map((gimnasta) => (
                <GimnastaCard
                  key={gimnasta.id}
                  gimnasta={gimnasta}
                  anioCompeticion={anioCompeticion}
                />
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="data-table w-full text-sm">
                <CabeceraTablaGimnastas
                  anioCompeticion={anioCompeticion}
                  orden={orden}
                  dir={dir}
                  onOrdenChange={cambiarOrden}
                />
                <tbody>
                  {gimnastasVisibles.map((gimnasta) => (
                    <GimnastaRow
                      key={gimnasta.id}
                      gimnasta={gimnasta}
                      anioCompeticion={anioCompeticion}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
