"use client";

import { useState } from "react";
import { normalizarHoraHorario } from "@/lib/grupos/horaHorario";

export type HorarioDia = {
  hora_inicio: string;
  hora_fin: string;
};

export type Horarios = Record<string, HorarioDia>;

interface Props {
  diasDefecto?: string[];
  horariosDefecto?: Horarios;
  diasDisponibles?: string[];
  compacto?: boolean;
}

export function SelectorHorarioDias({ diasDefecto = [], horariosDefecto = {}, diasDisponibles, compacto = false }: Props) {
  const diasSemana = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  
  const diasMostrar = diasDisponibles ? diasSemana.filter(dia => diasDisponibles.includes(dia)) : diasSemana;

  const [diasActivos, setDiasActivos] = useState<string[]>(() => diasDefecto.filter(dia => diasMostrar.includes(dia)));
  const [horarios, setHorarios] = useState<Horarios>(() => ({
    ...Object.fromEntries(Object.entries(horariosDefecto).map(([dia, horario]) => [dia, {
      hora_inicio: normalizarHoraHorario(horario.hora_inicio),
      hora_fin: normalizarHoraHorario(horario.hora_fin),
    }])),
    ...Object.fromEntries(diasDefecto.filter(dia => !horariosDefecto[dia]).map(dia => [dia, { hora_inicio: "17:00", hora_fin: "19:00" }])),
  }));
  
  const [globalInicio, setGlobalInicio] = useState("17:00");
  const [globalFin, setGlobalFin] = useState("19:00");

  const toggleDia = (dia: string, checked: boolean) => {
    if (checked) {
      setDiasActivos(prev => [...prev, dia]);
      if (!horarios[dia]) {
        setHorarios(prev => ({
          ...prev,
          [dia]: { hora_inicio: globalInicio, hora_fin: globalFin }
        }));
      }
    } else {
      setDiasActivos(prev => prev.filter(d => d !== dia));
    }
  };

  const updateHorario = (dia: string, campo: "hora_inicio" | "hora_fin", valor: string) => {
    setHorarios(prev => ({
      ...prev,
      [dia]: {
        ...prev[dia],
        [campo]: valor
      }
    }));
  };

  const aplicarATodos = () => {
    const nuevosHorarios = { ...horarios };
    diasActivos.forEach(dia => {
      nuevosHorarios[dia] = { hora_inicio: globalInicio, hora_fin: globalFin };
    });
    setHorarios(nuevosHorarios);
  };

  return (
    <div className="space-y-5">
      <input type="hidden" name="horarios" value={JSON.stringify(Object.fromEntries(diasActivos.map(dia => [dia, horarios[dia]])))} />
      {diasActivos.map(dia => (
        <input key={dia} type="hidden" name="dias" value={dia} />
      ))}

      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
        <h3 className="text-sm font-semibold text-slate-800 mb-1">Horario base</h3>
        <p className="text-xs text-slate-500 mb-3 leading-relaxed">Define la hora por defecto para los nuevos días y aplícalo a los ya seleccionados.</p>
        <div className="flex items-center gap-3 mb-3">
          <input
            type="time"
            aria-label="Hora de inicio base"
            value={globalInicio}
            onChange={e => setGlobalInicio(e.target.value)}
            className="block min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500 text-sm"
          />
          <span className="text-slate-400 text-sm">-</span>
          <input
            type="time"
            aria-label="Hora de fin base"
            value={globalFin}
            onChange={e => setGlobalFin(e.target.value)}
            className="block min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={aplicarATodos}
          className="secondary-action w-full"
        >
          Aplicar a todos
        </button>
      </div>

      <div className="space-y-3 pt-1">
        <h3 className="text-sm font-medium text-slate-700">
          Días de entrenamiento
        </h3>
        <div className={compacto ? "grid grid-cols-1 gap-3" : "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3"}>
          {diasMostrar.map((dia) => {
            const isActivo = diasActivos.includes(dia);
            return (
              <div key={dia} className={`flex flex-col gap-3 p-4 rounded-xl border transition-colors ${isActivo ? 'border-emerald-400 bg-emerald-50/50 shadow-sm' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                <label className="flex min-h-11 items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActivo}
                    onChange={e => toggleDia(dia, e.target.checked)}
                    className="h-5 w-5 sm:h-4 sm:w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className={`text-base sm:text-sm font-medium ${isActivo ? 'text-emerald-800' : 'text-slate-700'}`}>{dia}</span>
                </label>
                
                {isActivo && horarios[dia] && (
                  <div className="flex flex-col gap-2.5 mt-1 border-t border-emerald-100 pt-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-500 w-12 shrink-0">Inicio</span>
                      <input
                        type="time"
                        aria-label={`Hora de inicio del ${dia}`}
                        value={horarios[dia].hora_inicio}
                        onChange={e => updateHorario(dia, "hora_inicio", e.target.value)}
                        className="block min-w-0 flex-1 w-full rounded-md border border-emerald-200 bg-white px-2 py-1.5 sm:px-1.5 sm:py-1 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500 text-sm font-medium"
                        required
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-500 w-12 shrink-0">Fin</span>
                      <input
                        type="time"
                        aria-label={`Hora de fin del ${dia}`}
                        min={horarios[dia].hora_inicio}
                        value={horarios[dia].hora_fin}
                        onChange={e => updateHorario(dia, "hora_fin", e.target.value)}
                        className="block min-w-0 flex-1 w-full rounded-md border border-emerald-200 bg-white px-2 py-1.5 sm:px-1.5 sm:py-1 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500 text-sm font-medium"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
