import {exigirPermiso,obtenerAcceso} from '@/lib/autorizacion/server';
import { CompeticionDocumentoRepository } from "@/repositories/CompeticionDocumentoRepository";
import { createClient } from "@/lib/supabase/server";
import {
  BUCKET_CARTELES_COMPETICIONES,
  eliminarCartelCompeticion,
} from "@/lib/cartelCompeticion";
import { COMPETICIONES_OFICIALES } from "@/lib/calendario/competicionesOficiales";
import { finEfectivo, parseFechaISO } from "@/lib/calendario/fechas";
import { TEMPORADA_ACTIVA_ID } from "@/lib/temporada";
import type { Competicion, CompeticionConCartel, CompeticionInsert } from "@/types/competicion";

const URL_CARTEL_TTL = 3600;

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function resolverUrlCartel(
  ruta: string | null,
  supabase?: SupabaseClient,
): Promise<string | null> {
  if (!ruta) return null;
  const client = supabase ?? (await createClient());
  const { data, error } = await client.storage
    .from(BUCKET_CARTELES_COMPETICIONES)
    .createSignedUrl(ruta, URL_CARTEL_TTL);

  if (error) return null;
  return data.signedUrl;
}

async function conCartel(
  competicion: Competicion,
  supabase: SupabaseClient,
): Promise<CompeticionConCartel> {
  const urlCartel = await resolverUrlCartel(competicion.ruta_cartel, supabase);
  return { ...competicion, urlCartel };
}

export class CompeticionRepository {
  static async listarConCartelesPorTemporada(temporadaId: string): Promise<CompeticionConCartel[]> {
    await exigirPermiso("competiciones.ver");
    const competiciones = await this.listarPorTemporada(temporadaId);
    const supabase = await createClient();
    return Promise.all(competiciones.map((c) => conCartel(c, supabase)));
  }

  static async listarPorTemporada(temporadaId: string): Promise<Competicion[]> {
    await exigirPermiso("competiciones.ver");
    if((await obtenerAcceso())?.permisos.includes('competiciones.crear')) await this.asegurarOficialesFaltantes(temporadaId);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competiciones")
      .select("*")
      .eq("temporada_id", temporadaId)
      .eq("suprimida", false)
      .order("fecha_inicio", { ascending: true });

    if (error) throw error;
    return (data as Competicion[]) ?? [];
  }

  static async buscarConCartelPorId(id: string): Promise<CompeticionConCartel | null> {
    await exigirPermiso("competiciones.ver");
    const supabase = await createClient();
    const competicion = await this.buscarPorId(id);
    if (!competicion) return null;
    return conCartel(competicion, supabase);
  }

