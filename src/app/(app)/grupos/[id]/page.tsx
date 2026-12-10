
import {Puede,PuedeAlguno} from '@/components/auth/PermisosProvider';
import { obtenerAcceso } from '@/lib/autorizacion/server';
import { puede } from '@/lib/autorizacion/permisos';

import Link from "next/link";
import { notFound } from "next/navigation";
import { GrupoRepository } from "@/repositories/GrupoRepository";
import { GimnastaRepository, resolverUrlsAvatarGimnastas } from "@/repositories/GimnastaRepository";
import { FormAsignarGimnasta } from "./FormAsignarGimnasta";
import { BotonConfiguracionAsignacion } from "./BotonConfiguracionAsignacion";
import { BotonConfiguracionGrupo } from "./BotonConfiguracionGrupo";
import { BotonExportarExcel } from "./BotonExportarExcel";
import { ResumenGrupo } from "@/components/grupos/ResumenGrupo";
import { DescargarExpedienteGrupo } from "@/components/grupos/DescargarExpedienteGrupo";
import { GimnastaAvatar } from "@/components/gimnastas/GimnastaAvatar";
import { EnlaceFichaAlumno } from "@/components/gimnastas/EnlaceFichaAlumno";
import { AppIcon } from "@/components/ui/AppIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { compararGimnastasPorNombre } from "@/lib/asistencia/controlListados";
import type { GimnastaConFoto } from "@/types/gimnasta";
import styles from "./GrupoCabecera.module.css";
import { fechaLocalClub } from "@/lib/grupos/cambiosHorario";
import type { Horarios } from "@/components/ui/SelectorHorarioDias";

type HorarioDia = { hora_inicio?: string; hora_fin?: string };
type HorariosGrupo = Record<string, HorarioDia>;

type AsignacionGrupoPagina = {
  id: string;
  gimnasta_id: string;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  horarios?: HorariosGrupo | null;
  no_asiste_octubre_2026?: boolean;
  observaciones_cobro?: Record<string, string>;
  gimnasta?: GimnastaConFoto | null;
};

type GrupoPagina = {
  id: string;
  nombre: string;
  sede?: string | null;
  entrenador?: string | null;
  telefono_contacto?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  dias?: string[] | null;
  estado?: string | null;
  horarios?: HorariosGrupo | null;
  padre_id?: string | null;
  padre?: Pick<GrupoPagina, "id" | "nombre"> | Array<Pick<GrupoPagina, "id" | "nombre">> | null;
  gimnastas?: AsignacionGrupoPagina[] | null;
};

export const dynamic = "force-dynamic";

