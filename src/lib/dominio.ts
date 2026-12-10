import type { Genero, RolAcro } from "@/types/gimnasta";

export type { Genero, RolAcro };

export type Via = "base" | "absoluto";

export interface Temporada {
  id: string; // "2026-27"
  anio_competicion: number; // año de referencia para edad (p. ej. 2027 en 2026-27)
  activa: boolean;
}

export interface Categoria {
  id: string;
  nombre: string;
  via: Via;
  edad_min: number;
  edad_max: number | null; // null = sin tope (Sénior)
  orden: number;
}

export interface Modalidad {
  id: string;
  nombre: string;
  via: Via;
  codigo: string; // MP, WP, MX, WG, MG, P, T, C
  num_gimnastas: number; // 2, 3, 4
  genero_requerido: Genero | null; // null = cualquiera
  es_mixta: boolean;
  orden: number;
}

export interface Conjunto {
  id: string;
  numero: number;
  /** Nombre de presentación automático (MXP-003, WP-001…); el nombre histórico se conserva en BD. */
  nombre: string;
  temporada_id: string;
  via: Via;
  categoria_id: string;
  modalidad_id: string;
  valido: boolean;
  errores_validacion: string[];
  created_at: string;
  updated_at: string;
}

export interface ConjuntoGimnasta {
  conjunto_id: string;
  gimnasta_id: string;
  rol: RolAcro | null;
  posicion: number | null;
}

/** Conjunto con sus relaciones resueltas para mostrar en listados. */
export interface ConjuntoDetallado extends Conjunto {
  categoria: Categoria | null;
  modalidad: Modalidad | null;
    miembros: Array<{
      gimnasta_id: string;
      nombre: string;
      apellidos: string;
      urlFoto?: string | null;
      urlFotoFull?: string | null;
    fecha_nacimiento?: string;
    genero?: Genero;
    rol: RolAcro | null;
    posicion: number | null;
  }>;
}

export const ETIQUETAS_VIA: Record<Via, string> = {
  base: "Base",
  absoluto: "Absoluto (Campeonato de España)",
};

export const ETIQUETAS_ROL: Record<RolAcro, string> = {
  portor: "Portor",
  medio: "Medio",
  agil: "Ágil",
};
