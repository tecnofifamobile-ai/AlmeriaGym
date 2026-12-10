"use server";

import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { GimnastaObservacionRepository } from "@/repositories/GimnastaObservacionRepository";
import { observacionSchema } from "@/validators/observacion";
import type { ObservacionActionState } from "@/types/expediente";

export async function guardarObservacionAction(
  id: string,
  _prev: ObservacionActionState,
  form: FormData,
): Promise<ObservacionActionState> {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || user.is_anonymous)
    return { error: "Inicia sesión con una cuenta del club." };
  const parsed = observacionSchema.safeParse({
    operacion: form.get("operacion"),
    gimnasta: id,
    contenido: form.get("contenido"),
    firma: form.get("firma"),
    observacion: form.get("observacion") || undefined,
    version: form.get("version") || undefined,
    motivo: form.get("motivo") || undefined,
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  try {
    const observacion = await GimnastaObservacionRepository.guardar(
      parsed.data,
    );
    return {
      observacion,
      firma: parsed.data.firma,
      success: parsed.data.motivo
        ? "Anotación anulada. Se conserva su historial."
        : "Anotación guardada.",
    };
  } catch (error) {
    if (error instanceof Error) return { error: error.message };
    Sentry.captureException(error);
    return { error: "No se pudo guardar. Tu texto sigue en el formulario." };
  }
}
