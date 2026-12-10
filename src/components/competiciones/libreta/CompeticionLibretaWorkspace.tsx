"use client";

import { useState } from "react";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SeccionConjuntosParticipantes } from "@/components/competiciones/libreta/SeccionConjuntosParticipantes";
import { SeccionLogisticaCompeticion } from "@/components/competiciones/libreta/SeccionLogisticaCompeticion";
import { SeccionRepositorioCompeticion } from "@/components/competiciones/libreta/SeccionRepositorioCompeticion";
import { SeccionResumenCompeticion } from "@/components/competiciones/libreta/SeccionResumenCompeticion";
import type { ConjuntoDetallado } from "@/lib/dominio";
import type { CompeticionConCartel } from "@/types/competicion";
import {
  SECCION_LIBRETA_LABEL,
  type CompeticionDocumentoConUrl,
  type SeccionLibretaCompeticion,
} from "@/types/competicionLibreta";

const OPCIONES_SECCION = (
  Object.entries(SECCION_LIBRETA_LABEL) as [SeccionLibretaCompeticion, string][]
).map(([value, label]) => ({ value, label }));

interface Props {
  competicion: CompeticionConCartel;
  participantes: ConjuntoDetallado[];
  conjuntosDisponibles: ConjuntoDetallado[];
  documentos: CompeticionDocumentoConUrl[];
}

export function CompeticionLibretaWorkspace({
  competicion,
  participantes,
  conjuntosDisponibles,
  documentos,
}: Props) {
  const [seccion, setSeccion] = useState<SeccionLibretaCompeticion>("resumen");

  return (
    <div className="space-y-6">
      <SegmentedControl
        value={seccion}
        options={OPCIONES_SECCION}
        onChange={setSeccion}
        ariaLabel="Secciones de la libreta"
        className="w-full max-w-full max-md:flex-nowrap max-md:overflow-x-auto md:flex-wrap"
      />

      <div className="surface-card p-5 max-md:p-4 sm:p-6">
        {seccion === "resumen" && <SeccionResumenCompeticion competicion={competicion} />}
        {seccion === "conjuntos" && (
          <SeccionConjuntosParticipantes
            competicion={competicion}
            participantes={participantes}
            conjuntosDisponibles={conjuntosDisponibles}
          />
        )}
        {seccion === "repositorio" && (
          <SeccionRepositorioCompeticion
            competicionId={competicion.id}
            documentos={documentos}
          />
        )}
        {seccion === "logistica" && (
          <SeccionLogisticaCompeticion
            competicionId={competicion.id}
            notasIniciales={competicion.notas}
          />
        )}
      </div>
    </div>
  );
}
