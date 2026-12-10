import {exigirPermiso} from '@/lib/autorizacion/server';
import { createClient } from "@/lib/supabase/server";
import { unstable_cache } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { CACHE_TAGS } from "@/lib/cacheTags";
import {
  BUCKET_FOTOS_GIMNASTAS,
  construirRutaMiniatura,
} from "@/lib/fotoGimnasta";
import { eliminarFotoGimnasta } from "@/lib/fotoGimnasta.server";
import type {
  Gimnasta,
  GimnastaConFoto,
  GimnastaInsert,
  GimnastaResumen,
  GimnastaUpdate,
} from "@/types/gimnasta";

const URL_FOTO_TTL = 3600;

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const listarResumenSinFotos = unstable_cache(
  async () => {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("gimnastas")
      .select(
        "id,nombre,apellidos,fecha_nacimiento,genero,rol_preferido,matricula_realizada,activo,ruta_foto",
      )
      .order("apellidos", { ascending: true })
      .order("nombre", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
  ["gimnastas-resumen"],
  { revalidate: 300, tags: [CACHE_TAGS.gimnastas] },
);

export async function resolverUrlFotoGimnasta(
  ruta: string | null,
  variante: "avatar" | "completa" = "avatar",
  supabase?: SupabaseClient,
): Promise<string | null> {
  if (!ruta) return null;
  const client = supabase ?? (await createClient());

  const rutaSolicitada = variante === "avatar" ? construirRutaMiniatura(ruta) : ruta;

  const { data, error } = await client.storage
    .from(BUCKET_FOTOS_GIMNASTAS)
    .createSignedUrl(rutaSolicitada, URL_FOTO_TTL);

  if (!error) return data.signedUrl;

  if (variante === "avatar") {
    const fallback = await client.storage
      .from(BUCKET_FOTOS_GIMNASTAS)
      .createSignedUrl(ruta, URL_FOTO_TTL);
    if (!fallback.error) return fallback.data.signedUrl;
  }

  return null;
}

export async function resolverUrlsAvatarGimnastas(
  rutas: string[],
  supabase?: SupabaseClient,
): Promise<Map<string, string | null>> {
  const client = supabase ?? (await createClient());
  const unicas = [...new Set(rutas.filter(Boolean))];
  const resultado = new Map<string, string | null>();
  if (unicas.length === 0) return resultado;

  const lote = await client.storage
    .from(BUCKET_FOTOS_GIMNASTAS)
    .createSignedUrls(unicas.map(construirRutaMiniatura), URL_FOTO_TTL);

  if (!lote.error && lote.data) {
    lote.data.forEach((entrada, indice) => {
      resultado.set(unicas[indice], entrada.error ? null : entrada.signedUrl);
    });
  }

  const faltantes = unicas.filter((ruta) => !resultado.get(ruta));
  if (faltantes.length) {
    const originales = await resolverUrlsFotosCompletas(faltantes, client);
    originales.forEach((url, ruta) => resultado.set(ruta, url));
  }
  return resultado;
}

async function resolverUrlsFotosCompletas(
  rutas: string[],
  supabase: SupabaseClient,
): Promise<Map<string, string | null>> {
  const unicas = [...new Set(rutas.filter(Boolean))];
  const resultado = new Map<string, string | null>();
  if (unicas.length === 0) return resultado;
  const { data, error } = await supabase.storage
    .from(BUCKET_FOTOS_GIMNASTAS).createSignedUrls(unicas, URL_FOTO_TTL);
  if (error) throw error;
  unicas.forEach((ruta, indice) => {
    const entrada = data?.[indice];
    resultado.set(ruta, entrada && !entrada.error ? entrada.signedUrl : null);
  });
  return resultado;
}

async function conFoto<T extends { ruta_foto: string | null }>(
  gimnasta: T,
  supabase: SupabaseClient,
  opciones?: { incluirFull?: boolean },
): Promise<T & { urlFoto: string | null; urlFotoFull: string | null }> {
  const incluirFull = opciones?.incluirFull !== false && !!gimnasta.ruta_foto;
  const [urlFoto, completa] = await Promise.all([
    resolverUrlFotoGimnasta(gimnasta.ruta_foto, "avatar", supabase),
    incluirFull ? resolverUrlFotoGimnasta(gimnasta.ruta_foto, "completa", supabase) : Promise.resolve(null),
  ]);
  const urlFotoFull = incluirFull ? completa : urlFoto;
  return { ...gimnasta, urlFoto, urlFotoFull };
}

export class GimnastaRepository {
  // Called only after verifying the VM's capability for this individual avatar.
  static async firmarFotoPanelWhatsApp(id: string): Promise<string | null> {
    const client = createServiceClient();
    const { data, error } = await client.from("gimnastas").select("ruta_foto").eq("id", id).maybeSingle();
    if (error || !data?.ruta_foto) return null;
    const photo = await client.storage.from(BUCKET_FOTOS_GIMNASTAS)
      .createSignedUrl(construirRutaMiniatura(data.ruta_foto), 300);
    if (!photo.error) return photo.data.signedUrl;
    const original = await client.storage.from(BUCKET_FOTOS_GIMNASTAS).createSignedUrl(data.ruta_foto, 300);
    return original.error ? null : original.data.signedUrl;
  }

  static async listarContactosWhatsApp() {
    await exigirPermiso("whatsapp.ver");
    const supabase = await createClient();
    const { data, error } = await supabase.from("gimnastas")
      .select("id,nombre,apellidos,telefono,activo,ruta_foto").order("nombre");
    if (error) throw error;
    const urls = await resolverUrlsAvatarGimnastas((data || []).flatMap(g => g.ruta_foto ? [g.ruta_foto] : []), supabase);
    return (data || []).map(g => ({ id: g.id, nombre: `${g.nombre} ${g.apellidos}`.trim(),
      telefono: g.telefono, activo: g.activo, foto: g.ruta_foto ? urls.get(g.ruta_foto) ?? null : null }));
  }

  static async listarIdsConGrupo(): Promise<string[]> {
    await exigirPermiso("gimnastas.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("grupo_gimnastas")
      .select("gimnasta_id");

    if (error) throw error;
    return [...new Set((data || []).map((fila) => fila.gimnasta_id))];
  }

  static async listarSinFotos(): Promise<Gimnasta[]> {
    await exigirPermiso("gimnastas.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("gimnastas")
      .select("*")
      .order("apellidos", { ascending: true })
      .order("nombre", { ascending: true });

    if (error) throw error;
    return (data as Gimnasta[]) || [];
  }

  static async listarResumen(): Promise<GimnastaResumen[]> {
    await exigirPermiso("gimnastas.ver");
    const supabase = await createClient();
    const gimnastas = (await listarResumenSinFotos()) as Array<
      Omit<GimnastaResumen, "urlFoto" | "urlFotoFull">
    >;
    const rutas = gimnastas.flatMap(gimnasta => gimnasta.ruta_foto ? [gimnasta.ruta_foto] : []);
    const [urls, completas] = await Promise.all([
      resolverUrlsAvatarGimnastas(rutas, supabase),
      resolverUrlsFotosCompletas(rutas, supabase),
    ]);
    return gimnastas.map((gimnasta) => ({
      ...gimnasta,
      urlFoto: gimnasta.ruta_foto ? urls.get(gimnasta.ruta_foto) ?? null : null,
      urlFotoFull: gimnasta.ruta_foto ? completas.get(gimnasta.ruta_foto) ?? null : null,
    }));
  }

  static async listar(filtros?: {
    activo?: boolean;
    genero?: "M" | "F";
    busqueda?: string;
  }): Promise<GimnastaConFoto[]> {
    await exigirPermiso("gimnastas.ver");
    const supabase = await createClient();

    let query = supabase
      .from("gimnastas")
      .select("*")
      .order("apellidos", { ascending: true })
      .order("nombre", { ascending: true });

    if (filtros?.activo !== undefined) {
      query = query.eq("activo", filtros.activo);
    }

    if (filtros?.genero) {
      query = query.eq("genero", filtros.genero);
    }

    if (filtros?.busqueda) {
      const termino = `%${filtros.busqueda}%`;
      query = query.or(
        `nombre.ilike.${termino},apellidos.ilike.${termino}`,
      );
    }

    const { data, error } = await query;

    if (error) throw error;

    const gimnastas = (data as Gimnasta[]) ?? [];
    const rutas = gimnastas.flatMap(g => g.ruta_foto ? [g.ruta_foto] : []);
    const [avatares, completas] = await Promise.all([
      resolverUrlsAvatarGimnastas(rutas, supabase),
      resolverUrlsFotosCompletas(rutas, supabase),
    ]);
    return gimnastas.map(g => ({
      ...g,
      urlFoto: g.ruta_foto ? avatares.get(g.ruta_foto) ?? null : null,
      urlFotoFull: g.ruta_foto ? completas.get(g.ruta_foto) ?? null : null,
    }));
  }

  static async buscarPorId(id: string): Promise<GimnastaConFoto | null> {
    await exigirPermiso("gimnastas.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("gimnastas")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }

    const gimnasta = data as Gimnasta;
    return conFoto(gimnasta, supabase, { incluirFull: true });
  }

  static async crear(datos: GimnastaInsert): Promise<Gimnasta> {
    await exigirPermiso("gimnastas.crear");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("gimnastas")
      .insert({ ...datos, ruta_foto: datos.ruta_foto ?? null })
      .select()
      .single();

    if (error) throw error;
    return data as Gimnasta;
  }

  static async actualizar(id: string, datos: GimnastaUpdate, version?: string): Promise<Gimnasta> {
    await exigirPermiso("gimnastas.editar");
    const supabase = await createClient();
    let query = supabase
      .from("gimnastas")
      .update({ ...datos, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (version) query = query.eq("updated_at", version);
    const { data, error } = await query.select().maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("La ficha ha cambiado. Recárgala antes de guardar para no sobrescribir cambios de otro usuario.");
    return data as Gimnasta;
  }

  static async actualizarRutaFoto(id: string, ruta: string): Promise<void> {
    await exigirPermiso("gimnastas.editar");
    await GimnastaRepository.actualizar(id, { ruta_foto: ruta });
  }

  static async desactivar(id: string): Promise<void> {
    await exigirPermiso("gimnastas.archivar");
    const supabase = await createClient();
    const { error } = await supabase
      .from("gimnastas")
      .update({ activo: false, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (error) throw error;
  }

  static async eliminar(id: string): Promise<boolean> {
    await exigirPermiso("gimnastas.eliminar");
    const supabase = await createClient();

    const { count, error: countError } = await supabase
      .from("conjuntos_gimnastas")
      .select("*", { count: "exact", head: true })
      .eq("gimnasta_id", id);

    if (countError) throw countError;
    if ((count ?? 0) > 0) return false;

    const gimnasta = await GimnastaRepository.buscarPorId(id);
    if (gimnasta?.ruta_foto) {
      await eliminarFotoGimnasta(supabase, gimnasta.ruta_foto);
    }

    const { error } = await supabase.from("gimnastas").delete().eq("id", id);

    if (error) throw error;
    return true;
  }
}
