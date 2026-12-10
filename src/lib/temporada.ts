/** Temporada activa de la plataforma — CD Stella Maris ACRO. */
export const TEMPORADA_ACTIVA_ID = "2026-27";
export const TEMPORADA_ACTIVA_LABEL = "2026-27";

/**
 * Año de referencia para la edad deportiva.
 * En la temporada 2026-27 las competiciones son en 2027: quien nace en enero
 * o diciembre se evalúa con ese año, no con 2026.
 */
export const ANIO_COMPETICION = 2027;

/** Límites de la temporada para macrociclos (ISO). */
export const TEMPORADA_INICIO = "2026-09-01";
export const TEMPORADA_FIN = "2027-06-20";

/** Septiembre–diciembre: técnica y artística (composiciones). */
export const FIN_PREPARACION_TECNICA_ARTISTICA = "2026-12-31";

/** Pre-temporada: preparación general antes de septiembre. */
export const PREPARACION_GENERAL_PRE_TEMPORADA_INICIO = "2026-06-22";
export const PREPARACION_GENERAL_PRE_TEMPORADA_FIN = "2026-07-31";

/** Periodos de vacaciones (descanso en club). Por ahora solo agosto. */
export interface PeriodoVacaciones {
  inicio: string;
  fin: string;
  nombre: string;
}

export const VACACIONES_TEMPORADA: PeriodoVacaciones[] = [
  { inicio: "2026-08-01", fin: "2026-08-31", nombre: "Agosto" },
];

export function anioEdadCompeticion(
  temporada?: { anio_competicion: number } | null,
): number {
  return temporada?.anio_competicion ?? ANIO_COMPETICION;
}
