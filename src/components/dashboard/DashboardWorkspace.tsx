
import {Puede} from '@/components/auth/PermisosProvider';
import Link from "next/link";

import { DesgloseBarras } from "@/components/dashboard/DesgloseBarras";
import { GraficoApilado } from "@/components/dashboard/GraficoApilado";
import { GraficoBarrasVerticales } from "@/components/dashboard/GraficoBarrasVerticales";
import { TarjetaGrafico } from "@/components/dashboard/TarjetaGrafico";
import type { SegmentoDonut } from "@/components/dashboard/GraficoDonut";
import type { ResumenDashboard } from "@/lib/dashboard/resumenDashboard";
import { TEMPORADA_ACTIVA_LABEL } from "@/lib/temporada";
import { CentroAlertas, type Alerta } from "@/components/dashboard/CentroAlertas";
import { AppIcon } from "@/components/ui/AppIcon";
import { MetricCard } from "@/components/ui/MetricCard";
import { PageHeader } from "@/components/ui/PageHeader";

interface Props { resumen: ResumenDashboard; alertas?: Alerta[] }

const COLORES_CATEGORIA = ["#0ea5e9", "#6366f1", "#10b981", "#f59e0b", "#f43f5e", "#8b5cf6", "#14b8a6"];

function aSegmentosCategoria(items: ResumenDashboard["porCategoria"]): SegmentoDonut[] {
  return items.map((item, i) => ({ etiqueta: item.etiqueta, valor: item.valor, color: COLORES_CATEGORIA[i % COLORES_CATEGORIA.length] }));
}


const iconoUsuarios = <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
const iconoConjuntos = <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>;
const iconoCheck = <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const iconoAlerta = <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;

export function DashboardWorkspace({ resumen, alertas = [] }: Props) {
  const asignados = resumen.gimnastasActivos - resumen.gimnastasSinConjunto;
  const segmentosCategoria = aSegmentosCategoria(resumen.porCategoria);
  return (
    <div className="mx-auto w-full min-w-0 max-w-screen-2xl space-y-6 animate-panel-in">
      <PageHeader eyebrow={`Temporada ${TEMPORADA_ACTIVA_LABEL}`} title="Panel del club" icon="home" description={<><p className="max-w-lg text-pretty">Plantilla, conjuntos y tareas pendientes del club.</p><p className="mt-1 text-xs text-slate-500">Año deportivo <span className="font-medium text-slate-700">{resumen.anioCompeticion}</span></p></>} actions={<><Link href="/asistencia" className="primary-action"><AppIcon name="clipboard" className="h-4 w-4" /> Pasar lista</Link><Puede permiso="gimnastas.crear"><Link href="/gimnastas/nuevo" className="secondary-action"><AppIcon name="plus" className="h-4 w-4" /> Gimnasta</Link></Puede></>} />
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <section className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4">
            <MetricCard label="Gimnastas activos" value={resumen.gimnastasActivos} tone="text-slate-900" detail={resumen.gimnastasInactivos > 0 ? `${resumen.gimnastasInactivos} ${resumen.gimnastasInactivos === 1 ? "gimnasta inactivo" : "gimnastas inactivos"}` : undefined} icon={iconoUsuarios} />
            <MetricCard label="Conjuntos" value={resumen.conjuntos.total} tone="text-indigo-600" detail={`${resumen.conjuntos.gimnastasAsignados} gimnastas en conjunto`} icon={iconoConjuntos} />
            <MetricCard label="Válidos" value={resumen.conjuntos.validos} tone="text-emerald-600" detail={resumen.conjuntos.conAvisos > 0 ? `${resumen.conjuntos.conAvisos} avisos` : "Sin avisos"} icon={iconoCheck} />
            <MetricCard label="Sin conjunto" value={resumen.gimnastasSinConjunto} tone={resumen.gimnastasSinConjunto > 0 ? "text-amber-500" : "text-slate-900"} detail="Disponibles para formar conjunto" icon={iconoAlerta} />
          </section>
          <section className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-stretch">
            <TarjetaGrafico titulo="Reparto por categoría" segmentos={segmentosCategoria} etiquetaCentro={String(resumen.conjuntos.total)} subetiquetaCentro="conjuntos" tamanoDonut={240} />
            <div className="surface-card flex h-full min-w-0 flex-col overflow-hidden p-5 sm:p-6">
              <h3 className="card-title">Distribución del club</h3>
              <div className="mt-6 flex flex-1 flex-col justify-center space-y-6">
                <GraficoApilado titulo="Asignación de plantilla" segmentos={[{ etiqueta: "En conjunto", valor: asignados, color: "#10b981" }, { etiqueta: "Sin conjunto", valor: resumen.gimnastasSinConjunto, color: "#f59e0b" }]} />
                <GraficoApilado titulo="Estado de conjuntos" segmentos={[{ etiqueta: "Válidos", valor: resumen.conjuntos.validos, color: "#22c55e" }, { etiqueta: "Con avisos", valor: resumen.conjuntos.conAvisos, color: "#f59e0b" }]} />
                <GraficoApilado titulo="Vía de competición" segmentos={[{ etiqueta: "Vía Base", valor: resumen.conjuntos.viaBase, color: "#38bdf8" }, { etiqueta: "Vía Absoluto", valor: resumen.conjuntos.viaAbsoluto, color: "#6366f1" }]} />
              </div>
            </div>
          </section>
          <section className="grid min-w-0 gap-6 lg:grid-cols-2">
            <DesgloseBarras titulo="Reparto por género" items={[{ id: "M", etiqueta: "Masculinos", valor: resumen.gimnastasMasculinos }, { id: "F", etiqueta: "Femeninos", valor: resumen.gimnastasFemeninos }]} vacio="No hay gimnastas activos." multicolor grosor="grueso" />
            <DesgloseBarras titulo="Conjuntos por modalidad" items={resumen.porModalidad} vacio="Aún no hay conjuntos formados." tonoBarra="bg-violet-500" grosor="grueso" />
          </section>
          <GraficoBarrasVerticales titulo="Edad deportiva (activos)" items={resumen.porEdad} vacio="No hay gimnastas activos en la plantilla." />
        </div>
        <div className="min-w-0 space-y-6 xl:col-span-1">
          <CentroAlertas alertas={alertas} />
          {resumen.conjuntosConAvisos.length > 0 ? <section className="surface-card min-w-0 overflow-hidden bg-gradient-to-br from-amber-50/60 to-white p-5 sm:p-6">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">{iconoAlerta}</div><h2 className="text-sm font-medium tracking-[0.03em] text-amber-950">Avisos en Conjuntos ({resumen.conjuntosConAvisos.length})</h2></div>
            <ul className="mt-5 space-y-3">{resumen.conjuntosConAvisos.map((c) => <li key={c.id} className="rounded-xl border border-amber-200/80 bg-white p-4 transition-colors hover:border-amber-400"><Link href={`/conjuntos/${c.id}`} className="font-medium text-slate-900 transition-colors hover:text-amber-600">{c.nombre}</Link>{c.errores.length > 0 ? <ul className="mt-3 space-y-1.5 text-xs font-normal text-amber-800">{c.errores.map((e) => <li key={e} className="flex items-start gap-2 rounded-lg bg-amber-50/80 p-2"><span className="mt-0.5 text-amber-500">•</span><span>{e}</span></li>)}</ul> : null}</li>)}</ul>
          </section> : null}
        </div>
      </div>
    </div>
  );
}
