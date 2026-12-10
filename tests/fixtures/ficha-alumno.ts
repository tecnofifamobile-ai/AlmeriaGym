import type { ExpedienteGimnastaDTO } from "../../src/types/expediente";

/** Muestra pública de diseño: no corresponde a ningún alumno del club. */
export const expedienteEjemplo: ExpedienteGimnastaDTO = {
  alumno: {
    id: "00000000-0000-4000-8000-000000000001",
    nombre: "Lucía",
    apellidos: "Martín Ejemplo",
    fecha_nacimiento: "2012-05-14",
    genero: "F",
    rol_preferido: "agil",
    activo: true,
    en_prueba: false,
    matricula_realizada: true,
    telefono: "600 000 001",
    telefono_secundario: "600 000 002",
    notas:
      "Se adapta bien al trabajo en equipo y mantiene una actitud participativa. Priorizar la ejecución controlada y la progresión técnica en los ejercicios nuevos.",
    created_at: "2026-09-16T10:00:00Z",
    updated_at: "2026-10-28T17:00:00Z",
    fecha_inactivacion: null,
    urlFoto: null,
    urlFotoFull: null,
  },
  usuarioId: "usuario-ejemplo",
  firma: "Equipo técnico",
  grupos: [
    {
      id: "grupo-ejemplo",
      nombre: "Tecnificación",
      padre: "Grupo de Club",
      sede: "Club Stella Maris",
      entrenador: "Equipo técnico",
      estado: "vigente",
      horarios: [
        { dia: "Lunes", inicio: "18:00", fin: "20:00" },
        { dia: "Miércoles", inicio: "18:00", fin: "20:00" },
        { dia: "Sábado", inicio: "10:00", fin: "12:00" },
      ],
    },
  ],
  conjuntos: [
    {
      id: "conjunto-ejemplo",
      codigo: "WP-012",
      categoria: "Cadete",
      modalidad: "Pareja femenina",
      via: "base",
      temporada: "2026-2027",
      rol: "agil",
      companeros: [
        { id: "otra-persona", nombre: "Marina Apellido de ejemplo" },
      ],
    },
  ],
  cambios: [],
  asistencias: [],
  eventos: [],
  masEventos: false,
  masObservaciones: false,
  observaciones: [
    {
      id: "nota-2",
      contenido:
        "Ha mejorado la estabilidad en las posiciones de equilibrio. Mantener el trabajo de control postural y revisar la entrada al elemento en la próxima sesión.",
      autor_id: "autor-ejemplo",
      autor_nombre: "Entrenadora de ejemplo",
      created_at: "2026-10-28T17:15:00Z",
      updated_at: "2026-10-28T17:15:00Z",
      version: 1,
      anulada: false,
      motivo_anulacion: null,
      revisiones: [],
    },
    {
      id: "nota-1",
      contenido:
        "Objetivo del mes: consolidar la coordinación con su compañera y realizar las transiciones con mayor fluidez. Buena asistencia a las sesiones previstas.",
      autor_id: "autor-ejemplo",
      autor_nombre: "Entrenador de ejemplo",
      created_at: "2026-10-15T16:30:00Z",
      updated_at: "2026-10-18T16:30:00Z",
      version: 2,
      anulada: false,
      motivo_anulacion: null,
      revisiones: [
        {
          id: "revision-1",
          contenido: "Versión antigua privada",
          version: 1,
          actor_nombre: "Entrenador de ejemplo",
          created_at: "2026-10-18T16:30:00Z",
        },
      ],
    },
  ],
};

export const fechaEjemplo = "2026-10-30T11:00:00Z";
