import type { SupabaseClient } from "@supabase/supabase-js";

export const BUCKET_CARTELES_COMPETICIONES = "competiciones-carteles";

const TIPOS_PERMITIDOS = new Set(["image/jpeg", "image/png", "image/webp", ]);
const MAX_BYTES = 20 * 1024 * 1024;

export function esArchivoCartel(archivo: unknown): archivo is File {
  return archivo instanceof File && archivo.size > 0;
}

export function validarArchivoCartel(archivo: File): string | null {
  const ext = archivo.name.split(".").pop()?.toLowerCase();
  
  if (!TIPOS_PERMITIDOS.has(archivo.type) ) {
    return "Formato no válido. Usa JPG, PNG, WebP .";
  }
  if (archivo.size > MAX_BYTES) {
    return "El cartel no puede superar 20 MB.";
  }
  return null;
}

export function construirRutaCartel(competicionId: string, archivo: File): string {
  const extRaw = archivo.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const ext =
    extRaw === "jpeg" ? "jpg" : ["jpg", "png", "webp", "heic", "heif"].includes(extRaw) ? extRaw : "jpg";
  return `${competicionId}/cartel.${ext}`;
}

export async function subirCartelCompeticion(
  supabase: SupabaseClient,
  competicionId: string,
  archivo: File,
  rutaAnterior?: string | null,
): Promise<string> {
  const errorValidacion = validarArchivoCartel(archivo);
  if (errorValidacion) throw new Error(errorValidacion);

  const ruta = construirRutaCartel(competicionId, archivo);

  const { error } = await supabase.storage.from(BUCKET_CARTELES_COMPETICIONES).upload(ruta, archivo, {
    upsert: true,
    contentType: archivo.type,
  });

  if (error) throw error;

  if (rutaAnterior && rutaAnterior !== ruta) {
    await supabase.storage.from(BUCKET_CARTELES_COMPETICIONES).remove([rutaAnterior]);
  }

  return ruta;
}

export async function eliminarCartelCompeticion(
  supabase: SupabaseClient,
  ruta: string | null | undefined,
): Promise<void> {
  if (!ruta) return;
  await supabase.storage.from(BUCKET_CARTELES_COMPETICIONES).remove([ruta]);
}




