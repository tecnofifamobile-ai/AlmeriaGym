import {exigirAcceso} from '@/lib/autorizacion/server';
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Categoria, Modalidad, Temporada } from "@/lib/dominio";

const fetchCategorias = cache(async (): Promise<Categoria[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categorias")
    .select("*")
    .order("via", { ascending: true })
    .order("orden", { ascending: true });

  if (error) throw error;
  return (data as Categoria[]) ?? [];
});

const fetchModalidades = cache(async (): Promise<Modalidad[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("modalidades")
    .select("*")
    .order("via", { ascending: true })
    .order("orden", { ascending: true });

  if (error) throw error;
  return (data as Modalidad[]) ?? [];
});

const fetchTemporadaActiva = cache(async (): Promise<Temporada | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("temporadas")
    .select("*")
    .eq("activa", true)
    .order("anio_competicion", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return (data as Temporada) ?? null;
});

export class ReferenciaRepository {
  static async categorias(): Promise<Categoria[]> {
    await exigirAcceso();
    return fetchCategorias();
  }

  static async modalidades(): Promise<Modalidad[]> {
    await exigirAcceso();
    return fetchModalidades();
  }

  static async temporadaActiva(): Promise<Temporada | null> {
    await exigirAcceso();
    return fetchTemporadaActiva();
  }
}
