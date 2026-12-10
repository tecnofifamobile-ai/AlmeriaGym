"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { GrupoRepository } from "@/repositories/GrupoRepository";
import type { GrupoInsert } from "@/types/grupo";
import { CACHE_TAGS } from "@/lib/cacheTags";
import { ErrorHorarioAsignacion, leerHorarioAsignacion } from "@/lib/grupos/horarioAsignacion";
import { errorEsperadoEdicionAsignacion } from "@/lib/grupos/errorEdicionAsignacion";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

function invalidarGrupos() {
  updateTag(CACHE_TAGS.grupos);
}

type Horario = { hora_inicio?: string; hora_fin?: string };
type Horarios = Record<string, Horario>;

function esCategoriaGeneral(grupo: { nombre?: string | null }) {
  return grupo.nombre === "Grupo de Club" || grupo.nombre === "Grupo de Escuela";
}

function leerHorarios(formData: FormData): Horarios {
  const valor = formData.get("horarios");
  if (typeof valor !== "string" || !valor) return {};
  try {
    const horarios = JSON.parse(valor);
    return horarios && typeof horarios === "object" && !Array.isArray(horarios) ? horarios : {};
  } catch {
    throw new Error("El horario no tiene un formato válido");
  }
}

function limitarHorarios(horarios: Horarios, dias: string[]) {
  return Object.fromEntries(
    dias
      .filter(dia => horarios[dia]?.hora_inicio && horarios[dia]?.hora_fin)
      .map(dia => [dia, horarios[dia]]),
  );
}

export async function crearGrupo(formData: FormData) {
  let dias = formData.getAll("dias") as string[];
  let horarios = leerHorarios(formData);
  const tiene_limite = formData.get("tiene_limite") === "true";
  let fecha_inicio = tiene_limite ? formData.get("fecha_inicio") as string : null;
  let fecha_fin = tiene_limite ? formData.get("fecha_fin") as string : null;
  const padre_id = formData.get("padre_id") as string;

  let sede = formData.get("sede") as string;
  let entrenador = formData.get("entrenador") as string;
  let telefono_contacto = formData.get("telefono_contacto") as string;

  if (padre_id) {
    const padre = await GrupoRepository.obtenerPorId(padre_id) as any;
    if (!padre) throw new Error("El grupo padre no existe");
    if (padre.padre_id) throw new Error("No se pueden crear subgrupos dentro de otro subgrupo");

    if (esCategoriaGeneral(padre)) {
      horarios = limitarHorarios(horarios, dias);
    } else {
      if (!dias.length && Array.isArray(padre.dias)) dias = [...padre.dias];
      horarios = limitarHorarios(Object.keys(horarios).length ? horarios : (padre.horarios || {}), dias);
      sede = padre.sede || "";
      entrenador = padre.entrenador || "";
      telefono_contacto = padre.telefono_contacto || "";
      fecha_inicio = fecha_inicio || padre.fecha_inicio || null;
      fecha_fin = fecha_fin || padre.fecha_fin || null;
    }
  } else {
    horarios = limitarHorarios(horarios, dias);
  }

  const grupo: GrupoInsert = {
    nombre: formData.get("nombre") as string,
    sede,
    entrenador,
    telefono_contacto,
    dias: dias,
    horarios: horarios,
    fecha_inicio: fecha_inicio || null,
    fecha_fin: fecha_fin || null,
    padre_id: padre_id || null,
  };

  await GrupoRepository.crear(grupo);
  invalidarGrupos();
  revalidatePath("/grupos");
  redirect("/grupos");
}

