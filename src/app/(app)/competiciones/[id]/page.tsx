import { notFound } from "next/navigation";

import { CompeticionLibretaCabecera } from "@/components/competiciones/libreta/CompeticionLibretaCabecera";
import { CompeticionLibretaWorkspace } from "@/components/competiciones/libreta/CompeticionLibretaWorkspace";
import { competicionesParaConjunto } from "@/lib/planificacion/MacrocicloService";
import { CompeticionConjuntoRepository } from "@/repositories/CompeticionConjuntoRepository";
import { CompeticionDocumentoRepository } from "@/repositories/CompeticionDocumentoRepository";
import { CompeticionRepository } from "@/repositories/CompeticionRepository";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CompeticionLibretaPage({ params }: Props) {
  const { id } = await params;

  const competicion = await CompeticionRepository.buscarConCartelPorId(id);
  if (!competicion) notFound();

  const [participantes, documentos, todosConjuntos] = await Promise.all([
    CompeticionConjuntoRepository.listarConjuntosDetalle(id),
    CompeticionDocumentoRepository.listarPorCompeticion(id),
    ConjuntoRepository.listar(),
  ]);

  const conjuntosMismaTemporada = todosConjuntos.filter(
    (c) => c.temporada_id === competicion.temporada_id,
  );

  const conjuntosDisponibles = conjuntosMismaTemporada.filter((c) =>
    competicionesParaConjunto([competicion], c.via).length > 0,
  );

  return (
    <div className="space-y-6">
      <CompeticionLibretaCabecera
        competicion={competicion}
        numConjuntos={participantes.length}
        numDocumentos={documentos.length}
      />

      <CompeticionLibretaWorkspace
        competicion={competicion}
        participantes={participantes}
        conjuntosDisponibles={conjuntosDisponibles}
        documentos={documentos}
      />
    </div>
  );
}
