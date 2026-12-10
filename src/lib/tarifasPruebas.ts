import type { PruebaTarifa } from "@/repositories/TarifaRepository";

export const PRUEBA_LABEL: Record<PruebaTarifa, string> = {
  equilibrio: "Equilibrio",
  dinamico: "Dinámico",
  combinado: "Combinado",
};

const PRUEBAS_POR_CATEGORIA: Record<string, PruebaTarifa[]> = {
  base_alevin: ["combinado"],
  base_infantil: ["combinado"],
  base_cadete: ["combinado"],
  base_junior: ["dinamico", "equilibrio"],
  base_senior: ["dinamico", "equilibrio"],
};

export function getPruebasTarifa(
  via: "base" | "absoluto",
  categoriaId: string,
): PruebaTarifa[] {
  if (via === "absoluto") return ["equilibrio", "dinamico", "combinado"];
  return PRUEBAS_POR_CATEGORIA[categoriaId] ?? ["combinado"];
}
