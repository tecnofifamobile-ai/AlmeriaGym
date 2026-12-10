import { NextResponse } from "next/server";
import {exigirPermiso,PermisoDenegado} from '@/lib/autorizacion/server';
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { ControlModificacionesRepository as Controles } from "@/repositories/ControlModificacionesRepository";
import { generarExcelModificaciones } from "@/lib/excel/modificaciones-workbook";
import {
  antecedentesActualizados,
  referenciaPagoValida,
} from "@/lib/modificaciones/control";

export const runtime = "nodejs";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return NextResponse.json({ error: "Control no válido" }, { status: 400 });
  const db = await createClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user || user.is_anonymous)
    return NextResponse.json({ error: "Inicia sesión" }, { status: 401 });
  try {
    await exigirPermiso('cobros.exportar');
    const control = await Controles.obtener(id);
    const base = control?.base_id
      ? await Controles.obtener(control.base_id)
      : null;
    if (!control || !base)
      return NextResponse.json(
        { error: "Control no disponible" },
        { status: 404 },
      );
    if (
      control.estado === "borrador" &&
      (control.datos.revisionTarifas !== 1 ||
        control.datos.revisionBajas !== 1 ||
        !referenciaPagoValida(control.datos, base.id))
    )
      return NextResponse.json(
        {
          error:
            "Prepara un control nuevo con los importes del último control enviado a jefatura.",
        },
        { status: 409 },
      );
    if (
      control.estado === "borrador" &&
      !antecedentesActualizados(
        control.datos,
        await Controles.incorporarAntecedentes(base, control.datos),
      )
    )
      return NextResponse.json(
        {
          error:
            "Los antecedentes han cambiado. Descarga un control nuevo desde la acción principal.",
        },
        { status: 409 },
      );
    const plantilla = await readFile(
      path.join(
        process.cwd(),
        "docs",
        "plantillas",
        "PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
      ),
    );
    const archivo = await generarExcelModificaciones(
      plantilla,
      base.datos,
      control.datos,
    );
    return new NextResponse(Buffer.from(archivo), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Control-modificaciones-${control.datos.mes}-${id.slice(0, 8)}.xlsx"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if(error instanceof PermisoDenegado) return NextResponse.json({error:error.message},{status:403});
    Sentry.captureException(error, {
      tags: { modulo: "excel_modificaciones" },
    });
    return NextResponse.json(
      {
        error: "No se pudo generar el Excel. El control guardado se conserva.",
      },
      { status: 500 },
    );
  }
}
