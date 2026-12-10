import { PlanificacionWorkspace } from "@/components/planificacion/PlanificacionWorkspace";
import { TEMPORADA_ACTIVA_ID, TEMPORADA_ACTIVA_LABEL } from "@/lib/temporada";
import { CompeticionRepository } from "@/repositories/CompeticionRepository";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";
import { PageHeader } from "@/components/ui/PageHeader";
import { FestivoRepository } from "@/repositories/FestivoRepository";

export const dynamic = "force-dynamic";

export default async function PlanificacionPage() {
  const temporada = await ReferenciaRepository.temporadaActiva();
  const temporadaId = temporada?.id ?? TEMPORADA_ACTIVA_ID;

  const [competiciones, conjuntos, festivos] = await Promise.all([
    CompeticionRepository.listarPorTemporada(temporadaId),
    ConjuntoRepository.listar(),
    FestivoRepository.listar(),
  ]);

  return (
    <div className="animate-panel-in space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Planificación"
        title="Calendario de temporada"
        icon="calendar"
        description={`Temporada ${TEMPORADA_ACTIVA_LABEL} · Competiciones y preparación por conjunto.`}
      />

      <PlanificacionWorkspace competiciones={competiciones} conjuntos={conjuntos} festivos={festivos} />
    </div>
  );
}
