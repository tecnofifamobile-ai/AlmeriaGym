import { NextResponse } from "next/server";
import {PermisoDenegado} from '@/lib/autorizacion/server';
import { z } from "zod";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { ExpedienteGimnastaRepository } from "@/repositories/ExpedienteGimnastaRepository";
import { fechaLocalClub } from "@/lib/grupos/cambiosHorario";
import { generarPdfExpediente } from "@/lib/pdf/expediente";
import { cargarFotoFicha, cargarRecursosFicha } from "@/lib/pdf/recursos";
import { nombreArchivoFicha } from "@/lib/pdf/ficha-alumno";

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
  const internas = z
    .enum(["0", "1"])
    .safeParse(new URL(request.url).searchParams.get("internas") ?? "0");
  if (!z.uuid().safeParse(id).success || !internas.success)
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
      { error: "Inicia sesión para descargar la ficha." },
      { status: 401, headers },
    );
  try {
    const resultado = await ExpedienteGimnastaRepository.obtenerParaPdf(
      id,
      new Date().toISOString(),
      fechaLocalClub(),
      internas.data === "1",
    );
    if (!resultado)
      return NextResponse.json(
        { error: "Alumno no disponible." },
        { status: 404, headers },
      );
    const [recursos, foto] = await Promise.all([
      cargarRecursosFicha(),
      cargarFotoFicha(resultado.fotoUrl),
    ]);
    const archivo = await generarPdfExpediente(resultado.ficha, {
      ...recursos,
      foto,
    });
    const { nombre, apellidos } = resultado.ficha.alumno;
    return new NextResponse(Buffer.from(archivo), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nombreArchivoFicha(nombre, apellidos)}"`,
      },
    });
  } catch (error) {
    if(error instanceof PermisoDenegado) return NextResponse.json({error:error.message},{status:403,headers});
    Sentry.captureException(error, { tags: { modulo: "pdf_expediente" } });
    return NextResponse.json(
      { error: "No se pudo generar el PDF. Inténtalo de nuevo." },
      { status: 500, headers },
    );
  }
}
