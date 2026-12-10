import {exigirPermiso} from '@/lib/autorizacion/server';
import { createClient } from "@/lib/supabase/server";
import {
  BUCKET_DOCUMENTOS_COMPETICIONES,
  eliminarDocumentoStorage,
} from "@/lib/documentoCompeticion";
import type {
  CompeticionDocumento,
  CompeticionDocumentoConUrl,
  TipoDocumentoCompeticion,
} from "@/types/competicionLibreta";

const URL_DOCUMENTO_TTL = 3600;

async function resolverUrlDocumento(ruta: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(BUCKET_DOCUMENTOS_COMPETICIONES)
    .createSignedUrl(ruta, URL_DOCUMENTO_TTL);

  if (error) return null;
  return data.signedUrl;
}

async function conUrl(doc: CompeticionDocumento): Promise<CompeticionDocumentoConUrl> {
  const urlDescarga = await resolverUrlDocumento(doc.ruta_archivo);
  return { ...doc, urlDescarga };
}

export class CompeticionDocumentoRepository {
  static async listarPorCompeticion(
    competicionId: string,
  ): Promise<CompeticionDocumentoConUrl[]> {
    await exigirPermiso("competiciones.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competicion_documentos")
      .select("*")
      .eq("competicion_id", competicionId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    const docs = (data as CompeticionDocumento[]) ?? [];
    return Promise.all(docs.map(conUrl));
  }

  static async crear(input: {
    competicion_id: string;
    tipo: TipoDocumentoCompeticion;
    nombre: string;
    ruta_archivo: string;
    mime_type: string | null;
  }): Promise<CompeticionDocumento> {
    await exigirPermiso("competiciones.documentos");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competicion_documentos")
      .insert(input)
      .select("*")
      .single();

    if (error) throw error;
    return data as CompeticionDocumento;
  }

  static async buscarPorId(id: string): Promise<CompeticionDocumento | null> {
    await exigirPermiso("competiciones.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competicion_documentos")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    return (data as CompeticionDocumento) ?? null;
  }

  static async eliminar(id: string): Promise<void> {
    await exigirPermiso("competiciones.documentos");
    const supabase = await createClient();
    const doc = await this.buscarPorId(id);
    if (!doc) return;

    const { error } = await supabase.from("competicion_documentos").delete().eq("id", id);
    if (error) throw error;

    await eliminarDocumentoStorage(supabase, doc.ruta_archivo);
  }

  static async listarIdsPorCompeticion(competicionId: string): Promise<string[]> {
    await exigirPermiso("competiciones.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competicion_documentos")
      .select("id")
      .eq("competicion_id", competicionId);

    if (error) throw error;
    return (data ?? []).map((row) => row.id as string);
  }
}
