// Only public business errors from guardar_edicion_asignacion may cross the action boundary.
const erroresEsperados = new Set([
  "Inicia sesión para editar la matrícula",
  "La matrícula ha cambiado. Actualiza la página",
  "Revisa el mes y la observación (máximo 8000 caracteres)",
  "Selecciona un grupo de entrenamiento activo",
  "La fecha está fuera del periodo de los grupos",
  "Selecciona los días y las horas del nuevo horario",
  "Revisa los días y las horas del nuevo horario",
  "El gimnasta ya pertenece a otro grupo de esa categoría",
  "La fecha no puede ser anterior a un cambio ya aplicado",
]);

export function errorEsperadoEdicionAsignacion(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("message" in error)) return null;
  return typeof error.message === "string" && erroresEsperados.has(error.message)
    ? error.message
    : null;
}
