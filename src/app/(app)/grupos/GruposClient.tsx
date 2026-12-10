"use client";
import {Puede} from '@/components/auth/PermisosProvider';


import Link from "next/link";
import { useMemo, useState } from "react";

import { AppIcon } from "@/components/ui/AppIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

type GrupoResumen = {
  id: string;
  nombre?: string | null;
  sede?: string | null;
  entrenador?: string | null;
  estado?: string | null;
  padre_id?: string | null;
  dias?: string[] | null;
  horarios?: Record<string, { hora_inicio?: string | null; hora_fin?: string | null }> | null;
  gimnastas?: Array<{ count?: number | null }> | null;
};

function estiloCategoria(nombre?: string | null) {
  const normalizado = (nombre || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (normalizado.includes("pretemporada")) {
    return { etiqueta: "Periodo especial", fondo: "radial-gradient(circle at top left, #fef3c7 0%, #fffbeb 25%, #fff 65%)", suave: "bg-amber-50 text-amber-700", icono: "clock" as const };
  }
  if (normalizado.includes("escuela")) {
    return { etiqueta: "Formación", fondo: "radial-gradient(circle at top left, #e0f2fe 0%, #f0f9ff 25%, #fff 65%)", suave: "bg-sky-50 text-sky-700", icono: "users" as const };
  }
  return { etiqueta: "Competición", fondo: "radial-gradient(circle at top left, #d1fae5 0%, #ecfdf5 25%, #fff 65%)", suave: "bg-emerald-50 text-emerald-700", icono: "trophy" as const };
}

function diasProgramados(grupo: GrupoResumen, subgrupos: GrupoResumen[]) {
  const dias = new Set<string>(grupo.dias || []);
  Object.keys(grupo.horarios || {}).forEach((dia) => dias.add(dia));
  subgrupos.forEach((subgrupo) => {
    (subgrupo.dias || []).forEach((dia) => dias.add(dia));
    Object.keys(subgrupo.horarios || {}).forEach((dia) => dias.add(dia));
  });
  const orden = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  return [...dias].sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
}

export function GruposClient({
  gruposTotales,
  subgruposPorPadreStr,
}: {
  gruposTotales: GrupoResumen[];
  subgruposPorPadreStr: string;
}) {
  const [filtroSede, setFiltroSede] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("activo");
  const [busqueda, setBusqueda] = useState("");
  const subgruposPorPadre = useMemo(
    () => new Map<string, GrupoResumen[]>(JSON.parse(subgruposPorPadreStr)),
    [subgruposPorPadreStr],
  );
  const sedes = useMemo(
    () => Array.from(new Set(gruposTotales.map((grupo) => grupo.sede).filter((sede): sede is string => Boolean(sede)))).sort(),
    [gruposTotales],
  );

  const grupos = useMemo(() => {
    let resultado = gruposTotales.filter((grupo) => !grupo.padre_id);
    if (filtroEstado === "activo") resultado = resultado.filter((grupo) => grupo.estado === "activo" || !grupo.estado);
    if (filtroEstado === "archivado") resultado = resultado.filter((grupo) => grupo.estado === "archivado");
    if (filtroSede) resultado = resultado.filter((grupo) => grupo.sede === filtroSede);
    const termino = busqueda.trim().toLocaleLowerCase("es");
    if (termino) {
      resultado = resultado.filter((grupo) =>
        grupo.nombre?.toLocaleLowerCase("es").includes(termino)
        || grupo.entrenador?.toLocaleLowerCase("es").includes(termino),
      );
    }
    return resultado;
  }, [busqueda, filtroEstado, filtroSede, gruposTotales]);

  return (
    <div className="animate-panel-in space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Organización deportiva"
        title="Grupos"
        icon="groups"
        description="Gestiona las categorías del club, sus grupos de entrenamiento, horarios y matrículas."
        actions={(
          <><Puede permiso="whatsapp.ver"><Link href="/grupos/whatsapp" className="secondary-action">WhatsApp</Link></Puede><Puede permiso="grupos.crear"><Link href="/grupos/nuevo" className="primary-action">
            <AppIcon name="plus" className="h-4 w-4" /> Crear grupo
          </Link></Puede></>
        )}
      />

      <section className="toolbar-card" aria-label="Filtros de grupos">
        <label className="relative w-full min-w-0 basis-full sm:min-w-60 sm:flex-1 sm:basis-auto">
          <span className="sr-only">Buscar grupo o entrenador</span>
          <AppIcon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Buscar categoría o entrenador…"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-10 pr-4 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
          />
        </label>
        <select aria-label="Sede" value={filtroSede} onChange={(event) => setFiltroSede(event.target.value)} className="min-h-11 min-w-44 rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-sm font-medium text-slate-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
          <option value="">Todas las sedes</option>
          {sedes.map((sede) => <option key={sede} value={sede}>{sede}</option>)}
        </select>
        <select aria-label="Estado del grupo" value={filtroEstado} onChange={(event) => setFiltroEstado(event.target.value)} className="min-h-11 min-w-40 rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-sm font-medium text-slate-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
          <option value="activo">Activos</option>
          <option value="archivado">Archivados</option>
          <option value="todos">Todos</option>
        </select>
      </section>

      {grupos.length === 0 ? (
        <EmptyState
          icon="groups"
          title="No hay categorías para mostrar"
          description={gruposTotales.length === 0 ? "Crea la primera categoría para empezar a organizar los entrenamientos." : "Cambia la búsqueda o los filtros para encontrar otras categorías."}
        />
      ) : (
        <section className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3" aria-label="Categorías de grupos">
          {grupos.map((grupo) => {
            const subgrupos = (subgruposPorPadre.get(grupo.id) || []).filter((subgrupo) => subgrupo.estado !== "archivado");
            const totalGimnastas = subgrupos.length
              ? subgrupos.reduce((total, subgrupo) => total + (subgrupo.gimnastas?.[0]?.count || 0), 0)
              : (grupo.gimnastas?.[0]?.count || 0);
            const dias = diasProgramados(grupo, subgrupos);
            const apariencia = estiloCategoria(grupo.nombre);
            return (
              <Link key={grupo.id} href={`/grupos/${grupo.id}`} className={`surface-card group resource-card flex min-w-0 flex-col overflow-hidden transition-colors duration-150 hover:border-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600`}>
                <div className="space-y-3 p-5" style={{ backgroundImage: apariencia.fondo }}>
                  <div className="flex items-center justify-between gap-3">
                    <span className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium ${apariencia.suave}`}>
                      <AppIcon name={apariencia.icono} className="h-4 w-4" /> {apariencia.etiqueta}
                    </span>
                    {grupo.estado === "archivado" ? <span className="text-xs text-slate-500">Archivado</span> : null}
                    <AppIcon name="chevron-right" className="ml-auto h-5 w-5 shrink-0 text-slate-400 transition group-hover:text-emerald-700" />
                  </div>
                  <h2 className="text-lg font-bold leading-snug tracking-tight text-[#071a33] sm:text-xl">{grupo.nombre}</h2>
                  <div className="space-y-2 text-sm font-normal text-slate-500">
                    <p className="flex items-start gap-2">
                      <AppIcon name="location" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      <span>{grupo.sede || "Sin sede asignada"}</span>
                    </p>
                    <p className="flex items-start gap-2">
                      <AppIcon name="user" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      <span>{grupo.entrenador || "Sin entrenador asignado"}</span>
                    </p>
                  </div>
                </div>
                <div className="mt-auto border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                  <dl className="grid grid-cols-3 divide-x divide-slate-200/70">
                    <div className="pr-2"><dt className="text-xs font-normal text-slate-500">Grupos</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-[#071a33]">{subgrupos.length || 1}</dd></div>
                    <div className="px-3"><dt className="text-xs font-normal text-slate-500">Gimnastas</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-[#071a33]">{totalGimnastas}</dd></div>
                    <div className="pl-3"><dt className="text-xs font-normal text-slate-500">Días activos</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-[#071a33]">{dias.length}</dd></div>
                  </dl>
                  <p className="mt-3 border-t border-slate-100 pt-3 text-xs font-normal leading-relaxed text-slate-500">
                    <span className="sr-only">Días de entrenamiento: </span>
                    {dias.length ? dias.map((dia) => dia.slice(0, 3)).join(" · ") : "Sin días programados"}
                  </p>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}
