export type Genero = "M" | "F";
export type RolAcro = "portor" | "medio" | "agil";

export interface Gimnasta {
  id: string;
  nombre: string;
  apellidos: string;
  fecha_nacimiento: string; // ISO date "YYYY-MM-DD"
  genero: Genero;
  rol_preferido: RolAcro | null;
  matricula_realizada: boolean;
  telefono: string | null;
  telefono_secundario: string | null;
  dni_nie_pasaporte: string | null;
  fecha_caducidad_documento: string | null;
  en_prueba: boolean;
  max_dias_prueba: number;
  activo: boolean;
  fecha_inactivacion?: string | null;
  notas: string | null;
  ruta_foto: string | null;
  created_at: string;
  updated_at: string;
}

export type GimnastaConFoto = Gimnasta & {
  /** Miniatura optimizada para el avatar circular. */
  urlFoto: string | null;
  /** Imagen completa para el lightbox. */
  urlFotoFull: string | null;
};

export type GimnastaResumen = Pick<
  Gimnasta,
  | "id"
  | "nombre"
  | "apellidos"
  | "fecha_nacimiento"
  | "genero"
  | "rol_preferido"
  | "matricula_realizada"
  | "activo"
  | "ruta_foto"
> & {
  urlFoto: string | null;
  urlFotoFull: string | null;
};

export type GimnastaInsert = Omit<Gimnasta, "id" | "created_at" | "updated_at">;
export type GimnastaUpdate = Partial<GimnastaInsert>;

export type FiltroGenero = Genero | "todos";
export type FiltroActivo = "activos" | "inactivos" | "todos";
