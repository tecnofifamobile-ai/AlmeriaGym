/** Nivel deportivo al que aplica la competición. */
export type NivelCompeticion = "base" | "absoluto" | "mixto";

export type ImportanciaCompeticion = "baja" | "media" | "alta";

/** Zona operativa asignada a un día del microciclo. */
export type ZonaDiaPlanificacion =
  | "entrenamiento"
  | "competicion"
  | "viaje"
  | "descarga";

export interface Competicion {
  id: string;
  temporada_id: string;
  nombre: string;
  fecha_inicio: string;
  fecha_fin: string | null;
  nivel: NivelCompeticion;
  es_pico_forma: boolean;
  es_oficial: boolean;
  notas: string | null;
  organizador: string | null;
  importancia: ImportanciaCompeticion;
  ruta_cartel: string | null;
  suprimida: boolean;
  google_event_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompeticionInsert {
  temporada_id: string;
  nombre: string;
  fecha_inicio: string;
  fecha_fin?: string | null;
  nivel: NivelCompeticion;
  es_pico_forma?: boolean;
  es_oficial?: boolean;
  notas?: string | null;
  organizador?: string | null;
  importancia?: ImportanciaCompeticion;
  ruta_cartel?: string | null;
}

export type CompeticionConCartel = Competicion & {
  urlCartel: string | null;
};

export interface DiaPlanificado {
  fecha: string;
  zona: ZonaDiaPlanificacion;
  competicion_id: string | null;
  competicion_nombre: string | null;
  motivo: string | null;
}

export interface RestriccionEntrenamiento {
  codigo: string;
  descripcion: string;
  prioridad: "alta" | "media" | "baja";
}

export interface ContextoPlanificacion {
  semana_inicio: string;
  semana_fin: string;
  competiciones_en_semana: Competicion[];
  competiciones_proximas: Competicion[];
  dias: DiaPlanificado[];
  restricciones: RestriccionEntrenamiento[];
  instrucciones_prompt: string[];
}

export interface ResultadoPreparacionMicrociclo {
  contexto: ContextoPlanificacion;
  prompt_sistema: string;
  prompt_usuario_base: string;
  prompt_enriquecido: string;
  puede_generar_entrenamiento_tapiz: boolean;
}

export const NIVEL_COMPETICION_LABEL: Record<NivelCompeticion, string> = {
  base: "Base",
  absoluto: "Absoluto",
  mixto: "Base y Absoluto",
};

export const IMPORTANCIA_COMPETICION_LABEL: Record<ImportanciaCompeticion, string> = {
  baja: "Baja",
  media: "Media",
  alta: "Alta",
};

export const ZONA_DIA_LABEL: Record<ZonaDiaPlanificacion, string> = {
  entrenamiento: "Entrenamiento",
  competicion: "Zona de Competición",
  viaje: "Viaje / Desplazamiento",
  descarga: "Descarga activa",
};
