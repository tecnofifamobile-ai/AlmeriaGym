import {exigirPermiso,exigirAcceso} from '@/lib/autorizacion/server';
import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Festivo } from "@/lib/calendario/festivos";

export class FestivoRepository {
  static async listar(): Promise<Festivo[]> {
    await exigirAcceso();
    const supabase = await createClient();
    const { data, error } = await supabase.from("festivos")
      .select("fecha,nombre").eq("activo", true).order("fecha");
    if (error) throw error;
    return data ?? [];
  }

  static async guardar(fecha: string, nombre: string, activo: boolean): Promise<void> {
    await exigirPermiso("configuracion.festivos");
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user || user.is_anonymous) throw new Error("Inicia sesión para editar los festivos.");
    const { error } = await supabase.from("festivos").upsert({
      fecha, nombre, activo, updated_at: new Date().toISOString(),
    }, { onConflict: "fecha" });
    if (error) throw error;
  }
}
