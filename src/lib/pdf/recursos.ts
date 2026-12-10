import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { RecursosFichaPdf } from "./expediente";

let recursos: Promise<RecursosFichaPdf> | undefined;
export function cargarRecursosFicha() {
  recursos ??= Promise.all([
    readFile(
      path.join(
        process.cwd(),
        "docs/plantillas/expediente/fuentes/NotoSans-Regular.ttf",
      ),
    ),
    readFile(
      path.join(
        process.cwd(),
        "docs/plantillas/expediente/fuentes/NotoSans-Bold.ttf",
      ),
    ),
    readFile(path.join(process.cwd(), "public/logo-cd-stella-maris.png")),
  ]).then(([regular, negrita, escudo]) => ({ regular, negrita, escudo }));
  return recursos;
}

/** Solo URLs firmadas del almacén del club, nunca una URL recibida del navegador. */
export async function cargarFotoFicha(
  urlFirmada: string | null,
  signal?: AbortSignal,
): Promise<Uint8Array | undefined> {
  if (!urlFirmada) return;
  try {
    const url = new URL(urlFirmada);
    const origen = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
    if (
      url.origin !== origen.origin ||
      !url.pathname.startsWith("/storage/v1/object/sign/gimnastas/")
    )
      return;
    const respuesta = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(5000)])
        : AbortSignal.timeout(5000),
    });
    if (
      !respuesta.ok ||
      Number(respuesta.headers.get("content-length") ?? 0) > 10_000_000
    )
      return;
    const imagen = Buffer.from(await respuesta.arrayBuffer());
    if (imagen.length > 10_000_000) return;
    const mascara = Buffer.from(
      '<svg width="360" height="360"><circle cx="180" cy="180" r="180" fill="white"/></svg>',
    );
    return await sharp(imagen, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(360, 360, { fit: "cover" })
      .composite([{ input: mascara, blend: "dest-in" }])
      .png()
      .toBuffer();
  } catch {
    // Una foto ausente/no válida no impide descargar los datos del expediente.
    return;
  }
}

/** Descarga acotada: evita que una foto lenta bloquee un expediente numeroso. */
export async function cargarFotosGrupo(urls: Map<string, string | null>) {
  const fotos = new Map<string, Uint8Array>();
  const entradas = [...urls];
  const signal = AbortSignal.timeout(8000);
  let posicion = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, entradas.length) }, async () => {
      while (posicion < entradas.length && !signal.aborted) {
        const [id, url] = entradas[posicion++];
        const bytes = await cargarFotoFicha(url, signal);
        if (bytes) fotos.set(id, bytes);
      }
    }),
  );
  return fotos;
}
