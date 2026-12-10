import {exigirPermiso} from '@/lib/autorizacion/server';
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { unstable_cache } from "next/cache";

import { CACHE_TAGS } from "@/lib/cacheTags";
import type { Asistencia, AsistenciaInsert } from "@/types/asistencia";

const obtenerGruposHistoricos = unstable_cache(
  async () => {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("grupos")
      .select("id, padre_id")
      .eq("estado", "archivado");
    if (error) throw error;
    return data || [];
  },
  ["grupos-historicos-asistencia"],
  { revalidate: 3600, tags: [CACHE_TAGS.grupos] },
);

export class AsistenciaRepository {
  static async obtenerPorFechaYGrupo(grupoId: string, fecha: string): Promise<Asistencia[]> {
    await exigirPermiso("asistencia.ver");
    return this.obtenerPorFechaYGrupos([grupoId], fecha);
  }

  static async obtenerPorFechaYGrupos(grupoIds: string[], fecha: string): Promise<Asistencia[]> {
    await exigirPermiso("asistencia.ver");
    if (grupoIds.length === 0) return [];
    const supabase = createServiceClient();
    const idsPadre = new Set(grupoIds);
    const gruposHistoricos = (await obtenerGruposHistoricos())
      .filter((grupo) => grupo.padre_id && idsPadre.has(grupo.padre_id));
    const padrePorHistorico = new Map(
      (gruposHistoricos || []).map(grupo => [grupo.id, grupo.padre_id as string]),
    );
    const idsConsulta = [...new Set([...grupoIds, ...padrePorHistorico.keys()])];
    const { data, error } = await supabase
      .from("asistencias")
      .select("grupo_id, gimnasta_id, fecha, estado, observaciones")
      .in("grupo_id", idsConsulta)
      .eq("fecha", fecha);

    if (error) throw error;
    const consolidadas = new Map<string, Asistencia>();
    for (const asistencia of data || []) {
      const grupoOriginal = asistencia.grupo_id;
      const grupoActual = padrePorHistorico.get(grupoOriginal) || grupoOriginal;
      const clave = `${grupoActual}:${asistencia.gimnasta_id}:${asistencia.fecha}`;
      const normalizada = { ...asistencia, grupo_id: grupoActual } as Asistencia;
      if (!consolidadas.has(clave) || grupoOriginal === grupoActual) consolidadas.set(clave, normalizada);
    }
    return [...consolidadas.values()];
  }

  static async guardar(asistencia: AsistenciaInsert): Promise<void> {
    await exigirPermiso("asistencia.registrar");
    const supabase = await createClient();
    // Upsert para actualizar si ya existe la combinación grupo_id, gimnasta_id, fecha
    const { error } = await supabase
      .from("asistencias")
      .upsert(asistencia, { onConflict: "grupo_id, gimnasta_id, fecha" });
      
    if (error) throw error;
  }

  static async guardarMuchas(asistencias: AsistenciaInsert[]): Promise<void> {
    await exigirPermiso("asistencia.registrar");
    if (asistencias.length === 0) return;
    const supabase = await createClient();
    const { error } = await supabase
      .from("asistencias")
      .upsert(asistencias, { onConflict: "grupo_id,gimnasta_id,fecha" });

    if (error) throw error;
  }

  static async eliminar(grupoId: string, gimnastaId: string, fecha: string): Promise<void> {
    await exigirPermiso("asistencia.eliminar");
    const supabase = await createClient();
    const { error } = await supabase
      .from("asistencias")
      .delete()
      .eq("grupo_id", grupoId)
      .eq("gimnasta_id", gimnastaId)
      .eq("fecha", fecha);
      
    if (error) throw error;
  }

  static async contarAsistenciasPresentes(gimnastasIds: string[]): Promise<Record<string, number>> {
    await exigirPermiso("asistencia.ver");
    if (gimnastasIds.length === 0) return {};
    const supabase = createServiceClient();
    const { data, error } = await supabase.rpc("contar_asistencias_presentes", {
      p_gimnasta_ids: gimnastasIds,
    });
      
    if (error) throw error;
    
    const conteo: Record<string, number> = {};
    for (const id of gimnastasIds) conteo[id] = 0;
    
    if (data) {
      for (const row of data) {
        if (conteo[row.gimnasta_id] !== undefined) {
          conteo[row.gimnasta_id] = Number(row.total);
        }
      }
    }
    
    return conteo;
  }
}
