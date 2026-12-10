"use client";

import { SettingsSwitch } from "@/components/ui/SettingsSwitch";

import { useState } from "react";
import { crearGrupo } from "../actions";
import { AppIcon } from "@/components/ui/AppIcon";
import { PageHeader } from "@/components/ui/PageHeader";
import { SelectorHorarioDias, type Horarios } from "@/components/ui/SelectorHorarioDias";

interface GrupoPadreFormulario {
  id: string;
  nombre: string;
  sede?: string | null;
  entrenador?: string | null;
  telefono_contacto?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  dias?: string[] | null;
  horarios?: Horarios | null;
}

export function NuevoGrupoForm({ padre: padreEntrada }: { padre?: unknown }) {
  const padre = padreEntrada as GrupoPadreFormulario | null | undefined;
  const [tieneLimite, setTieneLimite] = useState(Boolean(padre?.fecha_inicio || padre?.fecha_fin));
  
  return (
    <div className="app-form-width space-y-6 pb-12">
      <PageHeader
        eyebrow={padre ? "Grupo operativo" : "Organización"}
        title={padre ? `Nuevo grupo en ${padre.nombre}` : "Nuevo grupo"}
        description={padre ? "Define el horario operativo sin alterar la categoría padre." : "Crea un nuevo grupo de entrenamiento y configura sus sesiones."}
        icon="groups"
        backHref={padre ? `/grupos/${padre.id}` : "/grupos"}
      />

      <form action={crearGrupo} className="surface-card overflow-hidden">
        {padre && <input type="hidden" name="padre_id" value={padre.id} />}
        


        {padre ? (
          <>
            <input type="hidden" name="sede" value={padre.sede || ""} />
            <input type="hidden" name="entrenador" value={padre.entrenador || ""} />
            <input type="hidden" name="telefono_contacto" value={padre.telefono_contacto || ""} />
          </>
        ) : null}

        <div className="p-5 sm:p-6 space-y-6">
          <div className="space-y-1.5">
            <label htmlFor="nombre" className="block text-sm font-medium text-slate-700">
              Nombre del grupo
            </label>
            <input
              type="text"
              name="nombre"
              id="nombre"
              required
              placeholder="Ej. Escuela L&X"
              className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
            />
          </div>

          {!padre && (
            <>
              <div className="space-y-1.5">
                <label htmlFor="sede" className="block text-sm font-medium text-slate-700">
                  Sede
                </label>
                <input
                  type="text"
                  name="sede"
                  id="sede"
                  required
                  placeholder="Ej. Stella Maris"
                  className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="entrenador" className="block text-sm font-medium text-slate-700">
                  Entrenador/a
                </label>
                <input
                  type="text"
                  name="entrenador"
                  id="entrenador"
                  placeholder="Ej. Responsable de ejemplo"
                  className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="telefono_contacto" className="block text-sm font-medium text-slate-700">
                  Teléfono de Contacto
                </label>
                <input
                  type="text"
                  name="telefono_contacto"
                  id="telefono_contacto"
                  placeholder="Ej. 000000001"
                  className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                />
              </div>
            </>
          )}

          <div className="space-y-3 border-t border-slate-100 pt-5">
            <SettingsSwitch
                id="tiene_limite"
                name="tiene_limite"
                value="true"
                checked={tieneLimite}
                onChange={(e) => setTieneLimite(e.target.checked)}
               label="Grupo temporal (con límite de fechas)" />
            
            <div className={`form-fields gap-4 pt-2 sm:grid-cols-2 ${tieneLimite ? "grid" : "hidden"}`}>
              <div className="space-y-1.5">
                <label htmlFor="fecha_inicio" className="block text-sm font-medium text-slate-700">
                  Fecha de inicio
                </label>
                <input
                  type="date"
                  name="fecha_inicio"
                  id="fecha_inicio"
                  defaultValue={padre?.fecha_inicio || ""}
                  className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fecha_fin" className="block text-sm font-medium text-slate-700">
                  Fecha de fin
                </label>
                <input
                  type="date"
                  name="fecha_fin"
                  id="fecha_fin"
                  defaultValue={padre?.fecha_fin || ""}
                  className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4">
            {padre ? (
              <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs leading-relaxed text-blue-800 ring-1 ring-inset ring-blue-200">
                El grupo comienza con el horario de su categoría. Puedes ajustar sus días y horas.
              </p>
            ) : null}
            <SelectorHorarioDias
              diasDefecto={padre ? (padre.dias || []) : []}
              horariosDefecto={padre ? (padre.horarios || {}) : {}}
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50/80 px-6 py-4">
          <button
            type="submit"
            className="primary-action"
          >
            <AppIcon name="check" className="h-4 w-4" />
            Guardar grupo
          </button>
        </div>
      </form>
    </div>
  );
}
