import {exigirPermiso,obtenerAcceso} from '@/lib/autorizacion/server';
import { createClient } from "@/lib/supabase/server";
import { unstable_cache } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { CACHE_TAGS } from "@/lib/cacheTags";
import { cache } from "react";
import type { GrupoOrigenWhatsApp } from "@/lib/whatsapp/exportacion";
import { fechaLocalClub, type CambioHorarioGuardado, type GrupoDestinoHorario } from "@/lib/grupos/cambiosHorario";

const hayCambiosVencidos = unstable_cache(async (fecha: string) => {
  const { count, error } = await createServiceClient().from("cambios_horario_grupo")
    .select("id", { count: "exact", head: true }).eq("estado", "pendiente").lte("fecha_inicio", fecha);
  if (error) throw error;
  return Boolean(count);
}, ["cambios-horario-vencidos"], { revalidate: 60, tags: [CACHE_TAGS.grupos] });

const aplicarCambiosVencidos = cache(async () => {
  if(!(await obtenerAcceso())?.permisos.includes('grupos.horarios')) return;
  if (!await hayCambiosVencidos(fechaLocalClub())) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc("aplicar_cambios_horario");
  if (error) throw error;
});
import type { Grupo, GrupoInsert, GrupoUpdate, GrupoConGimnastas, GrupoGimnastaInsert } from "@/types/grupo";

const listarResumenCache = unstable_cache(
  async (_fecha: string) => {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("grupos")
      .select(`
        id, nombre, sede, entrenador, dias, horarios, padre_id, created_at, estado,
        gimnastas:grupo_gimnastas(count)
      `)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  },
  ["grupos-resumen"],
  { revalidate: 300, tags: [CACHE_TAGS.grupos] },
);

const listarAsistenciaCache = unstable_cache(
  async (_fecha: string) => {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("grupos")
      .select(`
        id, nombre, dias, horarios, fecha_inicio, fecha_fin, padre_id, estado,
        padre:grupos!padre_id(id, nombre),
        gimnastas:grupo_gimnastas(
          id, grupo_id, gimnasta_id, hora_inicio, hora_fin, horarios,
          gimnasta:gimnastas(
            id, nombre, apellidos, ruta_foto, en_prueba, max_dias_prueba, activo, fecha_inactivacion
          )
        )
      `)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  },
  ["grupos-asistencia"],
  { revalidate: 300, tags: [CACHE_TAGS.grupos, CACHE_TAGS.gimnastas] },
);

export class GrupoRepository {
  static async listarParaWhatsApp(): Promise<GrupoOrigenWhatsApp[]> {
    await exigirPermiso("whatsapp.ver");
    await aplicarCambiosVencidos();
    const supabase = await createClient();
    const { data, error } = await supabase.from("grupos").select(`
      id, nombre, padre_id, estado, fecha_inicio, fecha_fin, dias, horarios,
      gimnastas:grupo_gimnastas(
        hora_inicio, hora_fin, horarios,
        gimnasta:gimnastas(id, nombre, apellidos, telefono, activo)
      )
    `);
    if (error) throw error;
    return (data || []) as unknown as GrupoOrigenWhatsApp[];
  }

