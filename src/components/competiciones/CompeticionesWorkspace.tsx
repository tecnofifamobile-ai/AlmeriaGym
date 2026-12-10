"use client";
import {Puede} from '@/components/auth/PermisosProvider';


import { useState } from "react";

import { ModalNuevaCompeticion } from "@/components/competiciones/ModalNuevaCompeticion";
import { TarjetaCompeticion } from "@/components/competiciones/TarjetaCompeticion";
import type { CompeticionConCartel } from "@/types/competicion";
import { AppIcon } from "@/components/ui/AppIcon";
import { EmptyState } from "@/components/ui/EmptyState";

interface Props {
  competiciones: CompeticionConCartel[];
}

export function CompeticionesWorkspace({ competiciones }: Props) {
  const [modalAbierto, setModalAbierto] = useState(false);

  return (
    <>
      <section aria-label="Competiciones actuales">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h2 className="card-title">Competiciones actuales</h2><p className="mt-0.5 text-sm text-slate-500">{competiciones.length} evento{competiciones.length !== 1 ? "s" : ""} en temporada</p></div>
          <Puede permiso="competiciones.crear"><button
            type="button"
            onClick={() => setModalAbierto(true)}
            className="primary-action"
          >
            <AppIcon name="plus" className="h-4 w-4" /> Añadir competición
          </button></Puede>
        </div>

        <div className="mt-6">
          {competiciones.length === 0 ? (
            <EmptyState icon="trophy" title="No hay competiciones" description="Añade el primer evento con su cartel para organizar la temporada." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {competiciones.map((c) => (
                <TarjetaCompeticion key={c.id} competicion={c} />
              ))}
            </div>
          )}
        </div>
      </section>

      <ModalNuevaCompeticion abierto={modalAbierto} onCerrar={() => setModalAbierto(false)} />
    </>
  );
}
