/**
 * Script de seed del calendario oficial.
 * Ejecutar: npx tsx scripts/seed-competiciones.ts
 *
 * Requiere variables de entorno Supabase (mismas que la app).
 */
import { createClient } from "@supabase/supabase-js";

import { COMPETICIONES_OFICIALES } from "../src/lib/calendario/competicionesOficiales";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL y clave Supabase.");
  process.exit(1);
}

const supabase = createClient(url, key);

async function main() {
  const { error } = await supabase.from("competiciones").upsert(
    COMPETICIONES_OFICIALES.map((c) => ({
      id: c.id,
      temporada_id: c.temporada_id,
      nombre: c.nombre,
      fecha_inicio: c.fecha_inicio,
      fecha_fin: c.fecha_fin,
      nivel: c.nivel,
      es_pico_forma: c.es_pico_forma,
      es_oficial: true,
      notas: c.notas,
      updated_at: new Date().toISOString(),
    })),
    { onConflict: "id" },
  );

  if (error) {
    console.error("Error al sembrar competiciones:", error.message);
    process.exit(1);
  }

  console.log(`✓ ${COMPETICIONES_OFICIALES.length} competiciones oficiales cargadas.`);
}

main();
