export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      analisis: {
        Row: {
          categoria_id: string | null
          created_at: string
          duracion_video_seg: number | null
          error_mensaje: string | null
          estado: Database["public"]["Enums"]["estado_analisis"]
          id: string
          modalidad_id: string
          modelo_gemini: string | null
          notas_entrenador: string | null
          ruta_video: string | null
          tamano_video_bytes: number | null
          tipo_elemento: Database["public"]["Enums"]["tipo_analisis_elemento"]
          updated_at: string
        }
        Insert: {
          categoria_id?: string | null
          created_at?: string
          duracion_video_seg?: number | null
          error_mensaje?: string | null
          estado?: Database["public"]["Enums"]["estado_analisis"]
          id?: string
          modalidad_id: string
          modelo_gemini?: string | null
          notas_entrenador?: string | null
          ruta_video?: string | null
          tamano_video_bytes?: number | null
          tipo_elemento: Database["public"]["Enums"]["tipo_analisis_elemento"]
          updated_at?: string
        }
        Update: {
          categoria_id?: string | null
          created_at?: string
          duracion_video_seg?: number | null
          error_mensaje?: string | null
          estado?: Database["public"]["Enums"]["estado_analisis"]
          id?: string
          modalidad_id?: string
          modelo_gemini?: string | null
          notas_entrenador?: string | null
          ruta_video?: string | null
          tamano_video_bytes?: number | null
          tipo_elemento?: Database["public"]["Enums"]["tipo_analisis_elemento"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "analisis_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analisis_modalidad_id_fkey"
            columns: ["modalidad_id"]
            isOneToOne: false
            referencedRelation: "modalidades"
            referencedColumns: ["id"]
          },
        ]
      }
      analisis_gimnastas: {
        Row: {
          analisis_id: string
          gimnasta_id: string
          orden: number
          rol: Database["public"]["Enums"]["rol_acro"] | null
        }
        Insert: {
          analisis_id: string
          gimnasta_id: string
          orden?: number
          rol?: Database["public"]["Enums"]["rol_acro"] | null
        }
        Update: {
          analisis_id?: string
          gimnasta_id?: string
          orden?: number
          rol?: Database["public"]["Enums"]["rol_acro"] | null
        }
        Relationships: [
          {
            foreignKeyName: "analisis_gimnastas_analisis_id_fkey"
            columns: ["analisis_id"]
            isOneToOne: false
            referencedRelation: "analisis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analisis_gimnastas_gimnasta_id_fkey"
            columns: ["gimnasta_id"]
            isOneToOne: false
            referencedRelation: "gimnastas"
            referencedColumns: ["id"]
          },
        ]
      }
      analisis_resultados: {
        Row: {
          analisis_id: string
          created_at: string
          id: string
          resultado: Json
        }
        Insert: {
          analisis_id: string
          created_at?: string
          id?: string
          resultado: Json
        }
        Update: {
          analisis_id?: string
          created_at?: string
          id?: string
          resultado?: Json
        }
        Relationships: [
          {
            foreignKeyName: "analisis_resultados_analisis_id_fkey"
            columns: ["analisis_id"]
            isOneToOne: true
            referencedRelation: "analisis"
            referencedColumns: ["id"]
          },
        ]
      }
      asistencias: {
        Row: {
          created_at: string
          estado: string
          fecha: string
          gimnasta_id: string
          grupo_id: string
          id: string
          observaciones: string | null
        }
        Insert: {
          created_at?: string
          estado: string
          fecha: string
          gimnasta_id: string
          grupo_id: string
          id?: string
          observaciones?: string | null
        }
        Update: {
          created_at?: string
          estado?: string
          fecha?: string
          gimnasta_id?: string
          grupo_id?: string
          id?: string
          observaciones?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asistencias_gimnasta_id_fkey"
            columns: ["gimnasta_id"]
            isOneToOne: false
            referencedRelation: "gimnastas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asistencias_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
        ]
      }
      cambios_horario_grupo: {
        Row: {
          apellidos: string
          aplicado_at: string | null
          asignacion_id: string | null
          created_at: string
          estado: string
          fecha_inicio: string
          gimnasta_id: string
          grupo_destino_id: string
          grupo_destino_nombre: string
          grupo_origen_id: string
          grupo_origen_nombre: string
          horario_anterior: Json
          horario_nuevo: Json
          id: string
          nombre: string
          ultimo_error: string | null
        }
        Insert: {
          apellidos: string
          aplicado_at?: string | null
          asignacion_id?: string | null
          created_at?: string
          estado?: string
          fecha_inicio: string
          gimnasta_id: string
          grupo_destino_id: string
          grupo_destino_nombre: string
          grupo_origen_id: string
          grupo_origen_nombre: string
          horario_anterior: Json
          horario_nuevo: Json
          id?: string
          nombre: string
          ultimo_error?: string | null
        }
        Update: {
          apellidos?: string
          aplicado_at?: string | null
          asignacion_id?: string | null
          created_at?: string
          estado?: string
          fecha_inicio?: string
          gimnasta_id?: string
          grupo_destino_id?: string
          grupo_destino_nombre?: string
          grupo_origen_id?: string
          grupo_origen_nombre?: string
          horario_anterior?: Json
          horario_nuevo?: Json
          id?: string
          nombre?: string
          ultimo_error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cambios_horario_grupo_asignacion_id_fkey"
            columns: ["asignacion_id"]
            isOneToOne: false
            referencedRelation: "grupo_gimnastas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_horario_grupo_gimnasta_id_fkey"
            columns: ["gimnasta_id"]
            isOneToOne: false
            referencedRelation: "gimnastas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_horario_grupo_grupo_destino_id_fkey"
            columns: ["grupo_destino_id"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_horario_grupo_grupo_origen_id_fkey"
            columns: ["grupo_origen_id"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias: {
        Row: {
          edad_max: number | null
          edad_min: number
          id: string
          nombre: string
          orden: number
          via: Database["public"]["Enums"]["tipo_via"]
        }
        Insert: {
          edad_max?: number | null
          edad_min: number
          id: string
          nombre: string
          orden: number
          via: Database["public"]["Enums"]["tipo_via"]
        }
        Update: {
          edad_max?: number | null
          edad_min?: number
          id?: string
          nombre?: string
          orden?: number
          via?: Database["public"]["Enums"]["tipo_via"]
        }
        Relationships: []
      }
      competicion_documentos: {
        Row: {
          competicion_id: string
          created_at: string
          id: string
          mime_type: string | null
          nombre: string
          ruta_archivo: string
          tipo: string
        }
        Insert: {
          competicion_id: string
          created_at?: string
          id?: string
          mime_type?: string | null
          nombre: string
          ruta_archivo: string
          tipo: string
        }
        Update: {
          competicion_id?: string
          created_at?: string
          id?: string
          mime_type?: string | null
          nombre?: string
          ruta_archivo?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "competicion_documentos_competicion_id_fkey"
            columns: ["competicion_id"]
            isOneToOne: false
            referencedRelation: "competiciones"
            referencedColumns: ["id"]
          },
        ]
      }
      competiciones: {
        Row: {
          created_at: string
          es_oficial: boolean
          es_pico_forma: boolean
          fecha_fin: string | null
          fecha_inicio: string
          google_event_id: string | null
          id: string
          importancia: string
          nivel: string
          nombre: string
          notas: string | null
          organizador: string | null
          ruta_cartel: string | null
          suprimida: boolean
          temporada_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          es_oficial?: boolean
          es_pico_forma?: boolean
          fecha_fin?: string | null
          fecha_inicio: string
          google_event_id?: string | null
          id?: string
          importancia?: string
          nivel: string
          nombre: string
          notas?: string | null
          organizador?: string | null
          ruta_cartel?: string | null
          suprimida?: boolean
          temporada_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          es_oficial?: boolean
          es_pico_forma?: boolean
          fecha_fin?: string | null
          fecha_inicio?: string
          google_event_id?: string | null
          id?: string
          importancia?: string
          nivel?: string
          nombre?: string
          notas?: string | null
          organizador?: string | null
          ruta_cartel?: string | null
          suprimida?: boolean
          temporada_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "competiciones_temporada_id_fkey"
            columns: ["temporada_id"]
            isOneToOne: false
            referencedRelation: "temporadas"
            referencedColumns: ["id"]
          },
        ]
      }
      competiciones_conjuntos: {
        Row: {
          competicion_id: string
          conjunto_id: string
          created_at: string
          notas: string | null
        }
        Insert: {
          competicion_id: string
          conjunto_id: string
          created_at?: string
          notas?: string | null
        }
        Update: {
          competicion_id?: string
          conjunto_id?: string
          created_at?: string
          notas?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competiciones_conjuntos_competicion_id_fkey"
            columns: ["competicion_id"]
            isOneToOne: false
            referencedRelation: "competiciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competiciones_conjuntos_conjunto_id_fkey"
            columns: ["conjunto_id"]
            isOneToOne: false
            referencedRelation: "conjuntos"
            referencedColumns: ["id"]
          },
        ]
      }
      conjuntos: {
        Row: {
          categoria_id: string
          created_at: string
          errores_validacion: Json
          id: string
          modalidad_id: string
          nombre: string
          numero: number
          temporada_id: string
          updated_at: string
          valido: boolean
          via: Database["public"]["Enums"]["tipo_via"]
        }
        Insert: {
          categoria_id: string
          created_at?: string
          errores_validacion?: Json
          id?: string
          modalidad_id: string
          nombre: string
          numero?: never
          temporada_id?: string
          updated_at?: string
          valido?: boolean
          via: Database["public"]["Enums"]["tipo_via"]
        }
        Update: {
          categoria_id?: string
          created_at?: string
          errores_validacion?: Json
          id?: string
          modalidad_id?: string
          nombre?: string
          numero?: never
          temporada_id?: string
          updated_at?: string
          valido?: boolean
          via?: Database["public"]["Enums"]["tipo_via"]
        }
        Relationships: [
          {
            foreignKeyName: "conjuntos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conjuntos_modalidad_id_fkey"
            columns: ["modalidad_id"]
            isOneToOne: false
            referencedRelation: "modalidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conjuntos_temporada_id_fkey"
            columns: ["temporada_id"]
            isOneToOne: false
            referencedRelation: "temporadas"
            referencedColumns: ["id"]
          },
        ]
      }
      conjuntos_gimnastas: {
        Row: {
          conjunto_id: string
          gimnasta_id: string
          posicion: number | null
          rol: Database["public"]["Enums"]["rol_acro"] | null
        }
        Insert: {
          conjunto_id: string
          gimnasta_id: string
          posicion?: number | null
          rol?: Database["public"]["Enums"]["rol_acro"] | null
        }
        Update: {
          conjunto_id?: string
          gimnasta_id?: string
          posicion?: number | null
          rol?: Database["public"]["Enums"]["rol_acro"] | null
        }
        Relationships: [
          {
            foreignKeyName: "conjuntos_gimnastas_conjunto_id_fkey"
            columns: ["conjunto_id"]
            isOneToOne: false
            referencedRelation: "conjuntos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conjuntos_gimnastas_gimnasta_id_fkey"
            columns: ["gimnasta_id"]
            isOneToOne: false
            referencedRelation: "gimnastas"
            referencedColumns: ["id"]
          },
        ]
      }
      festivos: {
        Row: {
          activo: boolean
          fecha: string
          nombre: string
          updated_at: string
        }
        Insert: {
          activo?: boolean
          fecha: string
          nombre?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          fecha?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      gimnasta_expediente_eventos: {
        Row: {
          actor_id: string | null
          actor_nombre: string
          created_at: string
          detalle: Json
          gimnasta_id: string
          id: string
          tipo: string
        }
        Insert: {
          actor_id?: string | null
          actor_nombre: string
          created_at?: string
          detalle?: Json
          gimnasta_id: string
          id?: string
          tipo: string
        }
        Update: {
          actor_id?: string | null
          actor_nombre?: string
          created_at?: string
          detalle?: Json
          gimnasta_id?: string
          id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "gimnasta_expediente_eventos_gimnasta_id_fkey"
            columns: ["gimnasta_id"]
            isOneToOne: false
            referencedRelation: "gimnastas"
            referencedColumns: ["id"]
          },
        ]
      }
      gimnasta_observacion_revisiones: {
        Row: {
          actor_id: string
          actor_nombre: string
          contenido: string
          created_at: string
          id: string
          observacion_id: string
          version: number
        }
        Insert: {
          actor_id: string
          actor_nombre: string
          contenido: string
          created_at?: string
          id?: string
          observacion_id: string
          version: number
        }
        Update: {
          actor_id?: string
          actor_nombre?: string
          contenido?: string
          created_at?: string
          id?: string
          observacion_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "gimnasta_observacion_revisiones_observacion_id_fkey"
            columns: ["observacion_id"]
            isOneToOne: false
            referencedRelation: "gimnasta_observaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      gimnasta_observaciones: {
        Row: {
          anulada: boolean
          autor_id: string
          autor_nombre: string
          contenido: string
          created_at: string
          gimnasta_id: string
          id: string
          motivo_anulacion: string | null
          updated_at: string
          version: number
        }
        Insert: {
          anulada?: boolean
          autor_id: string
          autor_nombre: string
          contenido: string
          created_at?: string
          gimnasta_id: string
          id?: string
          motivo_anulacion?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          anulada?: boolean
          autor_id?: string
          autor_nombre?: string
          contenido?: string
          created_at?: string
          gimnasta_id?: string
          id?: string
          motivo_anulacion?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "gimnasta_observaciones_gimnasta_id_fkey"
            columns: ["gimnasta_id"]
            isOneToOne: false
            referencedRelation: "gimnastas"
            referencedColumns: ["id"]
          },
        ]
      }
      gimnastas: {
        Row: {
          activo: boolean
          apellidos: string
          created_at: string
          dni_nie_pasaporte: string | null
          en_prueba: boolean
          fecha_caducidad_documento: string | null
          fecha_inactivacion: string | null
          fecha_nacimiento: string
          genero: Database["public"]["Enums"]["genero"]
          id: string
          matricula_realizada: boolean
          max_dias_prueba: number
          nombre: string
          notas: string | null
          rol_preferido: Database["public"]["Enums"]["rol_acro"] | null
          ruta_foto: string | null
          telefono: string | null
          telefono_secundario: string | null
          updated_at: string
        }
        Insert: {
          activo?: boolean
          apellidos: string
          created_at?: string
          dni_nie_pasaporte?: string | null
          en_prueba?: boolean
          fecha_caducidad_documento?: string | null
          fecha_inactivacion?: string | null
          fecha_nacimiento: string
          genero: Database["public"]["Enums"]["genero"]
          id?: string
          matricula_realizada?: boolean
          max_dias_prueba?: number
          nombre: string
          notas?: string | null
          rol_preferido?: Database["public"]["Enums"]["rol_acro"] | null
          ruta_foto?: string | null
          telefono?: string | null
          telefono_secundario?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          apellidos?: string
          created_at?: string
          dni_nie_pasaporte?: string | null
          en_prueba?: boolean
          fecha_caducidad_documento?: string | null
          fecha_inactivacion?: string | null
          fecha_nacimiento?: string
          genero?: Database["public"]["Enums"]["genero"]
          id?: string
          matricula_realizada?: boolean
          max_dias_prueba?: number
          nombre?: string
          notas?: string | null
          rol_preferido?: Database["public"]["Enums"]["rol_acro"] | null
          ruta_foto?: string | null
          telefono?: string | null
          telefono_secundario?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      gimnastas_prueba_meses: {
        Row: {
          created_at: string
          gimnasta_id: string
          mes: string
        }
        Insert: {
          created_at?: string
          gimnasta_id: string
          mes: string
        }
        Update: {
          created_at?: string
          gimnasta_id?: string
          mes?: string
        }
        Relationships: [
          {
            foreignKeyName: "gimnastas_prueba_meses_gimnasta_id_fkey"
            columns: ["gimnasta_id"]
            isOneToOne: false
            referencedRelation: "gimnastas"
            referencedColumns: ["id"]
          },
        ]
      }
      grupo_gimnastas: {
        Row: {
          created_at: string
          gimnasta_id: string
          grupo_id: string
          hora_fin: string | null
          hora_inicio: string | null
          horarios: Json | null
          id: string
          no_asiste_octubre_2026: boolean
          observaciones_cobro: Json
        }
        Insert: {
          created_at?: string
          gimnasta_id: string
          grupo_id: string
          hora_fin?: string | null
          hora_inicio?: string | null
          horarios?: Json | null
          id?: string
          no_asiste_octubre_2026?: boolean
          observaciones_cobro?: Json
        }
        Update: {
          created_at?: string
          gimnasta_id?: string
          grupo_id?: string
          hora_fin?: string | null
          hora_inicio?: string | null
          horarios?: Json | null
          id?: string
          no_asiste_octubre_2026?: boolean
          observaciones_cobro?: Json
        }
        Relationships: [
          {
            foreignKeyName: "grupo_gimnastas_gimnasta_id_fkey"
            columns: ["gimnasta_id"]
            isOneToOne: false
            referencedRelation: "gimnastas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grupo_gimnastas_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
        ]
      }
      grupos: {
        Row: {
          created_at: string
          dias: Json | null
          entrenador: string | null
          estado: string | null
          fecha_fin: string | null
          fecha_inicio: string | null
          horarios: Json | null
          id: string
          nombre: string
          padre_id: string | null
          sede: string
          telefono_contacto: string | null
        }
        Insert: {
          created_at?: string
          dias?: Json | null
          entrenador?: string | null
          estado?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string | null
          horarios?: Json | null
          id?: string
          nombre: string
          padre_id?: string | null
          sede: string
          telefono_contacto?: string | null
        }
        Update: {
          created_at?: string
          dias?: Json | null
          entrenador?: string | null
          estado?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string | null
          horarios?: Json | null
          id?: string
          nombre?: string
          padre_id?: string | null
          sede?: string
          telefono_contacto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grupos_padre_id_fkey"
            columns: ["padre_id"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
        ]
      }
      modalidades: {
        Row: {
          codigo: string
          es_mixta: boolean
          genero_requerido: Database["public"]["Enums"]["genero"] | null
          id: string
          nombre: string
          num_gimnastas: number
          orden: number
          via: Database["public"]["Enums"]["tipo_via"]
        }
        Insert: {
          codigo: string
          es_mixta?: boolean
          genero_requerido?: Database["public"]["Enums"]["genero"] | null
          id: string
          nombre: string
          num_gimnastas: number
          orden: number
          via: Database["public"]["Enums"]["tipo_via"]
        }
        Update: {
          codigo?: string
          es_mixta?: boolean
          genero_requerido?: Database["public"]["Enums"]["genero"] | null
          id?: string
          nombre?: string
          num_gimnastas?: number
          orden?: number
          via?: Database["public"]["Enums"]["tipo_via"]
        }
        Relationships: []
      }
      perfiles_internos: {
        Row: {
          id: string
          nombre: string
        }
        Insert: {
          id: string
          nombre: string
        }
        Update: {
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      tarifas: {
        Row: {
          conjunto_id: string
          created_at: string
          entrenador: string
          id: string
          nombre_campeonato: string
          nombre_excel: string
          nombre_pdf: string
          prueba: string
          ruta_excel: string
          ruta_pdf: string
        }
        Insert: {
          conjunto_id: string
          created_at?: string
          entrenador: string
          id?: string
          nombre_campeonato: string
          nombre_excel: string
          nombre_pdf: string
          prueba?: string
          ruta_excel: string
          ruta_pdf: string
        }
        Update: {
          conjunto_id?: string
          created_at?: string
          entrenador?: string
          id?: string
          nombre_campeonato?: string
          nombre_excel?: string
          nombre_pdf?: string
          prueba?: string
          ruta_excel?: string
          ruta_pdf?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarifas_conjunto_id_fkey"
            columns: ["conjunto_id"]
            isOneToOne: false
            referencedRelation: "conjuntos"
            referencedColumns: ["id"]
          },
        ]
      }
      temporadas: {
        Row: {
          activa: boolean
          anio_competicion: number
          id: string
        }
        Insert: {
          activa?: boolean
          anio_competicion: number
          id: string
        }
        Update: {
          activa?: boolean
          anio_competicion?: number
          id?: string
        }
        Relationships: []
      }
      whatsapp_panel: {
        Row: {
          data_gzip: string | null
          heartbeat: string | null
          id: string
          owner_id: string
          status_gzip: string | null
        }
        Insert: {
          data_gzip?: string | null
          heartbeat?: string | null
          id: string
          owner_id: string
          status_gzip?: string | null
        }
        Update: {
          data_gzip?: string | null
          heartbeat?: string | null
          id?: string
          owner_id?: string
          status_gzip?: string | null
        }
        Relationships: []
      }
      whatsapp_panel_commands: {
        Row: {
          action: string
          category: string | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          payload: Json | null
          requester_id: string
          status: string
          target: string | null
        }
        Insert: {
          action: string
          category?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          payload?: Json | null
          requester_id: string
          status?: string
          target?: string | null
        }
        Update: {
          action?: string
          category?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          payload?: Json | null
          requester_id?: string
          status?: string
          target?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aplicar_cambios_horario: { Args: never; Returns: number }
      contar_asistencias_presentes: {
        Args: { p_gimnasta_ids: string[] }
        Returns: {
          gimnasta_id: string
          total: number
        }[]
      }
      guardar_edicion_asignacion: {
        Args: {
          p_destino?: string
          p_fecha?: string
          p_grupo: string
          p_horarios?: Json
          p_id: string
          p_mes: string
          p_no_asiste: boolean
          p_observacion: string
        }
        Returns: undefined
      }
      guardar_observacion_expediente: {
        Args: {
          p_contenido: string
          p_firma: string
          p_gimnasta: string
          p_motivo_anulacion?: string
          p_observacion?: string
          p_version?: number
        }
        Returns: string
      }
    }
    Enums: {
      estado_analisis: "pendiente" | "procesando" | "completado" | "error"
      genero: "M" | "F"
      rol_acro: "portor" | "medio" | "agil"
      tipo_analisis_elemento: "equilibrio" | "dinamico"
      tipo_via: "base" | "absoluto"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      estado_analisis: ["pendiente", "procesando", "completado", "error"],
      genero: ["M", "F"],
      rol_acro: ["portor", "medio", "agil"],
      tipo_analisis_elemento: ["equilibrio", "dinamico"],
      tipo_via: ["base", "absoluto"],
    },
  },
} as const
