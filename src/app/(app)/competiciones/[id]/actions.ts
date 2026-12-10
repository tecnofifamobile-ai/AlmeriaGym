"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { esArchivoCartel, subirCartelCompeticion } from "@/lib/cartelCompeticion";
import { esArchivoDocumento, subirDocumentoCompeticion } from "@/lib/documentoCompeticion";
import { competicionesParaConjunto } from "@/lib/planificacion/MacrocicloService";
import { CompeticionConjuntoRepository } from "@/repositories/CompeticionConjuntoRepository";
import { CompeticionDocumentoRepository } from "@/repositories/CompeticionDocumentoRepository";
import { CompeticionRepository } from "@/repositories/CompeticionRepository";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { competicionSchema } from "@/validators/competicion.schema";
import type { TipoDocumentoCompeticion } from "@/types/competicionLibreta";

type ActionResult = { ok: true; aviso?: string } | { ok: false; error: string };

function revalidarLibreta(competicionId: string) {
  revalidatePath(`/competiciones/${competicionId}`);
  revalidatePath("/competiciones");
  revalidatePath("/planificacion");
}

const TIPOS_DOCUMENTO = new Set<TipoDocumentoCompeticion>([
  "normativa",
  "reglamento",
  "programa_tecnico",
  "circular",
  "otro",
]);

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

export async function actualizarCompeticionAction(
  competicionId: string,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const parsed = parseFormCompeticion(formData);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
    }

    const actual = await CompeticionRepository.buscarPorId(competicionId);
    if (!actual) return { ok: false, error: "Competición no encontrada." };

    await CompeticionRepository.actualizar(competicionId, {
      nombre: parsed.data.nombre.trim(),
      fecha_inicio: parsed.data.fecha_inicio,
      fecha_fin: parsed.data.fecha_fin ?? null,
      nivel: parsed.data.nivel,
      es_pico_forma: parsed.data.es_pico_forma ?? false,
      organizador: parsed.data.organizador.trim(),
      importancia: parsed.data.importancia,
    });

    const cartel = formData.get("cartel");
    if (esArchivoCartel(cartel)) {
      try {
        const supabase = await createClient();
        const ruta = await subirCartelCompeticion(
          supabase,
          competicionId,
          cartel,
          actual.ruta_cartel,
        );
        await CompeticionRepository.actualizarRutaCartel(competicionId, ruta);
      } catch (cartelError) {
        Sentry.captureException(cartelError);
        revalidarLibreta(competicionId);
        const aviso =
          cartelError instanceof Error
            ? `Ficha actualizada, pero el cartel no se subió: ${cartelError.message}`
            : "Ficha actualizada, pero hubo un error al subir el cartel.";
        return { ok: true, aviso };
      }
    }

    revalidarLibreta(competicionId);
    return { ok: true };
  } catch (e) {
    Sentry.captureException(e);
    const msg = e instanceof Error ? e.message : "No se pudo actualizar la competición.";
    return { ok: false, error: msg };
  }
}

export async function asignarConjuntoAction(
  competicionId: string,
  conjuntoId: string,
): Promise<ActionResult> {
  try {
    const [competicion, conjunto] = await Promise.all([
      CompeticionRepository.buscarPorId(competicionId),
      ConjuntoRepository.buscarPorId(conjuntoId),
    ]);

    if (!competicion) return { ok: false, error: "Competición no encontrada." };
    if (!conjunto) return { ok: false, error: "Conjunto no encontrado." };
    if (conjunto.temporada_id !== competicion.temporada_id) {
      return { ok: false, error: "El conjunto no pertenece a la misma temporada." };
    }

    const elegibles = competicionesParaConjunto([competicion], conjunto.via);
    if (elegibles.length === 0) {
      return {
        ok: false,
        error: `Este conjunto (${conjunto.via}) no es compatible con el nivel de la competición.`,
      };
    }

    await CompeticionConjuntoRepository.asignar(competicionId, conjuntoId);
    revalidarLibreta(competicionId);
    return { ok: true };
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "No se pudo asignar el conjunto." };
  }
}

export async function quitarConjuntoAction(
  competicionId: string,
  conjuntoId: string,
): Promise<ActionResult> {
  try {
    await CompeticionConjuntoRepository.quitar(competicionId, conjuntoId);
    revalidarLibreta(competicionId);
    return { ok: true };
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "No se pudo quitar el conjunto." };
  }
}

export async function guardarNotasLibretaAction(
  competicionId: string,
  notas: string,
): Promise<ActionResult> {
  try {
    const texto = notas.trim();
    if (texto.length > 2000) {
      return { ok: false, error: "Máximo 2000 caracteres en notas de logística." };
    }
    await CompeticionRepository.actualizarNotas(competicionId, texto || null);
    revalidarLibreta(competicionId);
    return { ok: true };
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "No se pudieron guardar las notas." };
  }
}

export async function subirDocumentoCompeticionAction(
  competicionId: string,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const tipoRaw = formData.get("tipo");
    const nombreRaw = formData.get("nombre");
    const archivo = formData.get("archivo");

    if (!TIPOS_DOCUMENTO.has(tipoRaw as TipoDocumentoCompeticion)) {
      return { ok: false, error: "Tipo de documento inválido." };
    }
    const tipo = tipoRaw as TipoDocumentoCompeticion;

    const nombre =
      typeof nombreRaw === "string" && nombreRaw.trim()
        ? nombreRaw.trim()
        : esArchivoDocumento(archivo)
          ? archivo.name
          : "";

    if (!nombre) return { ok: false, error: "Indica un nombre para el documento." };
    if (nombre.length > 200) return { ok: false, error: "Nombre demasiado largo (máx. 200)." };
    if (!esArchivoDocumento(archivo)) return { ok: false, error: "Selecciona un archivo." };

    const competicion = await CompeticionRepository.buscarPorId(competicionId);
    if (!competicion) return { ok: false, error: "Competición no encontrada." };

    const supabase = await createClient();
    const { ruta, mimeType } = await subirDocumentoCompeticion(
      supabase,
      competicionId,
      tipo,
      archivo,
    );

    await CompeticionDocumentoRepository.crear({
      competicion_id: competicionId,
      tipo,
      nombre,
      ruta_archivo: ruta,
      mime_type: mimeType,
    });

    revalidarLibreta(competicionId);
    return { ok: true };
  } catch (e) {
    Sentry.captureException(e);
    const msg = e instanceof Error ? e.message : "No se pudo subir el documento.";
    return { ok: false, error: msg };
  }
}

export async function eliminarDocumentoCompeticionAction(
  competicionId: string,
  documentoId: string,
): Promise<ActionResult> {
  try {
    const doc = await CompeticionDocumentoRepository.buscarPorId(documentoId);
    if (!doc || doc.competicion_id !== competicionId) {
      return { ok: false, error: "Documento no encontrado." };
    }

    await CompeticionDocumentoRepository.eliminar(documentoId);
    revalidarLibreta(competicionId);
    return { ok: true };
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "No se pudo eliminar el documento." };
  }
}
