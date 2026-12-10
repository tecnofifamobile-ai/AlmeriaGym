
import {Puede} from '@/components/auth/PermisosProvider';
import Link from "next/link";
import { Suspense } from "react";

import { TarjetaConjunto } from "@/components/conjuntos/TarjetaConjunto";
import { FiltrosConjuntos } from "@/components/conjuntos/FiltrosConjuntos";
import { PanelResumenConjuntos } from "@/components/conjuntos/PanelResumenConjuntos";

import {
  calcularResumenConjuntos,
  filtrarConjuntos,
  ordenarConjuntos,
} from "@/lib/conjuntos/filtrarConjuntos";
import { parseDireccionOrden } from "@/lib/ordenacion";
import type { Via } from "@/lib/dominio";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { AppIcon } from "@/components/ui/AppIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{
    q?: string;
    via?: Via | "todos";
    valido?: "todos" | "valido" | "avisos";
    categoria?: string;
    modalidad?: string;
    dir?: string;
  }>;
}

function opcionesUnicas(
  conjuntos: Awaited<ReturnType<typeof ConjuntoRepository.listar>>,
  campo: "categoria" | "modalidad",
) {
  const map = new Map<string, string>();
  for (const c of conjuntos) {
    const item = campo === "categoria" ? c.categoria : c.modalidad;
    if (item) map.set(item.id, item.nombre);
  }
  return [...map.entries()]
    .map(([id, nombre]) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export default async function ConjuntosPage({ searchParams }: Props) {
  const params = await searchParams;
  const conjuntos = await ConjuntoRepository.listar();
  const resumen = calcularResumenConjuntos(conjuntos);

  const dir = parseDireccionOrden(params.dir);

  const filtrados = ordenarConjuntos(
    filtrarConjuntos(conjuntos, {
      busqueda: params.q,
      via: params.via ?? "todos",
      valido: params.valido ?? "todos",
      categoriaId: params.categoria,
      modalidadId: params.modalidad,
    }),
    "categoria",
    dir,
  );

  const categorias = opcionesUnicas(conjuntos, "categoria");
  const modalidades = opcionesUnicas(conjuntos, "modalidad");

  return (
    <div className="animate-panel-in space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Estructura competitiva"
        title="Conjuntos"
        icon="layers"
        description={`Temporada activa · ${resumen.total} conjunto${resumen.total !== 1 ? "s" : ""} formado${resumen.total !== 1 ? "s" : ""}.`}
        actions={(
          <Puede permiso="conjuntos.crear"><Link href="/conjuntos/nuevo" className="primary-action">
            <AppIcon name="plus" className="h-4 w-4" /> Nuevo conjunto
          </Link></Puede>
        )}
      />

      <PanelResumenConjuntos resumen={resumen} />

      <Suspense>
        <FiltrosConjuntos
          categorias={categorias}
          modalidades={modalidades}
          resultados={filtrados.length}
        />
      </Suspense>

      {conjuntos.length === 0 ? (
        <EmptyState icon="layers" title="Aún no hay conjuntos" description="Crea el primero con el formador y valida automáticamente su composición." />
      ) : filtrados.length === 0 ? (
        <EmptyState icon="search" title="Sin resultados" description="Ningún conjunto coincide con los filtros. Prueba a ampliar la búsqueda." />
      ) : (
        <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtrados.map(c=><TarjetaConjunto key={c.id} conjunto={c}/>)}
        </div>
      )}
    </div>
  );
}
