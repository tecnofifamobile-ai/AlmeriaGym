export const BUCKET_FOTOS_GIMNASTAS = "gimnastas";
export const FOTO_MINIATURA_PX = 384;
export const FOTO_MINIATURA_CALIDAD = 92;

const TIPOS_PERMITIDOS = new Set(["image/jpeg", "image/png", "image/webp", ]);
const MAX_BYTES = 20 * 1024 * 1024;

export function esArchivoFoto(archivo: unknown): archivo is File {
  return archivo instanceof File && archivo.size > 0;
}

export function validarArchivoFoto(archivo: File): string | null {
  if (!TIPOS_PERMITIDOS.has(archivo.type) ) {
    return "Formato no válido. Usa JPG, PNG, WebP .";
  }
  if (archivo.size > MAX_BYTES) {
    return "La foto no puede superar 20 MB.";
  }
  return null;
}

export function construirRutaFoto(gimnastaId: string, archivo: File): string {
  void archivo;
  return `${gimnastaId}/avatar.webp`;
}

export function construirRutaMiniatura(ruta: string): string {
  const separador = ruta.lastIndexOf("/");
  const carpeta = separador >= 0 ? ruta.slice(0, separador) : ruta;
  return `${carpeta}/avatar-thumb-hd.webp`;
}

export function construirRutaMiniaturaAnterior(ruta: string): string {
  return construirRutaMiniatura(ruta).replace("avatar-thumb-hd.webp", "avatar-thumb.webp");
}





