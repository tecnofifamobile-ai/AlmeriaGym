/** Fases del macrociclo derivadas del calendario competitivo. */
export type FaseMacrociclo =
  | "preparacion_tecnica_artistica"
  | "preparacion_general"
  | "preparacion_especifica"
  | "competicion"
  | "transicion"
  | "descanso";

export interface Macrociclo {
  id: string;
  orden: number;
  fase: FaseMacrociclo;
  fecha_inicio: string;
  fecha_fin: string;
  semanas: number;
  competicion_id: string | null;
  competicion_nombre: string | null;
  objetivo: string;
}

export const FASE_MACROCICLO_LABEL: Record<FaseMacrociclo, string> = {
  preparacion_tecnica_artistica: "Preparación técnica y artística",
  preparacion_general: "Preparación general",
  preparacion_especifica: "Preparación específica",
  competicion: "Competición",
  transicion: "Transición / descarga",
  descanso: "Descanso (vacaciones)",
};

export const FASE_MACROCICLO_COLOR: Record<FaseMacrociclo, string> = {
  preparacion_tecnica_artistica: "border-violet-200 bg-violet-50 text-violet-900",
  preparacion_general: "border-sky-200 bg-sky-50 text-sky-900",
  preparacion_especifica: "border-indigo-200 bg-indigo-50 text-indigo-900",
  competicion: "border-red-200 bg-red-50 text-red-900",
  transicion: "border-emerald-200 bg-emerald-50 text-emerald-900",
  descanso: "border-amber-200 bg-amber-50 text-amber-900",
};

/** Color sólido para la barra índice de la temporada. */
export const FASE_MACROCICLO_FRANJA: Record<FaseMacrociclo, string> = {
  preparacion_tecnica_artistica: "bg-violet-500",
  preparacion_general: "bg-sky-400",
  preparacion_especifica: "bg-indigo-500",
  competicion: "bg-red-500",
  transicion: "bg-emerald-500",
  descanso: "bg-amber-400",
};

/** Fondo de celda del calendario mensual (tinta muy suave). */
export const FASE_MACROCICLO_CELDA: Record<FaseMacrociclo, string> = {
  preparacion_tecnica_artistica: "bg-violet-500",
  preparacion_general: "bg-sky-400",
  preparacion_especifica: "bg-indigo-500",
  competicion: "bg-red-500",
  transicion: "bg-emerald-500",
  descanso: "bg-amber-400",
};

/** Color de acento para bordes del calendario mensual. */
export const FASE_MACROCICLO_ACENTO: Record<FaseMacrociclo, string> = {
  preparacion_tecnica_artistica: "border-violet-500",
  preparacion_general: "border-sky-400",
  preparacion_especifica: "border-indigo-500",
  competicion: "border-red-500",
  transicion: "border-emerald-500",
  descanso: "border-amber-400",
};

/** RGB para sombras inset del calendario (esquinas sin huecos). */
export const FASE_MACROCICLO_ACENTO_RGB: Record<FaseMacrociclo, string> = {
  preparacion_tecnica_artistica: "#8b5cf6",
  preparacion_general: "#38bdf8",
  preparacion_especifica: "#6366f1",
  competicion: "#ef4444",
  transicion: "#10b981",
  descanso: "#fbbf24",
};

const SLATE_REJILLA = "#e2e8f0";
const GROSOR_REJILLA = 1;
const GROSOR_BORDE_MACRO = 1.8;

/** Colorea los bordes internos del macrociclo; el borde inferior y derecho del bloque quedan grises. */
export function coloresBordeRejilla(
  fasePropia: FaseMacrociclo | null,
  faseVecinoDerecha: FaseMacrociclo | null,
  faseVecinoAbajo: FaseMacrociclo | null,
): {
  borderRightColor: string;
  borderBottomColor: string;
  borderRightWidth: number;
  borderBottomWidth: number;
} {
  const rgb = (f: FaseMacrociclo) => FASE_MACROCICLO_ACENTO_RGB[f];
  const bordeDerechoExterno = !!(fasePropia && !faseVecinoDerecha);
  const bordeAbajoExterno = !!(fasePropia && !faseVecinoAbajo);
  const derechaColoreada =
    (fasePropia && !bordeDerechoExterno) ||
    (!fasePropia && !!faseVecinoDerecha);
  const abajoColoreada =
    (fasePropia && !bordeAbajoExterno) ||
    (!fasePropia && !!faseVecinoAbajo);

  return {
    borderRightColor: fasePropia
      ? bordeDerechoExterno
        ? SLATE_REJILLA
        : rgb(fasePropia)
      : faseVecinoDerecha
        ? rgb(faseVecinoDerecha)
        : SLATE_REJILLA,
    borderBottomColor: fasePropia
      ? bordeAbajoExterno
        ? SLATE_REJILLA
        : rgb(fasePropia)
      : faseVecinoAbajo
        ? rgb(faseVecinoAbajo)
        : SLATE_REJILLA,
    borderRightWidth: derechaColoreada ? GROSOR_BORDE_MACRO : GROSOR_REJILLA,
    borderBottomWidth: abajoColoreada ? GROSOR_BORDE_MACRO : GROSOR_REJILLA,
  };
}
