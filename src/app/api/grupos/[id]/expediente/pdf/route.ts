import { NextResponse } from "next/server";
import {PermisoDenegado} from '@/lib/autorizacion/server';
import { z } from "zod";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { ExpedienteGrupoRepository } from "@/repositories/ExpedienteGrupoRepository";
import { generarPdfGrupo } from "@/lib/pdf/expediente-grupo";
import { cargarRecursosFicha, cargarFotosGrupo } from "@/lib/pdf/recursos";
import { nombreArchivoGrupoPdf } from "@/lib/grupos/expedienteGrupo";

export const runtime = "nodejs";
export const maxDuration = 30;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const query = new URL(request.url).searchParams;
  const opciones = z
    .object({ contactos: z.enum(["0", "1"]), conservadas: z.enum(["0", "1"]) })
    .safeParse({
      contactos: query.get("contactos") ?? "0",
      conservadas: query.get("conservadas") ?? "0",
    });
  if (!z.uuid().safeParse(id).success || !opciones.success)
    return NextResponse.json(
      { error: "Descarga no válida." },
      { status: 400, headers },
    );
  const db = await createClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user || user.is_anonymous)
    return NextResponse.json(
      { error: "Inicia sesión para descargar el expediente del grupo." },
      { status: 401, headers },
    );
  try {
    const resultado = await ExpedienteGrupoRepository.obtener(
      id,
      new Date().toISOString(),
      {
        contactos: opciones.data.contactos === "1",
        conservadas: opciones.data.conservadas === "1",
      },
    );
    if (!resultado)
      return NextResponse.json(
        { error: "Grupo no disponible." },
        { status: 404, headers },
      );
    const [recursos, fotos] = await Promise.all([
      cargarRecursosFicha(),
      cargarFotosGrupo(resultado.fotos),
    ]);
    const grupo = resultado.expediente;
    const bytes = await generarPdfGrupo(grupo, recursos, fotos);
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nombreArchivoGrupoPdf(grupo.nombre)}"`,
      },
    });
  } catch (error) {
    if(error instanceof PermisoDenegado) return NextResponse.json({error:error.message},{status:403});
    Sentry.captureException(error, {
      tags: { modulo: "pdf_expediente_grupo" },
    });
    return NextResponse.json(
      { error: "No se pudo generar el expediente. Inténtalo de nuevo." },
      { status: 500, headers },
    );
  }
}
