"use client";

import { useState } from "react";
import { Puede } from '@/components/auth/PermisosProvider';

import { formatearRango } from "@/lib/calendario/formato";
import { ModalEditarCompeticion } from "@/components/competiciones/libreta/ModalEditarCompeticion";
import {
  IMPORTANCIA_COMPETICION_LABEL,
  NIVEL_COMPETICION_LABEL,
  type CompeticionConCartel,
} from "@/types/competicion";

interface Props {
  competicion: CompeticionConCartel;
}

export function SeccionResumenCompeticion({ competicion }: Props) {
  const [modalEditar, setModalEditar] = useState(false);

  const {
    nombre,
    fecha_inicio,
    fecha_fin,
    organizador,
    importancia,
    nivel,
    es_pico_forma,
    es_oficial,
    urlCartel,
    notas,
  } = competicion;

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,240px)_1fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm">
          <div className="aspect-[3/4] w-full">
            {urlCartel ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={urlCartel}
                alt={`Cartel de ${nombre}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                <p className="text-xs font-medium text-slate-500">
                  Sin cartel
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="card-title">Ficha del evento</h2>
              <p className="mt-1 text-sm text-slate-500">
                {formatearRango(fecha_inicio, fecha_fin)}
              </p>
            </div>
            <Puede permiso="competiciones.editar"><button
              type="button"
              onClick={() => setModalEditar(true)}
              className="secondary-action shrink-0"
            >
              Editar
            </button></Puede>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-medium text-slate-500">
                Organizador
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {organizador ?? "—"}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-medium text-slate-500">
                Importancia
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {IMPORTANCIA_COMPETICION_LABEL[importancia]}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-medium text-slate-500">
                Nivel
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {NIVEL_COMPETICION_LABEL[nivel]}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-medium text-slate-500">
                Etiquetas
              </dt>
              <dd className="mt-2 flex flex-wrap gap-2">
                {es_oficial && (
                  <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                    Oficial
                  </span>
                )}
                {es_pico_forma && (
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    Pico de forma
                  </span>
                )}
                {!es_oficial && !es_pico_forma && (
                  <span className="text-sm text-slate-500">—</span>
                )}
              </dd>
            </div>
          </dl>

          {notas && (
            <div className="rounded-xl border border-slate-100 bg-white px-4 py-3">
              <p className="text-xs font-medium text-slate-500">
                Notas generales
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{notas}</p>
            </div>
          )}
        </div>
      </div>

      <ModalEditarCompeticion
        competicion={competicion}
        abierto={modalEditar}
        onCerrar={() => setModalEditar(false)}
      />
    </>
  );
}