export default async function DetalleGrupoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ exportar?: string; fecha?: string; mes?: string }> }) {
  const [{ id }, filtros, acceso] = await Promise.all([params, searchParams, obtenerAcceso()]);
  const puedeMatricular = puede(acceso, 'grupos.matriculas');
  const modificacionesIniciales = filtros.exportar === "modificaciones" ? {
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(filtros.fecha ?? "") ? filtros.fecha : undefined,
    mes: /^\d{4}-(0[1-9]|1[0-2])$/.test(filtros.mes ?? "") ? filtros.mes : undefined,
  } : undefined;
  const [grupo, subgrupos] = await Promise.all([
    GrupoRepository.obtenerPorId(id) as Promise<GrupoPagina | null>,
    GrupoRepository.listarSubgruposConGimnastas(id) as Promise<GrupoPagina[]>,
  ]);

    if (!grupo) {
    notFound();
  }

  const esContenedor = subgrupos.length > 0;
  const [destinosHorario, cambiosHorario] = esContenedor ? [[], []] : await Promise.all([
    GrupoRepository.listarDestinosHorario(), GrupoRepository.listarCambiosHorario(),
  ]);
  const esGrupoPadre = !grupo.padre_id;

  const asignacionesCobro = esContenedor
    ? subgrupos.flatMap(subgrupo => subgrupo.gimnastas ?? [])
    : (grupo.gimnastas ?? []);
  const gimnastasCobro = [...new Map(
    asignacionesCobro
      .filter(asignacion => asignacion.gimnasta_id && asignacion.gimnasta)
      .map(asignacion => [
        asignacion.gimnasta_id,
        {
          id: asignacion.gimnasta_id,
          nombre: `${asignacion.gimnasta?.apellidos || ""}, ${asignacion.gimnasta?.nombre || ""}`
            .replace(/^,\s*/, "")
            .trim(),
        },
      ]),
  ).values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  const padreRelacionado = Array.isArray(grupo.padre) ? grupo.padre[0] : grupo.padre;
  grupo.padre = padreRelacionado ?? null;
  const diasGrupo = Array.isArray(grupo.dias) ? grupo.dias : [];
  const detallesGrupo = [
    grupo.sede,
    diasGrupo.length
      ? new Intl.ListFormat("es", { style: "long", type: "conjunction" }).format(diasGrupo)
      : null,
  ].filter((detalle): detalle is string => Boolean(detalle && detalle.trim()));

  let subgruposHermanos: GrupoPagina[] = [];
  let todosGimnastas: Awaited<ReturnType<typeof GimnastaRepository.listar>> = [];

  if (!esContenedor) {
    const promesaFotos = resolverUrlsAvatarGimnastas(
      (grupo.gimnastas ?? []).flatMap(asig => asig.gimnasta?.ruta_foto ? [asig.gimnasta.ruta_foto] : []),
    ).then(urls => {
      for (const asig of grupo.gimnastas ?? []) {
        if (asig.gimnasta?.ruta_foto) asig.gimnasta.urlFoto = urls.get(asig.gimnasta.ruta_foto) ?? null;
      }
    });

    const [hermanos, gimnastas] = await Promise.all([
      puedeMatricular && grupo.padre_id
        ? GrupoRepository.listarSubgruposConGimnastas(grupo.padre_id) as Promise<GrupoPagina[]>
        : Promise.resolve([]),
      puedeMatricular ? GimnastaRepository.listar({ activo: true }) : Promise.resolve([]),
      promesaFotos,
    ]);
    subgruposHermanos = hermanos;
    todosGimnastas = gimnastas;
  }

  // Filtramos los que ya estn en el grupo para no repetirlos
  const gimnastasAsignadosIds = new Set(
    grupo.padre_id
      ? subgruposHermanos.flatMap((subgrupo) =>
          (subgrupo.gimnastas ?? []).map((asignacion) => asignacion.gimnasta_id),
        )
      : grupo.gimnastas?.map((asignacion) => asignacion.gimnasta_id),
  );
  const gimnastasDisponibles = todosGimnastas.filter((g) => !gimnastasAsignadosIds.has(g.id));
  const asignacionesOrdenadas = [...(grupo.gimnastas ?? [])].sort((a, b) =>
    compararGimnastasPorNombre(a.gimnasta ?? {}, b.gimnasta ?? {}),
  );

  return (
    <div className="animate-panel-in space-y-6 sm:space-y-8">
      <PageHeader
        backHref={grupo.padre_id ? `/grupos/${grupo.padre_id}` : "/grupos"}
        eyebrow={esContenedor ? "Categoría de entrenamiento" : "Grupo operativo"}
        title={grupo.nombre}
        icon={esContenedor ? "groups" : "users"}
        description={(
          <span className="flex flex-col items-start gap-1">
            {detallesGrupo.length ? detallesGrupo.map((detalle) => <span key={detalle} className="text-sm font-normal">{detalle}</span>) : <span>Sin metadatos adicionales</span>}
            {grupo.estado === "archivado" ? <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-700 ring-1 ring-amber-200">Archivado</span> : null}
          </span>
        )}
        actions={(
          <div className={styles.acciones}>
            <Puede permiso="grupos.exportar"><DescargarExpedienteGrupo id={grupo.id} nombre={grupo.nombre} /></Puede>
            <Puede permiso="grupos.editar"><BotonConfiguracionGrupo grupoId={grupo.id} grupo={grupo} /></Puede>
            {esGrupoPadre ? <PuedeAlguno permisos={["asistencia.exportar","cobros.exportar","cobros.preparar","cobros.confirmar"]}><BotonExportarExcel grupoId={grupo.id} grupo={grupo} gimnastasCobro={gimnastasCobro} modificacionesIniciales={modificacionesIniciales} /></PuedeAlguno> : null}
          </div>
        )}
      />

      
      {/* Subgrupos */}
      {esContenedor ? <section className="surface-card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="card-title">Grupos de entrenamiento</h2>
            <p className="card-description">{subgrupos.length} {subgrupos.length === 1 ? "grupo" : "grupos"} en esta categoría</p>
          </div>
          <Puede permiso="grupos.crear"><Link href={`/grupos/nuevo?padre_id=${grupo.id}`} className="secondary-action">
            <AppIcon name="plus" className="h-4 w-4" /> Añadir grupo
          </Link></Puede>
        </div>
        
        {subgrupos.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {subgrupos.map((sub) => (
              <Link
                key={sub.id}
                href={`/grupos/${sub.id}`}
                className="resource-card group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/30"
              >
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-[#071a33] group-hover:text-emerald-700">{sub.nombre}</h3>
                  <p className="card-description">{[...new Set(sub.dias ?? [])].join(", ") || "Sin días definidos"}</p>
                  <p className="mt-2 text-xs font-medium text-emerald-700">{sub.gimnastas?.length || 0} gimnastas</p>
                </div>
                <AppIcon name="chevron-right" className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-emerald-700" />
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState icon="groups" title="No hay grupos creados" description="Añade el primer grupo operativo dentro de esta categoría." />
        )}
      </section> : null}

      {esContenedor ? null : <div className={`grid grid-cols-1 gap-6 ${puedeMatricular ? "xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]" : ""}`}>
        {/* Lista de Gimnastas Asignados */}
        <div className="min-w-0 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="card-title">Gimnastas del grupo</h2>
            <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-sm font-semibold">
              {grupo.gimnastas?.length || 0}
            </span>
          </div>
          
          {grupo.gimnastas?.length === 0 ? (
            <EmptyState icon="users" title="No hay gimnastas en este grupo" description={puedeMatricular ? "Usa el formulario lateral para añadir la primera matrícula." : "Todavía no hay alumnos matriculados."} />
          ) : (
            <div className="surface-card overflow-hidden">
              <ul className="divide-y divide-slate-100">
                {asignacionesOrdenadas.map((asignacion) => (
                  <li key={asignacion.id} className="data-row flex items-center justify-between gap-3 px-4 py-4 transition-colors hover:bg-slate-50 sm:px-5">
                    <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                      <GimnastaAvatar
                        nombre={asignacion.gimnasta?.nombre ?? ""}
                        apellidos={asignacion.gimnasta?.apellidos ?? ""}
                        urlFoto={asignacion.gimnasta?.urlFoto}
                        size="lg"
                        preview={false}
                      />
                      
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-snug text-[#071a33] sm:text-base">
                          <EnlaceFichaAlumno id={asignacion.gimnasta_id}>{asignacion.gimnasta?.nombre} {asignacion.gimnasta?.apellidos}</EnlaceFichaAlumno>
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          {asignacion.gimnasta?.activo === false ? (
                            <span className="inline-flex shrink-0 items-center rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-300 sm:text-xs">
                              Inactiva · última matrícula
                            </span>
                          ) : null}
                          <span className="inline-flex max-w-full items-center whitespace-normal rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/15 sm:text-xs">
                            {(() => {
                              const horarios = asignacion.horarios && Object.keys(asignacion.horarios).length
                                ? asignacion.horarios
                                : grupo.horarios;
                              if (horarios) {
                                const keys = Object.keys(horarios);
                                if (keys.length === 0) return "Sin horario";
                                
                                const timesByDay: Record<string, string[]> = {};
                                for (const day of keys) {
                                  const inicio = horarios[day]?.hora_inicio?.slice(0, 5);
                                  const fin = horarios[day]?.hora_fin?.slice(0, 5);
                                  if (!inicio || !fin) continue;
                                  const time = `${inicio} - ${fin}`;
                                  if (!timesByDay[time]) timesByDay[time] = [];
                                  
                                  const shortDay = day.substring(0, 2);
                                  timesByDay[time].push(shortDay);
                                }
                                
                                const resumen = Object.keys(timesByDay)
                                  .map(time => `${timesByDay[time].join(', ')}: ${time}`)
                                  .join(" | ");
                                return resumen || "Sin horario";
                              }
                              if (asignacion.hora_inicio && asignacion.hora_fin) return `${asignacion.hora_inicio.slice(0, 5)} - ${asignacion.hora_fin.slice(0, 5)}`;
                              return "Sin horario";
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <PuedeAlguno permisos={["grupos.horarios","cobros.editar"]}><BotonConfiguracionAsignacion
                      id={asignacion.id} 
                      grupoId={grupo.id} 
                      gimnastaNombre={`${asignacion.gimnasta?.nombre} ${asignacion.gimnasta?.apellidos}`}
                      horariosActuales={(asignacion.horarios || grupo.horarios || {}) as Horarios}
                      noAsisteOctubre={asignacion.no_asiste_octubre_2026 === true}
                      observacionesActuales={asignacion.observaciones_cobro || {}}
                      destinos={destinosHorario}
                      cambioPendiente={cambiosHorario.find(c => c.asignacion_id === asignacion.id && (c.estado === "pendiente" || c.estado === "bloqueado"))}
                      hoy={fechaLocalClub()}
                    /></PuedeAlguno>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Panel lateral: Añadir */}
        {puedeMatricular ? <div className="min-w-0 space-y-6">
          <div>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-[#071a33]">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><AppIcon name="plus" className="h-4 w-4" /></span>
              Añadir gimnasta
            </h2>
            <div className="surface-card p-5">
              <FormAsignarGimnasta
                grupoId={grupo.id} 
                grupo={grupo}
                gimnastasDisponibles={gimnastasDisponibles} 
              />
            </div>
          </div>
        </div> : null}
      </div>}

      <ResumenGrupo
        unidades={esContenedor ? subgrupos : [grupo]}
        esContenedor={esContenedor}
      />
    </div>
  );
}
