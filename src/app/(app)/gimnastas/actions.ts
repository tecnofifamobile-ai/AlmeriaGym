"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath, updateTag } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { esArchivoFoto } from "@/lib/fotoGimnasta";
import { subirFotoGimnasta } from "@/lib/fotoGimnasta.server";
import { GimnastaRepository } from "@/repositories/GimnastaRepository";
import { gimnastaSchema } from "@/validators/gimnasta.schema";
import { CACHE_TAGS } from "@/lib/cacheTags";
import { z } from "zod";
import { conservarCamposHistoricos } from "@/lib/gimnastas/conservarCamposHistoricos";

export type ActionState = {
  error?: string;
  success?: string;
  version?: string;
};

function revalidarGimnastas(id?: string) {
  updateTag(CACHE_TAGS.gimnastas);
  updateTag(CACHE_TAGS.grupos);
  revalidatePath("/gimnastas");
  revalidatePath("/conjuntos");
  if (id) { revalidatePath(`/gimnastas/${id}`); revalidatePath(`/gimnastas/${id}/editar`); }
}

async function procesarFotoOpcional(
  gimnastaId: string,
  formData: FormData,
  rutaAnterior?: string | null,
): Promise<string | null> {
  const foto = formData.get("foto");
  if (!esArchivoFoto(foto)) return null;

  const supabase = await createClient();
  const ruta = await subirFotoGimnasta(supabase, gimnastaId, foto, rutaAnterior);
  await GimnastaRepository.actualizarRutaFoto(gimnastaId, ruta);
  return ruta;
}

export async function crearGimnastaAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = gimnastaSchema.safeParse({
    nombre: formData.get("nombre"),
    apellidos: formData.get("apellidos"),
    fecha_nacimiento: formData.get("fecha_nacimiento"),
    genero: formData.get("genero"),
    rol_preferido: formData.get("rol_preferido") || null,
    matricula_realizada: formData.get("matricula_realizada") === "on",
    telefono: formData.get("telefono") || null,
    telefono_secundario: String(formData.get("telefono_secundario") || "").trim() || null,
    dni_nie_pasaporte: formData.get("dni_nie_pasaporte") || null,
    fecha_caducidad_documento: formData.get("fecha_caducidad_documento") || null,
    en_prueba: formData.get("en_prueba") === "true",
    max_dias_prueba: formData.get("max_dias_prueba") ? parseInt(formData.get("max_dias_prueba") as string) : 2,
    activo: formData.get("activo") === "true",
    notas: formData.get("notas") || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    const gimnasta = await GimnastaRepository.crear({
      ...parsed.data,
      rol_preferido: parsed.data.rol_preferido ?? null,
      matricula_realizada: parsed.data.matricula_realizada ?? false,
      telefono: parsed.data.telefono ?? null,
      telefono_secundario: parsed.data.telefono_secundario ?? null,
      dni_nie_pasaporte: parsed.data.dni_nie_pasaporte ?? null,
      fecha_caducidad_documento: parsed.data.fecha_caducidad_documento ?? null,
      en_prueba: parsed.data.en_prueba ?? false,
      max_dias_prueba: parsed.data.max_dias_prueba ?? 2,
      activo: parsed.data.activo ?? true,
      notas: parsed.data.notas ?? null,
      ruta_foto: null,
    });

    try {
      await procesarFotoOpcional(gimnasta.id, formData);
    } catch (fotoError) {
      Sentry.captureException(fotoError);
      revalidarGimnastas(gimnasta.id);
      return {
        success: "Gimnasta creado, pero hubo un error al subir la foto. Puedes intentarlo de nuevo al editar.",
      };
    }

    revalidarGimnastas(gimnasta.id);
    return { success: "Gimnasta creado correctamente." };
  } catch (error) {
    Sentry.captureException(error);
    return { error: "Error al crear el gimnasta. Inténtalo de nuevo." };
  }
}

export async function actualizarGimnastaAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.is_anonymous) return { error: "Inicia sesión con una cuenta del club." };
  const version = z.iso.datetime({ offset: true }).safeParse(formData.get("version"));
  if (!z.uuid().safeParse(id).success || !version.success) return { error: "Recarga la ficha antes de editarla." };
  const parsed = gimnastaSchema.safeParse({
    nombre: formData.get("nombre"),
    apellidos: formData.get("apellidos"),
    fecha_nacimiento: formData.get("fecha_nacimiento"),
    genero: formData.get("genero"),
    rol_preferido: formData.get("rol_preferido") || null,
    matricula_realizada: formData.get("matricula_realizada") === "on",
    telefono: formData.get("telefono") || null,
    telefono_secundario: String(formData.get("telefono_secundario") || "").trim() || null,
    dni_nie_pasaporte: formData.get("dni_nie_pasaporte") || null,
    fecha_caducidad_documento: formData.get("fecha_caducidad_documento") || null,
    en_prueba: formData.get("en_prueba") === "true",
    max_dias_prueba: formData.get("max_dias_prueba") ? parseInt(formData.get("max_dias_prueba") as string) : 2,
    activo: formData.get("activo") === "true",
    notas: formData.get("notas") || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    const actual = await GimnastaRepository.buscarPorId(id);
    if (!actual) return { error: "La ficha ya no está disponible." };

    const guardado = await GimnastaRepository.actualizar(id, {
      ...parsed.data,
      rol_preferido: parsed.data.rol_preferido ?? null,
      matricula_realizada: parsed.data.matricula_realizada ?? false,
      telefono: parsed.data.telefono ?? null,
      telefono_secundario: parsed.data.telefono_secundario ?? null,
      dni_nie_pasaporte: parsed.data.dni_nie_pasaporte ?? null,
      fecha_caducidad_documento: parsed.data.fecha_caducidad_documento ?? null,
      en_prueba: parsed.data.en_prueba ?? false,
      max_dias_prueba: parsed.data.max_dias_prueba ?? 2,
      activo: parsed.data.activo ?? true,
      notas: parsed.data.notas ?? null,
      ...conservarCamposHistoricos(formData, actual),
    }, version.data);

    try {
      await procesarFotoOpcional(id, formData, actual?.ruta_foto);
    } catch (fotoError) {
      Sentry.captureException(fotoError);
      revalidarGimnastas(id);
      return {
        version: guardado.updated_at,
        error:
          fotoError instanceof Error
            ? fotoError.message
            : "Error al subir la foto. El resto de datos se guardó correctamente.",
      };
    }

    revalidarGimnastas(id);
    return { success: "Gimnasta actualizado correctamente." };
  } catch (error) {
    Sentry.captureException(error);
    if (error instanceof Error && error.message.startsWith("La ficha ha cambiado")) return { error: error.message };
    return { error: "Error al actualizar el gimnasta. Inténtalo de nuevo." };
  }
}

export async function desactivarGimnastaAction(id: string): Promise<ActionState> {
  try {
    await GimnastaRepository.desactivar(id);
    revalidarGimnastas(id);
    return { success: "Gimnasta desactivado." };
  } catch (error) {
    Sentry.captureException(error);
    return { error: "Error al desactivar el gimnasta." };
  }
}

export async function eliminarGimnastaAction(id: string): Promise<ActionState> {
  try {
    const eliminado = await GimnastaRepository.eliminar(id);
    if (!eliminado) {
      return {
        error:
          "No se puede eliminar: el gimnasta pertenece a uno o más conjuntos. Desactívalo en su lugar.",
      };
    }
    revalidarGimnastas(id);
    return { success: "Gimnasta eliminado definitivamente." };
  } catch (error) {
    Sentry.captureException(error);
    return { error: "Error al eliminar el gimnasta." };
  }
}
