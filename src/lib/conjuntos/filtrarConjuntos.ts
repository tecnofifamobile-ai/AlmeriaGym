import { compararNumero, compararTexto, type DireccionOrden } from "@/lib/ordenacion";
import type { ConjuntoDetallado, Via } from "@/lib/dominio";

/** Absoluto primero en orden ascendente (rango menor = más arriba). */
const RANGO_VIA: Record<Via, number> = {
  absoluto: 0,
  base: 1,
};

export type CampoOrdenConjunto = "nombre" | "categoria" | "via" | "estado" | "miembros";

export interface FiltrosConjunto {
  busqueda?: string;
  via?: Via | "todos";
  valido?: "todos" | "valido" | "avisos";
  categoriaId?: string;
  modalidadId?: string;
}

export interface ResumenConjuntos {
  total: number;
  validos: number;
  conAvisos: number;
  viaBase: number;
  viaAbsoluto: number;
  gimnastasAsignados: number;
}

export function calcularResumenConjuntos(conjuntos: ConjuntoDetallado[]): ResumenConjuntos {
  return {
    total: conjuntos.length,
    validos: conjuntos.filter((c) => c.valido).length,
    conAvisos: conjuntos.filter((c) => !c.valido).length,
    viaBase: conjuntos.filter((c) => c.via === "base").length,
    viaAbsoluto: conjuntos.filter((c) => c.via === "absoluto").length,
    gimnastasAsignados: conjuntos.reduce((n, c) => n + c.miembros.length, 0),
  };
}

export function filtrarConjuntos(
  conjuntos: ConjuntoDetallado[],
  filtros: FiltrosConjunto,
): ConjuntoDetallado[] {
  const q = filtros.busqueda?.trim().toLowerCase();

  return conjuntos.filter((c) => {
    if (filtros.via && filtros.via !== "todos" && c.via !== filtros.via) return false;
    if (filtros.valido === "valido" && !c.valido) return false;
    if (filtros.valido === "avisos" && c.valido) return false;
    if (filtros.categoriaId && filtros.categoriaId !== "todos" && c.categoria_id !== filtros.categoriaId)
      return false;
    if (filtros.modalidadId && filtros.modalidadId !== "todos" && c.modalidad_id !== filtros.modalidadId)
      return false;

    if (q) {
      const enNombre = c.nombre.toLowerCase().includes(q);
      const enMiembros = c.miembros.some((m) =>
        `${m.apellidos} ${m.nombre}`.toLowerCase().includes(q),
      );
      const enCategoria = c.categoria?.nombre.toLowerCase().includes(q);
      const enModalidad = c.modalidad?.nombre.toLowerCase().includes(q);
      if (!enNombre && !enMiembros && !enCategoria && !enModalidad) return false;
    }

    return true;
  });
}

export function ordenarConjuntos(
  conjuntos: ConjuntoDetallado[],
  campo: CampoOrdenConjunto,
  dir: DireccionOrden,
): ConjuntoDetallado[] {
  const copia = [...conjuntos];

  copia.sort((a, b) => {
    switch (campo) {
      case "nombre":
        return compararNumero(a.numero, b.numero, dir);
      case "categoria": {
        const porVia = compararNumero(RANGO_VIA[a.via], RANGO_VIA[b.via], dir);
        if (porVia !== 0) return porVia;
        const porOrdenCat = compararNumero(
          a.categoria?.orden ?? 999,
          b.categoria?.orden ?? 999,
          dir,
        );
        if (porOrdenCat !== 0) return porOrdenCat;
        const porNombreCat = compararTexto(
          a.categoria?.nombre ?? "",
          b.categoria?.nombre ?? "",
          dir,
        );
        if (porNombreCat !== 0) return porNombreCat;
        return compararNumero(a.numero, b.numero, dir);
      }
      case "via":
        return compararTexto(a.via, b.via, dir);
      case "estado":
        return compararNumero(a.valido ? 1 : 0, b.valido ? 1 : 0, dir);
      case "miembros":
        return compararNumero(a.miembros.length, b.miembros.length, dir);
      default:
        return 0;
    }
  });

  return copia;
}

export function parseCampoOrdenConjunto(valor?: string | null): CampoOrdenConjunto {
  const campos: CampoOrdenConjunto[] = ["nombre", "categoria", "via", "estado", "miembros"];
  return campos.includes(valor as CampoOrdenConjunto)
    ? (valor as CampoOrdenConjunto)
    : "categoria";
}
