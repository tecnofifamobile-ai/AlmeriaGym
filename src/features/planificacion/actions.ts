"use server";

const PLANIFICACION_HABILITADA: boolean = false;

import { revalidatePath } from "next/cache";

import { PlanificadorInteligenteService } from "@/lib/planificacion/PlanificadorInteligenteService";
import { TEMPORADA_ACTIVA_ID } from "@/lib/temporada";
import { CompeticionRepository } from "@/repositories/CompeticionRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";
import type { ContextoPlanificacion } from "@/types/competicion";

export async function obtenerContextoSemanaAction(
  fechaReferencia: string,
): Promise<ContextoPlanificacion> {
  if (!PLANIFICACION_HABILITADA) throw new Error("Planificación está desactivada temporalmente.");
  const temporada = await ReferenciaRepository.temporadaActiva();
  return PlanificadorInteligenteService.analizarSemana(
    fechaReferencia,
    temporada?.id ?? TEMPORADA_ACTIVA_ID,
  );
}

export async function inicializarCalendarioOficialAction(): Promise<{ ok: boolean; count: number }> {
  if (!PLANIFICACION_HABILITADA) throw new Error("Planificación está desactivada temporalmente.");
  const count = await CompeticionRepository.asegurarCalendarioOficial();
  revalidatePath("/planificacion");
  revalidatePath("/competiciones");
  return { ok: true, count };
}
