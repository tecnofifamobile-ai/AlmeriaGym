import type { ContextoPlanificacion } from "@/types/competicion";

const SEPARADOR = "\n\n---\n\n";

export class PromptBuilderCalendario {
  static construirInstrucciones(contexto: ContextoPlanificacion): string {
    if (contexto.instrucciones_prompt.length === 0) {
      return "No hay competiciones próximas que alteren la planificación de esta semana. Mantén la progresión estándar del microciclo.";
    }

    const lineas = [
      "CONTEXTO DE CALENDARIO COMPETITIVO (inyectado automáticamente):",
      ...contexto.instrucciones_prompt.map((i, idx) => `${idx + 1}. ${i}`),
    ];

    if (contexto.restricciones.length > 0) {
      lineas.push("", "RESTRICCIONES OPERATIVAS OBLIGATORIAS:");
      for (const r of contexto.restricciones) {
        lineas.push(`- [${r.prioridad.toUpperCase()}] ${r.descripcion}`);
      }
    }

    const diasEspeciales = contexto.dias.filter((d) => d.zona !== "entrenamiento");
    if (diasEspeciales.length > 0) {
      lineas.push("", "MAPA DE DÍAS DE LA SEMANA:");
      for (const dia of diasEspeciales) {
        lineas.push(`- ${dia.fecha}: ${dia.zona}${dia.motivo ? ` — ${dia.motivo}` : ""}`);
      }
    }

    return lineas.join("\n");
  }

  static construirPromptEnriquecido(
    promptBase: string,
    contexto: ContextoPlanificacion,
  ): string {
    const instrucciones = this.construirInstrucciones(contexto);
    return [promptBase.trim(), instrucciones].join(SEPARADOR);
  }

  static construirPromptSistema(): string {
    return [
      "Eres el motor de planificación de entrenamiento de gimnasia acrobática del CD Stella Maris.",
      "Debes respetar SIEMPRE las restricciones de calendario competitivo inyectadas en el mensaje del usuario.",
      "Prioriza la salud del gimnasta, la limpieza técnica de rutinas cerca de competiciones y la gestión de fatiga.",
      "No programes entrenamiento de tapiz en días marcados como Zona de Competición o Viaje.",
      "Reduce volumen físico intenso en la semana previa a eventos relevantes.",
    ].join(" ");
  }
}
