import { formatearDiaSemana, formatearRango } from "@/lib/calendario/formato";
import type { ContextoPlanificacion } from "@/types/competicion";
import { ZONA_DIA_LABEL } from "@/types/competicion";

interface Props {
  contexto: ContextoPlanificacion;
}

const ZONA_COLOR: Record<string, string> = {
  entrenamiento: "bg-white text-slate-600 border-slate-200",
  competicion: "bg-red-50 text-red-800 border-red-200",
  viaje: "bg-amber-50 text-amber-900 border-amber-200",
  descarga: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export function PanelContextoSemana({ contexto }: Props) {
  const tieneImpacto =
    contexto.competiciones_en_semana.length > 0 ||
    contexto.competiciones_proximas.length > 0;

  return (
    <div className="surface-card p-5 sm:p-6">
      <h3 className="card-title">Esta semana</h3>
      <p className="mt-0.5 text-xs text-slate-500">
        {formatearRango(contexto.semana_inicio, contexto.semana_fin)}
      </p>

      {!tieneImpacto ? (
        <p className="mt-4 text-sm text-slate-500">
          Sin competiciones próximas. Semana de entrenamiento habitual.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {contexto.instrucciones_prompt.length > 0 && (
            <ul className="space-y-1.5 text-xs text-slate-600">
              {contexto.instrucciones_prompt.map((txt) => (
                <li key={txt} className="flex gap-2">
                  <span className="text-slate-400">•</span>
                  <span>{txt}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {contexto.dias.map((dia) => (
              <div
                key={dia.fecha}
                className={`rounded-lg border px-2 py-2 text-center ${ZONA_COLOR[dia.zona]}`}
              >
                <p className="text-xs font-medium capitalize">
                  {formatearDiaSemana(dia.fecha)}
                </p>
                <p className="mt-0.5 text-xs font-normal leading-snug">
                  {ZONA_DIA_LABEL[dia.zona]}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
