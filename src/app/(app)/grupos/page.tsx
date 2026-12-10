import { GrupoRepository } from "@/repositories/GrupoRepository";
import { GruposClient } from "./GruposClient";

export const dynamic = "force-dynamic";

export default async function GruposPage() {
  const todosGrupos = (await GrupoRepository.listarResumen()) as any[];
  
  const subgruposPorPadre = new Map<string, any[]>();
  for (const subgrupo of todosGrupos.filter((g) => g.padre_id)) {
    const actuales = subgruposPorPadre.get(subgrupo.padre_id) || [];
    actuales.push(subgrupo);
    subgruposPorPadre.set(subgrupo.padre_id, actuales);
  }

  return (
    <GruposClient 
      gruposTotales={todosGrupos} 
      subgruposPorPadreStr={JSON.stringify(Array.from(subgruposPorPadre.entries()))}
    />
  );
}
