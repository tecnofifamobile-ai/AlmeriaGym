"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { esArchivoCartel, subirCartelCompeticion } from "@/lib/cartelCompeticion";
import { TEMPORADA_ACTIVA_ID } from "@/lib/temporada";
import { CompeticionRepository } from "@/repositories/CompeticionRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";
import { competicionSchema } from "@/validators/competicion.schema";
import type { Competicion } from "@/types/competicion";

export type CrearCompeticionResult =
  | { ok: true; competicion: Competicion; aviso?: string }
  | { ok: false; error: string };

function parseFormCompeticion(formData: FormData) {
  const fechaFin = formData.get("fecha_fin");
  const multidia = formData.get("multidia") === "true";

  return competicionSchema.safeParse({
    nombre: formData.get("nombre"),
    fecha_inicio: formData.get("fecha_inicio"),
    fecha_fin: multidia && fechaFin ? fechaFin : null,
    nivel: formData.get("nivel"),
    es_pico_forma: formData.get("es_pico_forma") === "true",
    notas: formData.get("notas") || null,
    organizador: formData.get("organizador"),
    importancia: formData.get("importancia"),
  });
}

async function procesarCartelObligatorio(competicionId: string, cartel: File): Promise<void> {
  const supabase = await createClient();
  const ruta = await subirCartelCompeticion(supabase, competicionId, cartel);
  await CompeticionRepository.actualizarRutaCartel(competicionId, ruta);
}

async function procesarCartelOpcional(
  competicionId: string,
  formData: FormData,
): Promise<void> {
  const cartel = formData.get("cartel");
  if (!esArchivoCartel(cartel)) return;

  await procesarCartelObligatorio(competicionId, cartel);
}

export async function crearCompeticionAction(
  formData: FormData,
): Promise<CrearCompeticionResult> {
  try {
    const parsed = parseFormCompeticion(formData);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
    }

    const temporada = await ReferenciaRepository.temporadaActiva();
    if (!temporada) {
      return { ok: false, error: "No hay temporada activa configurada." };
    }

    const competicion = await CompeticionRepository.crear({
      temporada_id: temporada.id,
      nombre: parsed.data.nombre.trim(),
      fecha_inicio: parsed.data.fecha_inicio,
      fecha_fin: parsed.data.fecha_fin ?? null,
      nivel: parsed.data.nivel,
      es_pico_forma: parsed.data.es_pico_forma ?? false,
      es_oficial: false,
      notas: parsed.data.notas ?? null,
      organizador: parsed.data.organizador.trim(),
      importancia: parsed.data.importancia,
      ruta_cartel: null,
    });

    const cartel = formData.get("cartel");
    if (!esArchivoCartel(cartel)) {
      await CompeticionRepository.eliminar(competicion.id);
      return { ok: false, error: "Debes subir y recortar el cartel del evento." };
    }

    try {
      await procesarCartelObligatorio(competicion.id, cartel);
    } catch (cartelError) {
      Sentry.captureException(cartelError);
      revalidatePath("/competiciones");
      revalidatePath("/planificacion");
      const aviso =
        cartelError instanceof Error
          ? `Competición creada, pero el cartel no se subió: ${cartelError.message}`
          : "Competición creada, pero hubo un error al subir el cartel.";
      return { ok: true, competicion, aviso };
    }

    revalidatePath("/competiciones");
    revalidatePath("/planificacion");
    return { ok: true, competicion };
  } catch (e) {
    Sentry.captureException(e);
    const msg = e instanceof Error ? e.message : "No se pudo crear la competición.";
    return { ok: false, error: msg };
  }
}

export async function eliminarCompeticionAction(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const competicion = await CompeticionRepository.buscarPorId(id);
    if (!competicion) return { ok: false, error: "Competición no encontrada." };

    await CompeticionRepository.eliminar(id);
    revalidatePath("/competiciones");
    revalidatePath("/planificacion");
    revalidatePath(`/competiciones/${id}`);
    return { ok: true };
  } catch (e) {
    Sentry.captureException(e);
    const msg = e instanceof Error ? e.message : "No se pudo eliminar la competición.";
    return { ok: false, error: msg };
  }
}

export async function inicializarCalendarioOficialAction(): Promise<{ ok: boolean; count: number }> {
  const count = await CompeticionRepository.restaurarCalendarioOficial(TEMPORADA_ACTIVA_ID);
  revalidatePath("/competiciones");
  revalidatePath("/planificacion");
  return { ok: true, count };
}
