import type { SupabaseClient } from "@supabase/supabase-js";

import type { TipoDocumentoCompeticion } from "@/types/competicionLibreta";

export const BUCKET_DOCUMENTOS_COMPETICIONES = "competiciones-documentos";

const TIPOS_PERMITIDOS = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_BYTES = 15 * 1024 * 1024;

export function esArchivoDocumento(archivo: unknown): archivo is File {
  return archivo instanceof File && archivo.size > 0;
}

export function validarArchivoDocumento(archivo: File): string | null {
  if (!TIPOS_PERMITIDOS.has(archivo.type)) {
    return "Formato no válido. Usa PDF, Word o imagen (JPG, PNG, WebP).";
  }
  if (archivo.size > MAX_BYTES) {
    return "El archivo no puede superar 15 MB.";
  }
  return null;
}

function slugNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .toLowerCase() || "documento";
}

export function construirRutaDocumento(
  competicionId: string,
  tipo: TipoDocumentoCompeticion,
  archivo: File,
): string {
  const extRaw = archivo.name.split(".").pop()?.toLowerCase() ?? "pdf";
  const ext = ["pdf", "doc", "docx", "jpg", "jpeg", "png", "webp"].includes(extRaw)
    ? extRaw === "jpeg"
      ? "jpg"
      : extRaw
    : "pdf";
  const base = slugNombre(archivo.name.replace(/\.[^.]+$/, ""));
  return `${competicionId}/${tipo}/${base}-${Date.now()}.${ext}`;
}

export async function subirDocumentoCompeticion(
  supabase: SupabaseClient,
  competicionId: string,
  tipo: TipoDocumentoCompeticion,
  archivo: File,
): Promise<{ ruta: string; mimeType: string }> {
  const errorValidacion = validarArchivoDocumento(archivo);
  if (errorValidacion) throw new Error(errorValidacion);

  const ruta = construirRutaDocumento(competicionId, tipo, archivo);

  const { error } = await supabase.storage
    .from(BUCKET_DOCUMENTOS_COMPETICIONES)
    .upload(ruta, archivo, {
      upsert: false,
      contentType: archivo.type,
    });

  if (error) throw error;

  return { ruta, mimeType: archivo.type };
}

export async function eliminarDocumentoStorage(
  supabase: SupabaseClient,
  ruta: string,
): Promise<void> {
  await supabase.storage.from(BUCKET_DOCUMENTOS_COMPETICIONES).remove([ruta]);
}
