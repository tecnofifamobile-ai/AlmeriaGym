import { formatearRango } from "@/lib/calendario/formato";
import {
  IMPORTANCIA_COMPETICION_LABEL,
  NIVEL_COMPETICION_LABEL,
  type Competicion,
} from "@/types/competicion";

interface Props {
  competicion: Competicion;
  esUltimo: boolean;
  onEliminar?: (id: string) => void;
}

export function LineaTiempoEvento({ competicion, esUltimo, onEliminar }: Props) {
  const {
    nombre,
    fecha_inicio,
    fecha_fin,
    nivel,
    es_pico_forma,
    es_oficial,
    organizador,
    importancia,
  } = competicion;

  return (
    <div className="relative flex gap-4">
      <div className="flex flex-col items-center">
        <div
          className={`z-10 flex h-3 w-3 shrink-0 rounded-full ring-4 ring-slate-50 ${
            es_pico_forma ? "bg-amber-500" : "bg-slate-400"
          }`}
        />
        {!esUltimo && <div className="w-px flex-1 bg-slate-200" />}
      </div>

      <article className={`min-w-0 flex-1 ${esUltimo ? "pb-0" : "pb-6"}`}>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-950">{nombre}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {formatearRango(fecha_inicio, fecha_fin)}
              </p>
              {(organizador || importancia) && (
                <p className="mt-1 text-xs text-slate-500">
                  {organizador && <span>{organizador}</span>}
                  {organizador && importancia && " · "}
                  {importancia && (
                    <span>Importancia {IMPORTANCIA_COMPETICION_LABEL[importancia]}</span>
                  )}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
              {es_pico_forma && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold tracking-[0.03em] text-amber-800">
                  Pico de forma
                </span>
              )}
              {es_oficial && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tracking-[0.03em] text-slate-600">
                  Oficial
                </span>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md bg-slate-50 px-2 py-1 text-xs font-semibold tracking-[0.03em] text-slate-600">
              {NIVEL_COMPETICION_LABEL[nivel]}
            </span>
            <div className="flex items-center gap-2">
              {!es_oficial && onEliminar && (
                <button
                  type="button"
                  onClick={() => onEliminar(competicion.id)}
                  className="danger-action"
                >
                  Eliminar
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
