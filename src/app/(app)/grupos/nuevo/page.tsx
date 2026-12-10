import { GrupoRepository } from "@/repositories/GrupoRepository";
import { NuevoGrupoForm } from "./NuevoGrupoForm";

export default async function NuevoGrupoPage({
  searchParams,
}: {
  searchParams: Promise<{ padre_id?: string }>;
}) {
  const { padre_id } = await searchParams;
  let padre = undefined;

  if (padre_id) {
    padre = await GrupoRepository.obtenerPorId(padre_id);
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <NuevoGrupoForm padre={padre} />
    </div>
  );
}
