import { calcularResumenConjuntos } from "@/lib/conjuntos/filtrarConjuntos";
import type { ConjuntoDetallado } from "@/lib/dominio";
import { calcularEdad } from "@/lib/validacion";
import type { Gimnasta } from "@/types/gimnasta";

export interface DesgloseItem {
  id: string;
  etiqueta: string;
  valor: number;
}

export interface ConjuntoConAvisos {
  id: string;
  nombre: string;
  errores: string[];
}

export interface ResumenDashboard {
  anioCompeticion: number;
  gimnastasActivos: number;
  gimnastasInactivos: number;
  gimnastasMasculinos: number;
  gimnastasFemeninos: number;
  gimnastasSinConjunto: number;
  conjuntos: ReturnType<typeof calcularResumenConjuntos>;
  porCategoria: DesgloseItem[];
  porModalidad: DesgloseItem[];
  porEdad: DesgloseItem[];
  conjuntosConAvisos: ConjuntoConAvisos[];
}

export function calcularResumenDashboard(
  gimnastas: Gimnasta[],
  conjuntos: ConjuntoDetallado[],
  anioCompeticion: number,
): ResumenDashboard {
  const activos = gimnastas.filter((g) => g.activo);
  const inactivos = gimnastas.length - activos.length;

  const asignados = new Set(
    conjuntos.flatMap((c) => c.miembros.map((m) => m.gimnasta_id)),
  );
  const sinConjunto = activos.filter((g) => !asignados.has(g.id)).length;

  const porEdadMap = new Map<number, number>();
  for (const g of activos) {
    const edad = calcularEdad(g.fecha_nacimiento, anioCompeticion);
    porEdadMap.set(edad, (porEdadMap.get(edad) ?? 0) + 1);
  }

  const porCategoriaMap = new Map<string, DesgloseItem>();
  for (const c of conjuntos) {
    const id = c.categoria_id;
    const etiqueta = c.categoria?.nombre ?? "Sin categoría";
    const prev = porCategoriaMap.get(id);
    porCategoriaMap.set(id, { id, etiqueta, valor: (prev?.valor ?? 0) + 1 });
  }

  const porModalidadMap = new Map<string, DesgloseItem>();
  for (const c of conjuntos) {
    const id = c.modalidad_id;
    const etiqueta = c.modalidad?.nombre ?? "Sin modalidad";
    const prev = porModalidadMap.get(id);
    porModalidadMap.set(id, { id, etiqueta, valor: (prev?.valor ?? 0) + 1 });
  }

  const ordenarDesglose = (items: DesgloseItem[]) =>
    [...items].sort((a, b) => b.valor - a.valor || a.etiqueta.localeCompare(b.etiqueta, "es"));

  return {
    anioCompeticion,
    gimnastasActivos: activos.length,
    gimnastasInactivos: inactivos,
    gimnastasMasculinos: activos.filter((g) => g.genero === "M").length,
    gimnastasFemeninos: activos.filter((g) => g.genero === "F").length,
    gimnastasSinConjunto: sinConjunto,
    conjuntos: calcularResumenConjuntos(conjuntos),
    porCategoria: ordenarDesglose([...porCategoriaMap.values()]),
    porModalidad: ordenarDesglose([...porModalidadMap.values()]),
    porEdad: [...porEdadMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([edad, valor]) => ({
        id: String(edad),
        etiqueta: `${edad} años`,
        valor,
      })),
    conjuntosConAvisos: conjuntos
      .filter((c) => !c.valido)
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        errores: c.errores_validacion,
      })),
  };
}
