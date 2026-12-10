import type {
  GrupoExpedienteOrigen,
  MatriculaExpedienteOrigen,
} from "../../src/lib/grupos/expedienteGrupo";

export const gruposEjemplo: GrupoExpedienteOrigen[] = [
  {
    id: "escuela",
    nombre: "Grupo de Escuela",
    padre_id: null,
    estado: "activo",
    sede: "Escuela Stella Maris",
    entrenador: "Equipo técnico",
    fecha_inicio: "2026-09-16",
    fecha_fin: "2027-06-30",
    dias: [],
    horarios: {},
  },
  {
    id: "lx",
    nombre: "Escuela L - X",
    padre_id: "escuela",
    estado: "activo",
    sede: "Escuela Stella Maris",
    entrenador: "Equipo técnico",
    fecha_inicio: "2026-09-16",
    fecha_fin: "2027-06-30",
    dias: ["Lunes", "Miércoles"],
    horarios: {
      Lunes: { hora_inicio: "16:00", hora_fin: "18:00" },
      Miércoles: { hora_inicio: "16:00", hora_fin: "18:00" },
    },
  },
  {
    id: "mj",
    nombre: "Escuela M - J",
    padre_id: "escuela",
    estado: "activo",
    sede: "Escuela Stella Maris",
    entrenador: "Equipo técnico",
    fecha_inicio: "2026-09-16",
    fecha_fin: "2027-06-30",
    dias: ["Martes", "Jueves"],
    horarios: {
      Martes: { hora_inicio: "16:00", hora_fin: "18:00" },
      Jueves: { hora_inicio: "16:00", hora_fin: "18:00" },
    },
  },
];
export function matriculaEjemplo(
  id: string,
  grupo: string,
  nombre: string,
  inicio = "16:00",
  fin = "18:00",
): MatriculaExpedienteOrigen {
  return {
    id: `${grupo}-${id}`,
    grupo_id: grupo,
    gimnasta_id: id,
    horarios: {},
    hora_inicio: inicio,
    hora_fin: fin,
    gimnasta: {
      id,
      nombre,
      apellidos: "Apellido de ejemplo",
      fecha_nacimiento: "2014-05-14",
      activo: true,
      en_prueba: id === "b" || id === "e",
      rol_preferido: null,
      telefono: "600000001",
      telefono_secundario: "600000002",
    },
  };
}
export const matriculasEjemplo = [
  matriculaEjemplo("a", "lx", "Ada"),
  matriculaEjemplo("b", "lx", "Bruno"),
  matriculaEjemplo("c", "lx", "Celia", "17:00"),
  matriculaEjemplo("d", "lx", "Daniel", "17:00"),
  matriculaEjemplo("a", "mj", "Ada", "16:00", "17:00"),
  matriculaEjemplo("e", "mj", "Elena", "16:00", "17:00"),
  matriculaEjemplo("f", "mj", "Fabián", "16:00", "17:00"),
  matriculaEjemplo("g", "mj", "Gala"),
  matriculaEjemplo("h", "mj", "Hugo"),
];
export const emisionGrupoEjemplo = "2026-10-30T12:00:00Z";
