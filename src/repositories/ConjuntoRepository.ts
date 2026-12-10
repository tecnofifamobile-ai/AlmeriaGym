import {exigirPermiso} from '@/lib/autorizacion/server';
import { createClient } from "@/lib/supabase/server";
import { ordenarMiembrosPorRol } from "@/lib/conjuntos/ordenarMiembros";
import { codigoModalidad, referenciaConjunto } from "@/lib/conjuntos/referenciaConjunto";
import { resolverUrlFotoGimnasta } from "@/repositories/GimnastaRepository";
import type { Conjunto, ConjuntoDetallado, RolAcro, Via } from "@/lib/dominio";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

interface CrearConjuntoInput {
  nombre: string;
  prefijo: string;
  temporada_id: string;
  via: Via;
  categoria_id: string;
  modalidad_id: string;
  valido: boolean;
  errores_validacion: string[];
  miembros: Array<{
    gimnasta_id: string;
    rol: RolAcro | null;
    posicion: number;
  }>;
}

type GimnastaMiembroRow = {
  id: string;
  nombre: string;
  apellidos: string;
  ruta_foto: string | null;
  fecha_nacimiento?: string;
  genero?: "M" | "F";
};

async function mapearMiembros(
  filas: Array<{
    rol: RolAcro | null;
    posicion: number | null;
    gimnasta: GimnastaMiembroRow | null;
  }>,
  supabase: SupabaseClient,
  opciones?: { incluirFull?: boolean },
) {
  const miembros = ordenarMiembrosPorRol(
    (filas ?? [])
      .filter((m) => m.gimnasta)
      .map((m) => ({
        gimnasta: m.gimnasta!,
        rol: m.rol,
        posicion: m.posicion,
      })),
  );

  return Promise.all(
    miembros.map(async ({ gimnasta, rol, posicion }) => {
      const urlFoto = await resolverUrlFotoGimnasta(gimnasta.ruta_foto, "avatar", supabase);
      const urlFotoFull =
        opciones?.incluirFull === false || !gimnasta.ruta_foto
          ? urlFoto
          : await resolverUrlFotoGimnasta(gimnasta.ruta_foto, "completa", supabase);
      return {
        gimnasta_id: gimnasta.id,
        nombre: gimnasta.nombre,
        apellidos: gimnasta.apellidos,
        urlFoto,
        urlFotoFull,
        fecha_nacimiento: gimnasta.fecha_nacimiento,
        genero: gimnasta.genero,
        rol,
        posicion,
      };
    }),
  );
}