  static async actualizarNotas(id: string, notas: string | null): Promise<void> {
    await exigirPermiso("competiciones.editar");
    const supabase = await createClient();
    const { error } = await supabase
      .from("competiciones")
      .update({ notas, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (error) throw error;
  }

  static async buscarPorId(id: string): Promise<Competicion | null> {
    await exigirPermiso("competiciones.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competiciones")
      .select("*")
      .eq("id", id)
      .eq("suprimida", false)
      .maybeSingle();

    if (error) throw error;
    return (data as Competicion) ?? null;
  }

  private static async buscarPorIdInterno(id: string): Promise<Competicion | null> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competiciones")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    return (data as Competicion) ?? null;
  }

  static async listarEnRango(
    temporadaId: string,
    desde: string,
    hasta: string,
  ): Promise<Competicion[]> {
    await exigirPermiso("competiciones.ver");
    const todas = await this.listarPorTemporada(temporadaId);
    return todas.filter((c) => {
      const fin = finEfectivo(c);
      return c.fecha_inicio <= hasta && fin >= desde;
    });
  }

  static async crear(input: CompeticionInsert): Promise<Competicion> {
    await exigirPermiso("competiciones.crear");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competiciones")
      .insert({
        ...input,
        fecha_fin: input.fecha_fin ?? null,
        es_pico_forma: input.es_pico_forma ?? false,
        es_oficial: input.es_oficial ?? false,
        notas: input.notas ?? null,
        organizador: input.organizador ?? null,
        importancia: input.importancia ?? "media",
        ruta_cartel: input.ruta_cartel ?? null,
      })
      .select("*")
      .single();

    if (error) throw error;
    return data as Competicion;
  }

  static async actualizar(
    id: string,
    input: {
      nombre: string;
      fecha_inicio: string;
      fecha_fin: string | null;
      nivel: Competicion["nivel"];
      es_pico_forma: boolean;
      organizador: string;
      importancia: Competicion["importancia"];
    },
  ): Promise<Competicion> {
    await exigirPermiso("competiciones.editar");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competiciones")
      .update({
        nombre: input.nombre,
        fecha_inicio: input.fecha_inicio,
        fecha_fin: input.fecha_fin,
        nivel: input.nivel,
        es_pico_forma: input.es_pico_forma,
        organizador: input.organizador,
        importancia: input.importancia,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return data as Competicion;
  }

  static async actualizarGoogleEventId(id: string, googleEventId: string | null): Promise<void> {
    await exigirPermiso("competiciones.editar");
    const supabase = await createClient();
    const { error } = await supabase
      .from("competiciones")
      .update({ google_event_id: googleEventId, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (error) throw error;
  }

  static async actualizarRutaCartel(id: string, ruta: string): Promise<void> {
    await exigirPermiso("competiciones.editar");
    const supabase = await createClient();
    const { error } = await supabase
      .from("competiciones")
      .update({ ruta_cartel: ruta, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (error) throw error;
  }

  static async eliminar(id: string): Promise<void> {
    await exigirPermiso("competiciones.eliminar");
    const supabase = await createClient();
    const competicion = await this.buscarPorIdInterno(id);
    if (!competicion) throw new Error("Competición no encontrada.");
    if (competicion.suprimida) return;

    const documentos = await CompeticionDocumentoRepository.listarIdsPorCompeticion(id);
    for (const docId of documentos) {
      await CompeticionDocumentoRepository.eliminar(docId);
    }

    await supabase.from("competiciones_conjuntos").delete().eq("competicion_id", id);

    if (competicion.es_oficial) {
      const { error } = await supabase
        .from("competiciones")
        .update({
          suprimida: true,
          google_event_id: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (error) throw error;
      return;
    }

    const { data, error } = await supabase
      .from("competiciones")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;
    if (!data?.length) throw new Error("No se pudo eliminar la competición.");

    if (competicion.ruta_cartel) {
      await eliminarCartelCompeticion(supabase, competicion.ruta_cartel);
    }
  }

  /**
   * Inserta competiciones oficiales que falten en BD (p. ej. tras un borrado accidental).
   * No modifica las ya existentes para no pisar ediciones del usuario.
   */
  static async asegurarOficialesFaltantes(
    temporadaId = TEMPORADA_ACTIVA_ID,
  ): Promise<number> {
    await exigirPermiso("competiciones.crear");
    const supabase = await createClient();
    const oficiales = COMPETICIONES_OFICIALES.filter((c) => c.temporada_id === temporadaId);
    if (oficiales.length === 0) return 0;

    const { data: existentes, error: selectError } = await supabase
      .from("competiciones")
      .select("id")
      .in(
        "id",
        oficiales.map((c) => c.id),
      );

    if (selectError) throw selectError;

    const idsExistentes = new Set((existentes ?? []).map((r) => r.id as string));
    const faltantes = oficiales.filter((c) => !idsExistentes.has(c.id));
    if (faltantes.length === 0) return 0;

    const { error } = await supabase.from("competiciones").insert(
      faltantes.map((c) => ({
        id: c.id,
        temporada_id: c.temporada_id,
        nombre: c.nombre,
        fecha_inicio: c.fecha_inicio,
        fecha_fin: c.fecha_fin,
        nivel: c.nivel,
        es_pico_forma: c.es_pico_forma,
        es_oficial: true,
        notas: c.notas,
        organizador: c.organizador ?? null,
        importancia: c.importancia ?? "media",
        suprimida: false,
      })),
    );

    if (error) throw error;
    return faltantes.length;
  }

  /**
   * Restaura el calendario oficial inicial (solo uso manual / migraciones).
   * No se invoca al cargar páginas para no pisar ediciones del usuario.
   */
  static async restaurarCalendarioOficial(
    temporadaId = TEMPORADA_ACTIVA_ID,
  ): Promise<number> {
    await exigirPermiso("competiciones.crear");
    const supabase = await createClient();
    const oficiales = COMPETICIONES_OFICIALES.filter(
      (c) => c.temporada_id === temporadaId,
    );

    if (oficiales.length === 0) return 0;

    const { error } = await supabase.from("competiciones").upsert(
      oficiales.map((c) => ({
        id: c.id,
        temporada_id: c.temporada_id,
        nombre: c.nombre,
        fecha_inicio: c.fecha_inicio,
        fecha_fin: c.fecha_fin,
        nivel: c.nivel,
        es_pico_forma: c.es_pico_forma,
        es_oficial: true,
        notas: c.notas,
        organizador: c.organizador ?? null,
        importancia: c.importancia ?? "media",
        suprimida: false,
      })),
      { onConflict: "id" },
    );

    if (error) throw error;
    return oficiales.length;
  }

  /** @deprecated Usar restaurarCalendarioOficial solo de forma manual. */
  static async asegurarCalendarioOficial(temporadaId = TEMPORADA_ACTIVA_ID): Promise<number> {
    await exigirPermiso("competiciones.ver");
    return this.restaurarCalendarioOficial(temporadaId);
  }

  static duracionDias(competicion: Competicion): number {
    const inicio = parseFechaISO(competicion.fecha_inicio);
    const fin = parseFechaISO(finEfectivo(competicion));
    return Math.round((fin.getTime() - inicio.getTime()) / 86_400_000) + 1;
  }
}
