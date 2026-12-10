/** Secciones de la libreta / informe de competición. */
export type SeccionLibretaCompeticion =
  | "resumen"
  | "conjuntos"
  | "repositorio"
  | "logistica";

export type TipoDocumentoCompeticion =
  | "normativa"
  | "reglamento"
  | "programa_tecnico"
  | "circular"
  | "otro";

export interface CompeticionDocumento {
  id: string;
  competicion_id: string;
  tipo: TipoDocumentoCompeticion;
  nombre: string;
  ruta_archivo: string;
  mime_type: string | null;
  created_at: string;
}

export type CompeticionDocumentoConUrl = CompeticionDocumento & {
  urlDescarga: string | null;
};

export interface CompeticionConjuntoParticipante {
  competicion_id: string;
  conjunto_id: string;
  notas: string | null;
  created_at: string;
}

export const SECCION_LIBRETA_LABEL: Record<SeccionLibretaCompeticion, string> = {
  resumen: "Resumen",
  conjuntos: "Conjuntos",
  repositorio: "Repositorio",
  logistica: "Logística",
};

export const TIPO_DOCUMENTO_LABEL: Record<TipoDocumentoCompeticion, string> = {
  normativa: "Normativa",
  reglamento: "Reglamento",
  programa_tecnico: "Programa técnico",
  circular: "Circular",
  otro: "Otro",
};