export class ConjuntoRepository {
  static async listarParaDashboard(): Promise<ConjuntoDetallado[]> {
    await exigirPermiso("conjuntos.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("conjuntos")
      .select(`
        id, numero, nombre, temporada_id, via, categoria_id, modalidad_id, valido,
        errores_validacion, created_at, updated_at,
        categoria:categorias(*),
        modalidad:modalidades(*),
        conjuntos_gimnastas(
          rol, posicion,
          gimnasta:gimnastas(id, nombre, apellidos, genero)
        )
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return ((data || []) as unknown as Array<Conjunto & {
      categoria: ConjuntoDetallado["categoria"];
      modalidad: ConjuntoDetallado["modalidad"];
      conjuntos_gimnastas: Array<{
        rol: RolAcro | null;
        posicion: number | null;
        gimnasta: Pick<GimnastaMiembroRow, "id" | "nombre" | "apellidos" | "genero"> | null;
      }>;
    }>).map(row => ({
      ...row,
      nombre: referenciaConjunto(row.numero, codigoModalidad(row.modalidad, row.conjuntos_gimnastas.map(m => m.gimnasta?.genero))),
      miembros: (row.conjuntos_gimnastas || [])
        .filter(miembro => miembro.gimnasta)
        .map(miembro => ({
          gimnasta_id: miembro.gimnasta!.id,
          nombre: miembro.gimnasta!.nombre,
          apellidos: miembro.gimnasta!.apellidos,
          rol: miembro.rol,
          posicion: miembro.posicion,
        })),
    }));
  }

  static async listar(): Promise<ConjuntoDetallado[]> {
    await exigirPermiso("conjuntos.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("conjuntos")
      .select(
        `*,
        categoria:categorias(*),
        modalidad:modalidades(*),
        conjuntos_gimnastas(
          rol,
          posicion,
          gimnasta:gimnastas(id, nombre, apellidos, ruta_foto, genero)
        )`,
      )
      .order("created_at", { ascending: false });

    if (error) throw error;

    type Row = Conjunto & {
      categoria: ConjuntoDetallado["categoria"];
      modalidad: ConjuntoDetallado["modalidad"];
      conjuntos_gimnastas: Array<{
        rol: RolAcro | null;
        posicion: number | null;
        gimnasta: GimnastaMiembroRow | null;
      }>;
    };

    return Promise.all(
      ((data as Row[]) ?? []).map(async (row) => ({
        ...row,
        nombre: referenciaConjunto(row.numero, codigoModalidad(row.modalidad, row.conjuntos_gimnastas.map(m => m.gimnasta?.genero))),
        miembros: await mapearMiembros(row.conjuntos_gimnastas ?? [], supabase, {
          incluirFull: false,
        }),
      })),
    );
  }

  static async buscarPorId(id: string): Promise<ConjuntoDetallado | null> {
    await exigirPermiso("conjuntos.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("conjuntos")
      .select(
        `*,
        categoria:categorias(*),
        modalidad:modalidades(*),
        conjuntos_gimnastas(
          rol,
          posicion,
          gimnasta:gimnastas(id, nombre, apellidos, ruta_foto, fecha_nacimiento, genero)
        )`,
      )
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    type Row = Conjunto & {
      categoria: ConjuntoDetallado["categoria"];
      modalidad: ConjuntoDetallado["modalidad"];
      conjuntos_gimnastas: Array<{
        rol: RolAcro | null;
        posicion: number | null;
        gimnasta: GimnastaMiembroRow | null;
      }>;
    };

    const row = data as Row;
    return {
      ...row,
      nombre: referenciaConjunto(row.numero, codigoModalidad(row.modalidad, row.conjuntos_gimnastas.map(m => m.gimnasta?.genero))),
      miembros: await mapearMiembros(row.conjuntos_gimnastas ?? [], supabase, {
        incluirFull: true,
      }),
    };
  }

  /** IDs de gimnastas ya asignados a algún conjunto de la temporada (validación v1.1). */
  static async gimnastasAsignados(temporadaId: string): Promise<string[]> {
    await exigirPermiso("conjuntos.ver");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("conjuntos")
      .select("conjuntos_gimnastas(gimnasta_id)")
      .eq("temporada_id", temporadaId);

    if (error) throw error;

    type Row = {
      conjuntos_gimnastas: Array<{ gimnasta_id: string }>;
    };
    const ids = new Set<string>();
    for (const row of (data as Row[]) ?? []) {
      for (const m of row.conjuntos_gimnastas ?? []) ids.add(m.gimnasta_id);
    }
    return [...ids];
  }

  static async crear(input: CrearConjuntoInput): Promise<Conjunto> {
    await exigirPermiso("conjuntos.crear");
    const supabase = await createClient();

    const { data: conjunto, error: errorConjunto } = await supabase
      .from("conjuntos")
      .insert({
        nombre: input.nombre,
        temporada_id: input.temporada_id,
        via: input.via,
        categoria_id: input.categoria_id,
        modalidad_id: input.modalidad_id,
        valido: input.valido,
        errores_validacion: input.errores_validacion,
      })
      .select()
      .single();

    if (errorConjunto) throw errorConjunto;

    const filas = input.miembros.map((m) => ({
      conjunto_id: conjunto.id,
      gimnasta_id: m.gimnasta_id,
      rol: m.rol,
      posicion: m.posicion,
    }));

    const { error: errorMiembros } = await supabase
      .from("conjuntos_gimnastas")
      .insert(filas);

    if (errorMiembros) {
      await supabase.from("conjuntos").delete().eq("id", conjunto.id);
      throw errorMiembros;
    }

    return { ...conjunto, nombre: referenciaConjunto(conjunto.numero, input.prefijo) } as Conjunto;
  }

  static async eliminar(id: string): Promise<void> {
    await exigirPermiso("conjuntos.eliminar");
    const supabase = await createClient();
    const { error } = await supabase.from("conjuntos").delete().eq("id", id);
    if (error) throw error;
  }
}
