"use client";

import Link from "next/link";

import { formatearRango } from "@/lib/calendario/formato";
import {
  IMPORTANCIA_COMPETICION_LABEL,
  NIVEL_COMPETICION_LABEL,
  type CompeticionConCartel,
} from "@/types/competicion";

const IMPORTANCIA_ESTILO = {
  baja: "bg-slate-100 text-slate-600",
  media: "bg-blue-50 text-blue-700",
  alta: "bg-amber-100 text-amber-800",
} as const;

interface Props {
  competicion: CompeticionConCartel;
}

export function TarjetaCompeticion({ competicion }: Props) {
  const {
    id,
    nombre,
    fecha_inicio,
    fecha_fin,
    nivel,
    organizador,
    importancia,
    es_pico_forma,
    es_oficial,
    urlCartel,
  } = competicion;

  return (
    <article className="surface-card resource-card group relative flex flex-col overflow-hidden transition-colors hover:border-emerald-300 max-sm:flex-row sm:flex-row">
      <Link
        href={`/competiciones/${id}`}
        className="flex min-w-0 flex-1 flex-col max-sm:flex-row sm:flex-row"
      >
        <div className="relative aspect-[3/4] w-full shrink-0 overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200 max-sm:aspect-auto max-sm:h-28 max-sm:w-24 sm:w-28 md:w-32">
          {urlCartel ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={urlCartel}
              alt={`Cartel de ${nombre}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/60 text-xs font-semibold uppercase text-slate-400">
                AC
              </div>
              <p className="text-xs font-medium text-slate-400">
                Sin cartel
              </p>
            </div>
          )}
          {es_pico_forma && (
            <span className="absolute left-2 top-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-medium text-white shadow">
              Pico
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col p-4 max-sm:py-3 sm:p-5">
          <div className="min-w-0">
            <h3 className="card-title group-hover:text-emerald-700">
              {nombre}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {formatearRango(fecha_inicio, fecha_fin)}
            </p>
          </div>

          {(organizador || importancia) && (
            <p className="mt-2 text-sm text-slate-600">
              {organizador && <span>{organizador}</span>}
              {organizador && importancia && <span className="text-slate-300"> · </span>}
              {importancia && (
                <span
                  className={`inline-flex rounded-md px-1.5 py-0.5 text-xs font-medium ${IMPORTANCIA_ESTILO[importancia]}`}
                >
                  {IMPORTANCIA_COMPETICION_LABEL[importancia]}
                </span>
              )}
            </p>
          )}

          <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
            <span className="rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600">
              {NIVEL_COMPETICION_LABEL[nivel]}
            </span>
            {es_oficial && (
              <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500">
                Oficial
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