  static async listar(): Promise<Grupo[]> {
    await exigirPermiso("grupos.ver");
    await aplicarCambiosVencidos();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("grupos")
      .select(`
        *,
        gimnastas:grupo_gimnastas(count)
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  static async listarResumen(): Promise<Grupo[]> {
    await exigirPermiso("grupos.ver");
    await aplicarCambiosVencidos();
    return (await listarResumenCache(fechaLocalClub())) as unknown as Grupo[];
  }

  static async listarConGimnastasParaAsistencia(): Promise<Grupo[]> {
    await exigirPermiso("asistencia.ver");
    await aplicarCambiosVencidos();
    const grupos = (await listarAsistenciaCache(fechaLocalClub())) as unknown as Grupo[];
    const idsConSubgrupos = new Set(
      grupos
        .filter((grupo: any) => grupo.estado !== "archivado")
        .map((grupo: any) => grupo.padre_id)
        .filter((padreId: string | null): padreId is string => Boolean(padreId)),
    );

    // Un grupo padre es un contenedor. La asistencia se registra únicamente
    // en subgrupos o en grupos independientes que todavía no tienen hijos.
    return grupos.filter((grupo: any) => grupo.estado !== "archivado" && !idsConSubgrupos.has(grupo.id));
  }

  static async listarSubgruposConGimnastas(padreId: string, incluirArchivados = false): Promise<GrupoConGimnastas[]> {
    await exigirPermiso("grupos.ver");
    await aplicarCambiosVencidos();
    const supabase = await createClient();
    let consulta = supabase
      .from("grupos")
      .select(`
        *,
        padre:grupos!padre_id(*),
        gimnastas:grupo_gimnastas(
          *,
          gimnasta:gimnastas(id, nombre, apellidos, genero, telefono, activo, fecha_inactivacion, en_prueba)
        )
      `)
      .eq("padre_id", padreId)
      .order("created_at", { ascending: true });

    if (!incluirArchivados) consulta = consulta.neq("estado", "archivado");
    const { data, error } = await consulta;

    if (error) throw error;
    return (data || []) as unknown as GrupoConGimnastas[];
  }

  static async obtenerPorId(id: string): Promise<GrupoConGimnastas | null> {
    await exigirPermiso("grupos.ver");
    await aplicarCambiosVencidos();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("grupos")
      .select(`
        *,
        padre:grupos!padre_id(*),
        gimnastas:grupo_gimnastas(
          *,
          gimnasta:gimnastas(*)
        )
      `)
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data as any;
  }

  static async crear(grupo: GrupoInsert): Promise<Grupo> {
    await exigirPermiso("grupos.crear");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("grupos")
      .insert(grupo)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async actualizar(id: string, grupo: GrupoUpdate): Promise<Grupo> {
    await exigirPermiso("grupos.editar");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("grupos")
      .update(grupo)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async eliminar(id: string): Promise<void> {
    await exigirPermiso("grupos.eliminar");
    const supabase = await createClient();
    const { error } = await supabase.from("grupos").delete().eq("id", id);
    if (error) throw error;
  }

  static async añadirGimnasta(asignacion: GrupoGimnastaInsert): Promise<void> {
    await exigirPermiso("grupos.matriculas");
    const supabase = await createClient();
    const { error } = await supabase.from("grupo_gimnastas").insert(asignacion);
    if (error) throw error;
  }

  static async añadirGimnastas(asignaciones: GrupoGimnastaInsert[]): Promise<void> {
    await exigirPermiso("grupos.matriculas");
    const supabase = await createClient();
    const { error } = await supabase.from("grupo_gimnastas").insert(asignaciones);
    if (error) throw error;
  }

  static async eliminarGimnasta(id: string): Promise<void> {
    await exigirPermiso("grupos.matriculas");
    const supabase = await createClient();

    // Retirar una matrícula solo cambia la composición actual del subgrupo.
    // La asistencia ya registrada es histórica y nunca debe borrarse aquí.
    const { error } = await supabase.from("grupo_gimnastas").delete().eq("id", id);
    if (error) throw error;
  }

  static async actualizarNoAsisteOctubre(id: string, grupoId: string, noAsiste: boolean): Promise<void> {
    await exigirPermiso("cobros.editar");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("grupo_gimnastas")
      .update({ no_asiste_octubre_2026: noAsiste })
      .eq("id", id)
      .eq("grupo_id", grupoId)
      .select("id")
      .single();
    if (error) throw error;
    if (!data) throw new Error("No se encontró la inscripción");
  }

  static async listarDestinosHorario(): Promise<GrupoDestinoHorario[]> {
    await exigirPermiso("grupos.ver");
    const grupos = await this.listarResumen();
    const padres = new Set(grupos.filter(g => g.estado !== "archivado").map(g => g.padre_id));
    return grupos.filter(g => g.estado !== "archivado" && !padres.has(g.id))
      .map(g => ({ id: g.id, nombre: g.nombre, dias: g.dias || [], horarios: g.horarios || {} }))
      .sort((a,b) => a.nombre.localeCompare(b.nombre, "es"));
  }

  static async listarCambiosHorario(): Promise<CambioHorarioGuardado[]> {
    await exigirPermiso("grupos.ver");
    const supabase = await createClient();
    const { data, error } = await supabase.from("cambios_horario_grupo").select("*").order("created_at");
    if (error) throw error;
    return (data || []) as CambioHorarioGuardado[];
  }

  static async listarParaExportacion(): Promise<GrupoConGimnastas[]> {
    await exigirPermiso("grupos.ver");
    await aplicarCambiosVencidos();
    const supabase = await createClient();
    const { data, error } = await supabase.from("grupos").select("*, gimnastas:grupo_gimnastas(*, gimnasta:gimnastas(*))");
    if (error) throw error;
    return (data || []) as unknown as GrupoConGimnastas[];
  }

  static async guardarEdicionAsignacion(datos: {
    id: string; grupoId: string; noAsiste: boolean; mes: string; observacion: string;
    fechaInicio: string | null; grupoDestinoId: string | null; horarios: Record<string, unknown> | null;
  }): Promise<void> {
    await exigirPermiso(datos.fechaInicio || (await obtenerAcceso())?.permisos.includes('grupos.horarios') ? 'grupos.horarios' : 'cobros.editar');
    const supabase = await createClient();
    const { error } = await supabase.rpc("guardar_edicion_asignacion", {
      p_id: datos.id, p_grupo: datos.grupoId, p_no_asiste: datos.noAsiste, p_mes: `${datos.mes}-01`,
      p_observacion: datos.observacion, p_fecha: datos.fechaInicio, p_destino: datos.grupoDestinoId, p_horarios: datos.horarios,
    });
    if (error) throw error;
    // El RPC aplica los cambios vencidos dentro de la misma transacción.
  }

  static async obtenerHorarioDestino(id: string) {
    await exigirPermiso("grupos.ver");
    const supabase = await createClient();
    const { data, error } = await supabase.from("grupos")
      .select("id,dias,horarios").eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  }
}
