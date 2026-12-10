import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

import {
  BUCKET_FOTOS_GIMNASTAS,
  construirRutaFoto,
  construirRutaMiniatura,
  construirRutaMiniaturaAnterior,
  FOTO_MINIATURA_PX,
  FOTO_MINIATURA_CALIDAD,
  validarArchivoFoto,
} from "@/lib/fotoGimnasta";

export async function subirFotoGimnasta(
  supabase: SupabaseClient,
  gimnastaId: string,
  archivo: File,
  rutaAnterior?: string | null,
): Promise<string> {
  const errorValidacion = validarArchivoFoto(archivo);
  if (errorValidacion) throw new Error(errorValidacion);

  const ruta = construirRutaFoto(gimnastaId, archivo);
  const rutaMiniatura = construirRutaMiniatura(ruta);
  const bufferOriginal = Buffer.from(await archivo.arrayBuffer());
  const [fotoOptimizada, miniatura] = await Promise.all([
    sharp(bufferOriginal)
      .rotate()
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 92, effort: 4 })
      .toBuffer(),
    sharp(bufferOriginal)
      .rotate()
      .resize(FOTO_MINIATURA_PX, FOTO_MINIATURA_PX, { fit: "cover", position: "attention", withoutEnlargement: true })
      .webp({ quality: FOTO_MINIATURA_CALIDAD, effort: 4 })
      .toBuffer(),
  ]);

  const [{ error }, { error: errorMiniatura }] = await Promise.all([
    supabase.storage.from(BUCKET_FOTOS_GIMNASTAS).upload(ruta, fotoOptimizada, {
      upsert: true,
      contentType: "image/webp",
      cacheControl: "3600",
    }),
    supabase.storage.from(BUCKET_FOTOS_GIMNASTAS).upload(rutaMiniatura, miniatura, {
      upsert: true,
      contentType: "image/webp",
      cacheControl: "3600",
    }),
  ]);

  if (error) throw error;
  if (errorMiniatura) throw errorMiniatura;

  if (rutaAnterior && rutaAnterior !== ruta) {
    await supabase.storage
      .from(BUCKET_FOTOS_GIMNASTAS)
      .remove([rutaAnterior]);
  }

  return ruta;
}

export async function eliminarFotoGimnasta(
  supabase: SupabaseClient,
  ruta: string | null | undefined,
): Promise<void> {
  if (!ruta) return;
  await supabase.storage
    .from(BUCKET_FOTOS_GIMNASTAS)
    .remove([ruta, construirRutaMiniatura(ruta), construirRutaMiniaturaAnterior(ruta)]);
}
