import { z } from "zod";
import { normalizarHoraHorario } from "./horaHorario";

export class ErrorHorarioAsignacion extends Error {}

const diasSemana = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
const hora = z.string().transform(normalizarHoraHorario).pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/));
const seleccionHorario = z.object({
  dias: z.array(z.enum(diasSemana)).min(1),
  horarios: z.record(z.string(), z.object({ hora_inicio: hora, hora_fin: hora })),
});

type GrupoHorario = {
  dias?: string[] | null;
  horarios?: Record<string, unknown> | null;
};

export function leerHorarioAsignacion(formData: FormData, grupo: GrupoHorario) {
  const modo = formData.get("modo_horario");
  if (modo === null || modo === "grupo") return null;
  if (modo !== "personalizado") throw new ErrorHorarioAsignacion("Selecciona un tipo de horario válido.");

  let horarios: unknown;
  try {
    horarios = JSON.parse(String(formData.get("horarios") || ""));
  } catch {
    throw new ErrorHorarioAsignacion("El horario no tiene un formato válido.");
  }
  const resultado = seleccionHorario.safeParse({ dias: formData.getAll("dias"), horarios });
  if (!resultado.success) throw new ErrorHorarioAsignacion("Selecciona al menos un día y completa sus horas de inicio y fin.");

  const disponibles = new Set([...(grupo.dias || []), ...Object.keys(grupo.horarios || {})]);
  const dias = [...new Set(resultado.data.dias)];
  return Object.fromEntries(dias.map(dia => {
    if (disponibles.size && !disponibles.has(dia)) {
      throw new ErrorHorarioAsignacion(`${dia} no es un día de entrenamiento de este grupo.`);
    }
    const horario = resultado.data.horarios[dia];
    if (!horario || horario.hora_fin <= horario.hora_inicio) {
      throw new ErrorHorarioAsignacion(`Revisa el horario del ${dia}: la hora de fin debe ser posterior a la de inicio.`);
    }
    return [dia, horario];
  }));
}
