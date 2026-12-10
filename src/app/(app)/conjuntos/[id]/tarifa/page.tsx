import { notFound } from "next/navigation";

import { SubidaTarifa } from "@/components/conjuntos/SubidaTarifa";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function TarifaPage({ params }: Props) {
  const { id } = await params;

  const [conjunto] = await Promise.all([
    ConjuntoRepository.buscarPorId(id),
  ]);

  if (!conjunto) notFound();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Documentación técnica" title={`Tarifas · ${conjunto.nombre}`} description={`${conjunto.modalidad?.nombre ?? "—"} · ${conjunto.categoria?.nombre ?? "—"}`} icon="file" backHref={`/conjuntos/${id}`} />

      <SubidaTarifa
        conjuntoId={id}
        via={conjunto.via}
        categoriaId={conjunto.categoria?.id ?? ""}
        categoriaNombre={conjunto.categoria?.nombre ?? ""}
        modalidadCodigo={conjunto.modalidad?.codigo ?? ""}
      />
    </div>
  );
}