export async function asignarGimnasta(grupoId: string, formData: FormData) {
  const gimnasta_ids = formData.getAll("gimnasta_ids") as string[];
  if (!gimnasta_ids.length) throw new Error("Selecciona al menos un gimnasta.");
  const grupo = await GrupoRepository.obtenerPorId(grupoId) as any;
  if (!grupo) throw new Error("El grupo no existe");
  const horarios = leerHorarioAsignacion(formData, grupo);
  const subgrupos = await GrupoRepository.listarSubgruposConGimnastas(grupoId);
  if (subgrupos.length) {
    throw new Error("Los gimnastas deben asignarse a un grupo de entrenamiento, no a la categoría padre");
  }

  if (grupo.padre_id) {
    const hermanos = await GrupoRepository.listarSubgruposConGimnastas(grupo.padre_id);
    const ocupados = new Set(
      hermanos
        .filter((hermano: any) => hermano.id !== grupoId)
        .flatMap((hermano: any) => (hermano.gimnastas || []).map((asignacion: any) => asignacion.gimnasta_id)),
    );
    const repetidos = gimnasta_ids.filter(id => ocupados.has(id));
    if (repetidos.length) {
      throw new Error("Algún gimnasta ya pertenece a otro grupo de entrenamiento de la misma categoría");
    }
  }

  const asignaciones = gimnasta_ids.map(id => ({
    grupo_id: grupoId,
    gimnasta_id: id,
    horarios,
    no_asiste_octubre_2026: formData.get("no_asiste_octubre_2026") === "on",
  }));

  if (asignaciones.length > 0) {
    await GrupoRepository.añadirGimnastas(asignaciones);
  }

  invalidarGrupos();
  revalidatePath(`/grupos/${grupoId}`);
}

const CambioCobroOctubre = z.object({
  id: z.uuid(),
  grupoId: z.uuid(),
  noAsiste: z.boolean(),
});

export async function guardarEdicionAsignacion(id: string, grupoId: string, formData: FormData): Promise<{ error?: string; success?: true }> {
  const parsed = z.object({
    id: z.uuid(), grupoId: z.uuid(),
    mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    observacion: z.string().max(8000),
  }).safeParse({ id, grupoId, mes: formData.get("mes_observacion"), observacion: String(formData.get("observacion") || "").trim() });
  if (!parsed.success) return { error: "Revisa el mes y los datos de la matrícula (observación: máximo 8000 caracteres)." };
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error?.status === 429) return { error: "Hay demasiadas solicitudes. Espera unos segundos y vuelve a guardar; tus datos se conservan." };
    if (error || !user || user.is_anonymous) return { error: "Inicia sesión para editar la matrícula." };
    const programar = formData.get("programar_cambio") === "on";
    const cambio = programar ? z.object({ fecha: z.iso.date(), destino: z.uuid() }).safeParse({
      fecha: formData.get("fecha_inicio"), destino: formData.get("grupo_destino_id"),
    }) : null;
    if (cambio && !cambio.success) return { error: "Selecciona una fecha de inicio y un grupo de destino válidos." };
    const fechaInicio = cambio?.success ? cambio.data.fecha : null;
    const grupoDestinoId = cambio?.success ? cambio.data.destino : null;
    let horarios: ReturnType<typeof leerHorarioAsignacion> = null;
    if (programar && grupoDestinoId) {
      // Validate the submitted schedule before any destination read, without applying due changes.
      horarios = leerHorarioAsignacion(formData, {});
      if (!horarios) return { error: "Completa el nuevo horario." };
      const destino = await GrupoRepository.obtenerHorarioDestino(grupoDestinoId);
      if (!destino) return { error: "El grupo de destino no existe." };
      horarios = leerHorarioAsignacion(formData, destino as { dias?: string[]; horarios?: Record<string, unknown> });
    }
    await GrupoRepository.guardarEdicionAsignacion({ ...parsed.data, noAsiste: formData.get("no_asiste") === "on", fechaInicio, grupoDestinoId, horarios });
    invalidarGrupos();
    revalidatePath("/grupos");
    revalidatePath(`/grupos/${grupoId}`);
    if (grupoDestinoId && grupoDestinoId !== grupoId) revalidatePath(`/grupos/${grupoDestinoId}`);
    revalidatePath("/asistencia");
    return { success: true };
  } catch (error) {
    if (error instanceof ErrorHorarioAsignacion) return { error: error.message };
    const esperado = errorEsperadoEdicionAsignacion(error);
    if (esperado) return { error: esperado };
    Sentry.captureException(error, { tags: { operacion: "editar_matricula" } });
    return { error: "No se pudo confirmar el guardado. Tus datos se conservan; actualiza el grupo antes de repetir el cambio." };
  }
}

