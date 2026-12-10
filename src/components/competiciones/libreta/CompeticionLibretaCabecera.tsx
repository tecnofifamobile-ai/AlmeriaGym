"use client";

import { PageHeader } from "@/components/ui/PageHeader";
import { Puede } from '@/components/auth/PermisosProvider';

import { BotonEliminarCompeticion } from "@/components/competiciones/libreta/ConfirmarEliminarCompeticion";
import { formatearRango } from "@/lib/calendario/formato";
import {
  NIVEL_COMPETICION_LABEL,
  type CompeticionConCartel,
} from "@/types/competicion";

interface Props {
  competicion: CompeticionConCartel;
  numConjuntos: number;
  numDocumentos: number;
}

export function CompeticionLibretaCabecera({
  competicion,
  numConjuntos,
  numDocumentos,
}: Props) {
  return (
    <PageHeader
      backHref="/competiciones"
      backLabel="Volver a competiciones"
      eyebrow="Libreta de competición"
      title={competicion.nombre}
      icon="trophy"
      description={<span>
        {formatearRango(competicion.fecha_inicio, competicion.fecha_fin)}
        {competicion.organizador && ` · ${competicion.organizador}`}
        {` · ${NIVEL_COMPETICION_LABEL[competicion.nivel]}`}
      </span>}
      actions={(
        <Puede permiso="competiciones.eliminar"><BotonEliminarCompeticion
          competicionId={competicion.id}
          nombre={competicion.nombre}
          numConjuntos={numConjuntos}
          numDocumentos={numDocumentos}
          tieneCartel={Boolean(competicion.ruta_cartel)}
          esOficial={competicion.es_oficial}
        /></Puede>
      )}
    />
  );
}
