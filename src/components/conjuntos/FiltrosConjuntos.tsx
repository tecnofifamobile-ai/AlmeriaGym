"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useOptimistic, useTransition } from "react";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { GlassInputGroup } from "@/components/ui/input-group-glass";
import { AppIcon } from '@/components/ui/AppIcon';
import type { Via } from "@/lib/dominio";
import { parseDireccionOrden, type DireccionOrden } from "@/lib/ordenacion";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";

interface Opcion {
  id: string;
  nombre: string;
}

interface Props {
  categorias: Opcion[];
  modalidades: Opcion[];
  resultados: number;
}

export function FiltrosConjuntos({ categorias, modalidades, resultados }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const urlVia = (params.get("via") ?? "todos") as Via | "todos";
  const urlValido = (params.get("valido") ?? "todos") as "todos" | "valido" | "avisos";
  const categoria = params.get("categoria") ?? "todos";
  const modalidad = params.get("modalidad") ?? "todos";
  const busqueda = params.get("q") ?? "";
  const dir = parseDireccionOrden(params.get("dir"));

  const [optimisticVia, setOptimisticVia] = useOptimistic(urlVia);
  const [optimisticValido, setOptimisticValido] = useOptimistic(urlValido);
  const [optimisticDir, setOptimisticDir] = useOptimistic(dir);

  const actualizar = useCallback(
    (clave: string, valor: string) => {
      const next = new URLSearchParams(params.toString());
      if (valor === "todos" || valor === "") {
        next.delete(clave);
      } else {
        next.set(clave, valor);
      }
      
      startTransition(() => {
        router.replace(`/conjuntos?${next.toString()}`, { scroll: false });
      });
    },
    [params, router],
  );

  const handleViaChange = (v: string) => {
    startTransition(() => {
      setOptimisticVia(v as Via | "todos");
      actualizar("via", v);
    });
  };

  const handleValidoChange = (v: string) => {
    startTransition(() => {
      setOptimisticValido(v as "todos" | "valido" | "avisos");
      actualizar("valido", v);
    });
  };

  const buscarDebounced = useDebouncedCallback(
    (valor: string) => actualizar("q", valor),
    300,
  );

  function cambiarOrdenCategoria(nuevaDir: DireccionOrden) {
    startTransition(() => {
      setOptimisticDir(nuevaDir);
      actualizar("dir", nuevaDir === "asc" ? "" : nuevaDir);
    });
  }

  return (
    <section aria-label="Buscar y filtrar conjuntos" className={`surface-card space-y-3 p-4 transition-opacity sm:px-5 ${isPending ? 'opacity-80' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800"><AppIcon name="filter" className="h-4 w-4" strokeWidth={1.7}/> Buscar y filtrar</p>
        <p className="text-xs text-slate-500 font-medium">
          {resultados} resultado{resultados !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_minmax(0,14rem)]">
        <GlassInputGroup label="Buscar conjunto" icon="search" containerClassName="col-span-2 w-full min-w-0 lg:col-span-1"
          type="search"
          placeholder="Buscar por código, gimnasta o categoría…"
          defaultValue={busqueda}
          onChange={(e) => buscarDebounced(e.target.value)}
        />

        <select
          aria-label="Filtrar por categoría"
          value={categoria}
          onChange={(e) => actualizar("categoria", e.target.value)}
          className="btn-interactive min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500"
        >
          <option value="todos">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por modalidad"
          value={modalidad}
          onChange={(e) => actualizar("modalidad", e.target.value)}
          className="btn-interactive min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500"
        >
          <option value="todos">Todas las modalidades</option>
          {modalidades.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 border-t border-slate-100 pt-3">
        <div className="w-max max-w-full shrink-0 space-y-1">
          <span className="block text-xs font-medium text-slate-600">
            Vía
          </span>
          <SegmentedControl
            value={optimisticVia}
            onChange={handleViaChange}
            ariaLabel="Filtrar por vía"
            size="sm"
            options={[
              { value: "todos", label: "Todas" },
              { value: "base", label: "Base" },
              { value: "absoluto", label: "Absoluto" },
            ]}
          />
        </div>

        <div className="w-max max-w-full shrink-0 space-y-1">
          <span className="block text-xs font-medium text-slate-600">
            Estado
          </span>
          <SegmentedControl
            value={optimisticValido}
            onChange={handleValidoChange}
            ariaLabel="Filtrar por estado de validación"
            size="sm"
            options={[
              { value: "todos", label: "Todos" },
              { value: "valido", label: "Válidos" },
              { value: "avisos", label: "Con avisos" },
            ]}
          />
        </div>

        <div className="w-max max-w-full shrink-0 space-y-1">
          <span className="block text-xs font-medium text-slate-600">
            Orden
          </span>
          <SegmentedControl
            value={optimisticDir}
            onChange={cambiarOrdenCategoria}
            ariaLabel="Ordenar por categoría"
            size="sm"
            options={[
              { value: "asc", label: "Absoluto primero" },
              { value: "desc", label: "Base primero" },
            ]}
          />
        </div>
      </div>
    </section>
  );
}
