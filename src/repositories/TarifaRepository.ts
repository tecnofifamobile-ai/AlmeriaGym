import {exigirPermiso} from '@/lib/autorizacion/server';
import { createClient } from "@/lib/supabase/server";

export type PruebaTarifa = "equilibrio" | "dinamico" | "combinado";

export interface Tarifa {
  id: string;
  conjunto_id: string;
  nombre_campeonato: string;
  entrenador: string;
  prueba: PruebaTarifa;
  nombre_excel: string;
  nombre_pdf: string;
  ruta_excel: string;
  ruta_pdf: string;
  created_at: string;
}

export interface TarifaConUrls extends Tarifa {
  urlExcel: string | null;
  urlPdf: string | null;
}

const BUCKET = "tarifas";

export class TarifaRepository {
  static async listarPorConjunto(conjuntoId: string): Promise<TarifaConUrls[]> {
    await exigirPermiso("conjuntos.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("tarifas")
      .select("*")
      .eq("conjunto_id", conjuntoId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const tarifas = (data as Tarifa[]) ?? [];

    return Promise.all(
      tarifas.map(async (t) => {
        const [excel, pdf] = await Promise.all([
          supabase.storage.from(BUCKET).createSignedUrl(t.ruta_excel, 3600),
          supabase.storage.from(BUCKET).createSignedUrl(t.ruta_pdf, 3600),
        ]);
        return {
          ...t,
          urlExcel: excel.data?.signedUrl ?? null,
          urlPdf: pdf.data?.signedUrl ?? null,
        };
      }),
    );
  }

  static async contarPorConjunto(conjuntoId: string): Promise<number> {
    await exigirPermiso("conjuntos.ver");
    const supabase = await createClient();
    const { count, error } = await supabase
      .from("tarifas")
      .select("*", { count: "exact", head: true })
      .eq("conjunto_id", conjuntoId);

    if (error) throw error;
    return count ?? 0;
  }

  static async crear(input: {
    conjunto_id: string;
    nombre_campeonato: string;
    entrenador: string;
    prueba: PruebaTarifa;
    nombre_excel: string;
    nombre_pdf: string;
    ruta_excel: string;
    ruta_pdf: string;
  }): Promise<Tarifa> {
    await exigirPermiso("conjuntos.tarifas");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("tarifas")
      .insert(input)
      .select()
      .single();

    if (error) throw error;
    return data as Tarifa;
  }

  static async eliminar(id: string): Promise<void> {
    await exigirPermiso("conjuntos.tarifas");
    const supabase = await createClient();

    const { data: tarifa, error: fetchError } = await supabase
      .from("tarifas")
      .select("ruta_excel, ruta_pdf")
      .eq("id", id)
      .single();

    if (fetchError) throw fetchError;

    await supabase.storage
      .from(BUCKET)
      .remove([tarifa.ruta_excel, tarifa.ruta_pdf]);

    const { error } = await supabase.from("tarifas").delete().eq("id", id);
    if (error) throw error;
  }

  static async eliminarVarias(ids: string[]): Promise<void> {
    await exigirPermiso("conjuntos.tarifas");
    if (ids.length === 0) return;
    for (const id of ids) {
      await TarifaRepository.eliminar(id);
    }
  }
}
