import { PromptBuilderCalendario } from "@/lib/planificacion/PromptBuilderCalendario";
import { analizarSemanaConCompeticiones } from "@/lib/planificacion/analisisSemanal";
import { CompeticionRepository } from "@/repositories/CompeticionRepository";
import type { ResultadoPreparacionMicrociclo } from "@/types/competicion";

import { TEMPORADA_ACTIVA_ID } from "@/lib/temporada";

export class PlanificadorInteligenteService {
  /**
   * Middleware de planificación: consulta el calendario antes de generar
   * un microciclo o mostrar el horario semanal.
   */
  static async analizarSemana(
    fechaReferencia: string | Date,
    temporadaId = TEMPORADA_ACTIVA_ID,
  ) {
    const competiciones = await CompeticionRepository.listarPorTemporada(temporadaId);
    return analizarSemanaConCompeticiones(fechaReferencia, competiciones);
  }

  static analizarSemanaConCompeticiones = analizarSemanaConCompeticiones;

  static async prepararGeneracionMicrociclo(params: {
    fechaReferencia: string | Date;
    promptUsuarioBase: string;
    temporadaId?: string;
  }): Promise<ResultadoPreparacionMicrociclo> {
    const contexto = await this.analizarSemana(
      params.fechaReferencia,
      params.temporadaId ?? TEMPORADA_ACTIVA_ID,
    );

    const promptSistema = PromptBuilderCalendario.construirPromptSistema();
    const promptEnriquecido = PromptBuilderCalendario.construirPromptEnriquecido(
      params.promptUsuarioBase,
      contexto,
    );

    const puedeGenerarTapiz = !contexto.dias.some(
      (d) => d.zona === "competicion" || d.zona === "viaje",
    );

    return {
      contexto,
      prompt_sistema: promptSistema,
      prompt_usuario_base: params.promptUsuarioBase,
      prompt_enriquecido: promptEnriquecido,
      puede_generar_entrenamiento_tapiz: puedeGenerarTapiz,
    };
  }
}