export async function actualizarCobroOctubre(id: string, grupoId: string, noAsiste: boolean) {
  const datos = CambioCobroOctubre.parse({ id, grupoId, noAsiste });
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Inicia sesión para editar el control de cobros");
  await GrupoRepository.actualizarNoAsisteOctubre(datos.id, datos.grupoId, datos.noAsiste);
  invalidarGrupos();
  revalidatePath(`/grupos/${datos.grupoId}`);
}

export async function eliminarAsignacion(id: string, grupoId: string) {
  await GrupoRepository.eliminarGimnasta(id);
  invalidarGrupos();
  revalidatePath(`/grupos/${grupoId}`);
}




export async function updateGrupo(id: string, payload: any) {
  const grupoActual = await GrupoRepository.obtenerPorId(id) as any;
  if (!grupoActual) throw new Error("El grupo no existe");

  let grupoActualizado = { ...payload };
  if (grupoActual.padre_id) {
    const padre = await GrupoRepository.obtenerPorId(grupoActual.padre_id) as any;
    if (!padre) throw new Error("El grupo padre no existe");
    
    // Only update these if they are provided, otherwise keep existing
    const dias = payload.dias !== undefined ? payload.dias : grupoActual.dias;
    const horarios = payload.horarios !== undefined ? limitarHorarios(payload.horarios, dias) : grupoActual.horarios;

    grupoActualizado = esCategoriaGeneral(padre)
      ? { ...payload, dias, horarios }
      : {
          ...payload,
          sede: padre.sede || "",
          entrenador: padre.entrenador || "",
          telefono_contacto: padre.telefono_contacto || "",
          dias,
          horarios,
          fecha_inicio: payload.fecha_inicio !== undefined ? payload.fecha_inicio : grupoActual.fecha_inicio,
          fecha_fin: payload.fecha_fin !== undefined ? payload.fecha_fin : grupoActual.fecha_fin,
        };
  }

  await GrupoRepository.actualizar(id, grupoActualizado);
  if (!grupoActual.padre_id && ('sede' in payload || 'entrenador' in payload || 'telefono_contacto' in payload)) {
    const supabase = await (await import('@/lib/supabase/server')).createClient();
    const updatePayload: any = {};
    if ('sede' in payload) updatePayload.sede = payload.sede;
    if ('entrenador' in payload) updatePayload.entrenador = payload.entrenador;
    if ('telefono_contacto' in payload) updatePayload.telefono_contacto = payload.telefono_contacto;
    
    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabase
        .from('grupos')
        .update(updatePayload)
        .eq('padre_id', id);
      if (error) throw error;
    }
  }
  invalidarGrupos();
  revalidatePath('/grupos');
  revalidatePath('/grupos/' + id);
}


export async function deleteGrupo(id: string) {
  const supabase = await (await import('@/lib/supabase/server')).createClient();
  const [subgrupos, asistencias, asignaciones] = await Promise.all([
    supabase.from('grupos').select('id', { count: 'exact', head: true }).eq('padre_id', id),
    supabase.from('asistencias').select('id', { count: 'exact', head: true }).eq('grupo_id', id),
    supabase.from('grupo_gimnastas').select('id', { count: 'exact', head: true }).eq('grupo_id', id),
  ]);
  if (subgrupos.error) throw subgrupos.error;
  if (asistencias.error) throw asistencias.error;
  if (asignaciones.error) throw asignaciones.error;
  if ((subgrupos.count || 0) > 0) throw new Error("No se puede eliminar un grupo padre que contiene subgrupos");
  if ((asistencias.count || 0) > 0) throw new Error("No se puede eliminar un grupo con historial de asistencia");
  if ((asignaciones.count || 0) > 0) throw new Error("Retira primero las asignaciones actuales del grupo");

  const { error } = await supabase.from('grupos').delete().eq('id', id);
  if (error) throw error;
  invalidarGrupos();
  revalidatePath('/grupos');
}




