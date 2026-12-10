import {exigirPermiso} from '@/lib/autorizacion/server';
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { createClient } from "@/lib/supabase/server";
import type { ConjuntoDetallado } from "@/lib/dominio";
import type { CompeticionConjuntoParticipante } from "@/types/competicionLibreta";

export class CompeticionConjuntoRepository {
  static async listarParticipantes(competicionId: string): Promise<CompeticionConjuntoParticipante[]> {
    await exigirPermiso("competiciones.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("competiciones_conjuntos")
      .select("*")
      .eq("competicion_id", competicionId)
      .order("created_at", { ascending: true });

    if (error) throw error;
    return (data as CompeticionConjuntoParticipante[]) ?? [];
  }

  static async listarConjuntosDetalle(competicionId: string): Promise<ConjuntoDetallado[]> {
    await exigirPermiso("competiciones.ver");
    const participantes = await this.listarParticipantes(competicionId);
    const conjuntos = await Promise.all(
      participantes.map((p) => ConjuntoRepository.buscarPorId(p.conjunto_id)),
    );
    return conjuntos
      .filter((c): c is ConjuntoDetallado => c !== null)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }

  static async asignar(competicionId: string, conjuntoId: string): Promise<void> {
    await exigirPermiso("competiciones.participantes");
    const supabase = await createClient();
    const { error } = await supabase.from("competiciones_conjuntos").upsert(
      { competicion_id: competicionId, conjunto_id: conjuntoId },
      { onConflict: "competicion_id,conjunto_id", ignoreDuplicates: true },
    );

    if (error) throw error;
  }

  static async quitar(competicionId: string, conjuntoId: string): Promise<void> {
    await exigirPermiso("competiciones.participantes");
    const supabase = await createClient();
    const { error } = await supabase
      .from("competiciones_conjuntos")
      .delete()
      .eq("competicion_id", competicionId)
      .eq("conjunto_id", conjuntoId);

    if (error) throw error;
  }
}
