"use server";

import { revalidatePath } from "next/cache";

import { construirNombreTarifa } from "@/lib/nombreTarifa";
import { createClient } from "@/lib/supabase/server";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { TarifaRepository } from "@/repositories/TarifaRepository";
import type { PruebaTarifa } from "@/repositories/TarifaRepository";

const BUCKET = "tarifas";

const EXT_EXCEL = [".xlsx", ".xls", ".xlsm"];
const EXT_PDF = [".pdf"];

const PRUEBAS_VALIDAS: PruebaTarifa[] = ["equilibrio", "dinamico", "combinado"];

function extensionDe(nombre: string, permitidas: string[]): string | null {
  const lower = nombre.toLowerCase();
  const ext = permitidas.find((e) => lower.endsWith(e));
  return ext ? ext.slice(1) : null;
}

export type SubirTarifaResult =
  | { ok: true; nombreExcel: string; nombrePdf: string }
  | { ok: false; error: string };

export async function subirTarifaAction(
  conjuntoId: string,
  formData: FormData,
): Promise<SubirTarifaResult> {
  try {
    const campeonato = String(formData.get("campeonato") ?? "").trim();
    const entrenador = String(formData.get("entrenador") ?? "").trim();
    const pruebaRaw = String(formData.get("prueba") ?? "").trim();
    const archivoExcel = formData.get("excel");
    const archivoPdf = formData.get("pdf");

    if (!campeonato) {
      return { ok: false, error: "Indica el nombre del campeonato." };
    }
    if (!entrenador) {
      return { ok: false, error: "Indica el nombre del entrenador." };
    }
    if (!PRUEBAS_VALIDAS.includes(pruebaRaw as PruebaTarifa)) {
      return { ok: false, error: "Prueba inválida. Debe ser equilibrio, dinamico o combinado." };
    }
    if (!(archivoExcel instanceof File) || archivoExcel.size === 0) {
      return { ok: false, error: "Selecciona un archivo Excel." };
    }
    if (!(archivoPdf instanceof File) || archivoPdf.size === 0) {
      return { ok: false, error: "Selecciona un archivo PDF." };
    }

    const prueba = pruebaRaw as PruebaTarifa;

    const extExcel = extensionDe(archivoExcel.name, EXT_EXCEL);
    const extPdf = extensionDe(archivoPdf.name, EXT_PDF);

    if (!extExcel) {
      return { ok: false, error: "El Excel debe ser .xlsx, .xls o .xlsm." };
    }
    if (!extPdf) {
      return { ok: false, error: "El PDF debe tener extensión .pdf." };
    }

    const conjunto = await ConjuntoRepository.buscarPorId(conjuntoId);
    if (!conjunto) {
      return { ok: false, error: "Conjunto no encontrado." };
    }
    if (!conjunto.categoria || !conjunto.modalidad) {
      return { ok: false, error: "El conjunto no tiene categoría o modalidad asignada." };
    }

    const partesBase = {
      categoriaNombre: conjunto.categoria.nombre,
      modalidadCodigo: conjunto.modalidad.codigo,
      campeonato,
      prueba,
      entrenador,
    };

    const nombreExcel = construirNombreTarifa({ ...partesBase, extension: extExcel });
    const nombrePdf = construirNombreTarifa({ ...partesBase, extension: extPdf });

    const rutaExcel = `${conjuntoId}/${nombreExcel}`;
    const rutaPdf = `${conjuntoId}/${nombrePdf}`;

    const supabase = await createClient();

    const [uploadExcel, uploadPdf] = await Promise.all([
      supabase.storage.from(BUCKET).upload(rutaExcel, archivoExcel, {
        upsert: true,
        contentType: archivoExcel.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      supabase.storage.from(BUCKET).upload(rutaPdf, archivoPdf, {
        upsert: true,
        contentType: "application/pdf",
      }),
    ]);

    if (uploadExcel.error) {
      return { ok: false, error: `Error al subir Excel: ${uploadExcel.error.message}` };
    }
    if (uploadPdf.error) {
      await supabase.storage.from(BUCKET).remove([rutaExcel]);
      return { ok: false, error: `Error al subir PDF: ${uploadPdf.error.message}` };
    }

    await TarifaRepository.crear({
      conjunto_id: conjuntoId,
      nombre_campeonato: campeonato,
      entrenador,
      prueba,
      nombre_excel: nombreExcel,
      nombre_pdf: nombrePdf,
      ruta_excel: rutaExcel,
      ruta_pdf: rutaPdf,
    });

    revalidatePath(`/conjuntos/${conjuntoId}`);
    revalidatePath(`/conjuntos/${conjuntoId}/tarifa`);

    return { ok: true, nombreExcel, nombrePdf };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error desconocido al subir la tarifa.";
    return { ok: false, error: msg };
  }
}

export async function eliminarGrupoTarifaAction(
  conjuntoId: string,
  tarifaIds: string[],
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (tarifaIds.length === 0) {
      return { ok: false, error: "No hay tarifas que eliminar." };
    }
    await TarifaRepository.eliminarVarias(tarifaIds);
    revalidatePath(`/conjuntos/${conjuntoId}`);
    revalidatePath(`/conjuntos/${conjuntoId}/tarifa`);
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "No se pudo eliminar la competición.";
    return { ok: false, error: msg };
  }
}

export async function eliminarTarifaAction(
  tarifaId: string,
  conjuntoId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await TarifaRepository.eliminar(tarifaId);
    revalidatePath(`/conjuntos/${conjuntoId}`);
    revalidatePath(`/conjuntos/${conjuntoId}/tarifa`);
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "No se pudo eliminar la tarifa.";
    return { ok: false, error: msg };
  }
}
