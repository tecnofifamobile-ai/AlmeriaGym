import type { GimnastaConFoto } from "./gimnasta";

export type SeccionExpediente = "resumen" | "seguimiento" | "historial";
export type HorarioExpediente = { dia: string; inicio: string; fin: string };
export type GrupoExpediente = {
  id: string;
  nombre: string;
  padre: string | null;
  sede: string | null;
  entrenador: string | null;
  estado: "vigente" | "conservada" | "histórico";
  horarios: HorarioExpediente[];
};
export type ObservacionExpediente = {
  id: string;
  contenido: string;
  autor_id: string;
  autor_nombre: string;
  created_at: string;
  updated_at: string;
  version: number;
  anulada: boolean;
  motivo_anulacion: string | null;
  revisiones: {
    id: string;
    contenido: string;
    version: number;
    actor_nombre: string;
    created_at: string;
  }[];
};
export type ObservacionActionState = {
  error?: string;
  success?: string;
  observacion?: ObservacionExpediente | null;
  firma?: string;
};
export type AsistenciaExpediente = {
  id: string;
  grupo_id: string;
  fecha: string;
  estado: string;
  observaciones: string | null;
  grupo: string;
  festivo: string | null;
};
export type CambioExpediente = {
  id: string;
  fecha_inicio: string;
  estado: string;
  grupo_origen_nombre: string;
  grupo_destino_nombre: string;
  horario_nuevo: unknown;
};
export type EventoExpediente = {
  id: string;
  tipo: string;
  detalle: Record<string, unknown>;
  actor_nombre: string;
  created_at: string;
};
export type ConjuntoExpediente = {
  id: string;
  codigo: string;
  categoria: string;
  modalidad: string;
  via: string;
  temporada: string;
  rol: string | null;
  companeros: { id: string; nombre: string }[];
};
export type AlumnoExpediente = Pick<
  GimnastaConFoto,
  | "id"
  | "nombre"
  | "apellidos"
  | "fecha_nacimiento"
  | "genero"
  | "rol_preferido"
  | "activo"
  | "en_prueba"
  | "matricula_realizada"
  | "telefono"
  | "telefono_secundario"
  | "notas"
  | "updated_at"
  | "created_at"
  | "fecha_inactivacion"
  | "urlFoto"
  | "urlFotoFull"
>;
export type ExpedienteGimnastaDTO = {
  alumno: AlumnoExpediente;
  usuarioId: string;
  firma: string;
  grupos: GrupoExpediente[];
  conjuntos: ConjuntoExpediente[];
  cambios: CambioExpediente[];
  observaciones: ObservacionExpediente[];
  masObservaciones: boolean;
  asistencias: AsistenciaExpediente[];
  eventos: EventoExpediente[];
  masEventos: boolean;
};

// Lista explícita de datos del PDF: sin documentos de identidad, enlaces firmados
// ni revisiones. Las notas internas requieren selección expresa en la descarga.
export type FichaAlumnoExportable = {
  alumno: Pick<
    AlumnoExpediente,
    | "nombre"
    | "apellidos"
    | "fecha_nacimiento"
    | "genero"
    | "rol_preferido"
    | "activo"
    | "en_prueba"
    | "matricula_realizada"
    | "telefono"
    | "telefono_secundario"
    | "fecha_inactivacion"
  >;
  emitido: string;
  grupos: Omit<GrupoExpediente, "id">[];
  conjuntos: (Omit<ConjuntoExpediente, "id" | "companeros"> & {
    companeros: string[];
  })[];
  notas: null | {
    generales: string | null;
    observaciones: {
      contenido: string;
      autor: string;
      fecha: string;
      actualizada: string | null;
    }[];
  };
};

export type ObservacionParaPdf = Pick<
  ObservacionExpediente,
  | "contenido"
  | "autor_nombre"
  | "created_at"
  | "updated_at"
  | "version"
  | "anulada"
>;
