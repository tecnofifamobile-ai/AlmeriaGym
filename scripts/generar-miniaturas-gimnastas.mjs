import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { construirRutaMiniatura, FOTO_MINIATURA_PX, FOTO_MINIATURA_CALIDAD } from "../src/lib/fotoGimnasta.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Faltan las variables de Supabase.");

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: gimnastas, error } = await supabase
  .from("gimnastas")
  .select("ruta_foto")
  .not("ruta_foto", "is", null);
if (error) throw error;

let siguiente = 0;
let creadas = 0;
let fallidas = 0;

async function worker() {
  while (siguiente < gimnastas.length) {
    const indice = siguiente++;
    const ruta = gimnastas[indice].ruta_foto;
    if (!ruta) continue;
    try {
      const { data: original, error: descargaError } = await supabase.storage
        .from("gimnastas")
        .download(ruta);
      if (descargaError) throw descargaError;
      const miniatura = await sharp(Buffer.from(await original.arrayBuffer()))
        .rotate()
        .resize(FOTO_MINIATURA_PX, FOTO_MINIATURA_PX, { fit: "cover", position: "attention", withoutEnlargement: true })
        .webp({ quality: FOTO_MINIATURA_CALIDAD, effort: 4 })
        .toBuffer();
      const { error: subidaError } = await supabase.storage
        .from("gimnastas")
        .upload(construirRutaMiniatura(ruta), miniatura, {
          upsert: true,
          contentType: "image/webp",
          cacheControl: "3600",
        });
      if (subidaError) throw subidaError;
      creadas++;
    } catch (errorMiniatura) {
      fallidas++;
      console.error(`No se pudo procesar ${ruta}:`, errorMiniatura.message);
    }
  }
}

await Promise.all(Array.from({ length: 5 }, () => worker()));
console.log(JSON.stringify({ total: gimnastas.length, creadas, fallidas }));
if (fallidas > 0) process.exitCode = 1;
