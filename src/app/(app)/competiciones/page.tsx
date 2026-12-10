import { CompeticionesWorkspace } from "@/components/competiciones/CompeticionesWorkspace";
import { TEMPORADA_ACTIVA_ID, TEMPORADA_ACTIVA_LABEL } from "@/lib/temporada";
import { CompeticionRepository } from "@/repositories/CompeticionRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

export default async function CompeticionesPage() {
  const temporada = await ReferenciaRepository.temporadaActiva();
  const temporadaId = temporada?.id ?? TEMPORADA_ACTIVA_ID;

  const competiciones = await CompeticionRepository.listarConCartelesPorTemporada(temporadaId);

  return (
    <div className="animate-panel-in space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Temporada competitiva"
        title="Competiciones"
        icon="trophy"
        description={`Temporada ${TEMPORADA_ACTIVA_LABEL} · Eventos, carteles, participantes, documentos y logística.`}
      />

      <CompeticionesWorkspace competiciones={competiciones} />
    </div>
  );
}
