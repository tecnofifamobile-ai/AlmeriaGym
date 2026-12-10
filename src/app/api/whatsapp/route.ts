import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GrupoRepository } from "@/repositories/GrupoRepository";
import { fechaLocalClub } from "@/lib/grupos/cambiosHorario";
import { normalizarTelefono, prepararExportacionWhatsApp } from "@/lib/whatsapp/exportacion";
import { GimnastaRepository } from "@/repositories/GimnastaRepository";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Inicia sesión en AcroStella para consultar los grupos." }, { status: 401, headers });
    const opciones = new URL(request.url).searchParams;
    const panel = opciones.get("panel") === "1";
    const [origen, fichas] = await Promise.all([
      GrupoRepository.listarParaWhatsApp(), panel ? GimnastaRepository.listarContactosWhatsApp() : Promise.resolve([]),
    ]);
    const datos = prepararExportacionWhatsApp(origen, fechaLocalClub(), panel || opciones.get("nombres") === "1");
    const perfiles = panel ? fichas.map(p => ({ ...p, telefono: normalizarTelefono(p.telefono),
      grupos: origen.filter(g => g.estado !== "archivado" && g.gimnastas?.some(m => m.gimnasta?.id === p.id)).map(g => g.nombre) })) : undefined;
    return NextResponse.json({ ...datos, ...(panel ? { perfiles } : {}) }, { headers: {
      ...headers,
      ...(opciones.get("descargar") === "1" ? { "Content-Disposition": `attachment; filename="acrostella-whatsapp-${datos.fecha}.json"` } : {}),
    } });
  } catch {
    return NextResponse.json({ error: "No se pudieron leer los grupos. Inténtalo de nuevo." }, { status: 500, headers });
  }
}
