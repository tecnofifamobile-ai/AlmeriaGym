import {exigirPermiso} from '@/lib/autorizacion/server';
import "server-only";
import { createClient } from "@/lib/supabase/server";
import * as Sentry from "@sentry/nextjs";
import type { ObservacionExpediente } from "@/types/expediente";

export class GimnastaObservacionRepository {
  static async guardar(datos: {
    gimnasta: string;
    contenido: string;
    firma: string;
    observacion?: string;
    version?: number;
    motivo?: string;
  }) {
    await exigirPermiso(datos.motivo ? 'observaciones.anular' : datos.observacion ? 'observaciones.corregir' : 'observaciones.crear');
    const db = await createClient();
    const { data: id, error } = await db.rpc("guardar_observacion_expediente", {
      p_gimnasta: datos.gimnasta,
      p_contenido: datos.contenido,
      p_firma: datos.firma,
      p_observacion: datos.observacion ?? null,
      p_version: datos.version ?? null,
      p_motivo_anulacion: datos.motivo ?? null,
    });
    if (error) {
      if (error.code === "40001")
        throw new Error(
          "La anotación ha cambiado. Recarga la ficha antes de volver a guardar; conserva tu borrador.",
        );
      if (error.code === "42501")
        throw new Error("No tienes permiso para modificar esta anotación.");
      throw error;
    }
    const { data: nota, error: lecturaError } = await db
      .from("gimnasta_observaciones")
      .select(
        "id,contenido,autor_id,autor_nombre,created_at,updated_at,version,anulada,motivo_anulacion,revisiones:gimnasta_observacion_revisiones(id,contenido,version,actor_nombre,created_at)",
      )
      .eq("id", id)
      .eq("gimnasta_id", datos.gimnasta)
      .single();
    // The transaction already committed: a failed read must never invite a duplicate save.
    if (lecturaError) {
      Sentry.captureException(lecturaError);
      return null;
    }
    return nota as unknown as ObservacionExpediente;
  }
}
