import {exigirPermiso} from '@/lib/autorizacion/server';
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { GimnastaRepository } from "./GimnastaRepository";
import {
  codigoModalidad,
  referenciaConjunto,
} from "@/lib/conjuntos/referenciaConjunto";
import { horariosExpediente } from "@/lib/expediente";
import { seleccionarFichaPdf } from "@/lib/pdf/ficha-alumno";
import type {
  ExpedienteGimnastaDTO,
  ObservacionExpediente,
  ObservacionParaPdf,
  SeccionExpediente,
} from "@/types/expediente";
import type { Modalidad } from "@/lib/dominio";

type GrupoRow = {
  id: string;
  nombre: string;
  sede: string | null;
  entrenador: string | null;
  padre_id: string | null;
  estado: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  dias: unknown;
  horarios: unknown;
};
type ConjuntoRow = {
  id: string;
  numero: number;
  via: string;
  categoria: { nombre: string } | null;
  modalidad: Modalidad | null;
  temporada: { id: string } | null;
  miembros: {
    gimnasta_id: string;
    rol: string | null;
    gimnasta: { nombre: string; apellidos: string; genero: "M" | "F" } | null;
  }[];
};

export class ExpedienteGimnastaRepository {
  /** Lectura bajo demanda: no depende de la página visible de observaciones. */
  static async obtenerParaPdf(
    id: string,
    emitido: string,
    hoy: string,
    internas: boolean,
  ) {
    await exigirPermiso("expedientes.exportar");
    const dto = await this.obtener(id, {
      seccion: "resumen",
      desde: hoy,
      hasta: hoy,
      pagina: 1,
      hoy,
    });
    if (!dto) return null;
    const notas: ObservacionParaPdf[] = [];
    if (internas) {
      const db = await createClient();
      for (let inicio = 0; ; inicio += 200) {
        const { data, error } = await db
          .from("gimnasta_observaciones")
          .select(
            "contenido,autor_nombre,created_at,updated_at,version,anulada",
          )
          .eq("gimnasta_id", id)
          .eq("anulada", false)
          .lte("created_at", emitido)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(inicio, inicio + 199);
        if (error) throw error;
        notas.push(...(data ?? []));
        if ((data?.length ?? 0) < 200) break;
      }
    }
    return {
      ficha: seleccionarFichaPdf(dto, emitido, internas, notas),
      fotoUrl: dto.alumno.urlFotoFull,
    };
  }

  static async obtener(
    id: string,
    opciones: {
      seccion: SeccionExpediente | "completo";
      desde: string;
      hasta: string;
      pagina: number;
      hoy: string;
    },
  ): Promise<ExpedienteGimnastaDTO | null> {
    await exigirPermiso("expedientes.ver");
    const db = await createClient();
    const [sesion, alumno] = await Promise.all([
      db.auth.getUser(),
      GimnastaRepository.buscarPorId(id),
    ]);
    const user = sesion.data.user;
    if (!user || user.is_anonymous) throw new Error("Sesión no disponible.");
    if (!alumno) return null;
    const inicio = (opciones.pagina - 1) * 20;
    const [
      matriculas,
      pertenencias,
      cambios,
      perfil,
      notas,
      asistencias,
      eventos,
    ] = await Promise.all([
      db
        .from("grupo_gimnastas")
        .select("hora_inicio,hora_fin,horarios,grupo:grupos(*)")
        .eq("gimnasta_id", id),
      db
        .from("conjuntos_gimnastas")
        .select("conjunto_id")
        .eq("gimnasta_id", id),
      db
        .from("cambios_horario_grupo")
        .select(
          "id,fecha_inicio,estado,grupo_origen_nombre,grupo_destino_nombre,horario_nuevo",
        )
        .eq("gimnasta_id", id)
        .order("fecha_inicio", { ascending: false }),
      db
        .from("perfiles_internos")
        .select("nombre")
        .eq("id", user.id)
        .maybeSingle(),
      opciones.seccion === "seguimiento" || opciones.seccion === "completo"
        ? db
            .from("gimnasta_observaciones")
            .select(
              "id,contenido,autor_id,autor_nombre,created_at,updated_at,version,anulada,motivo_anulacion,revisiones:gimnasta_observacion_revisiones(id,contenido,version,actor_nombre,created_at)",
            )
            .eq("gimnasta_id", id)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(inicio, inicio + 20)
        : Promise.resolve({ data: [], error: null }),
      opciones.seccion === "seguimiento" || opciones.seccion === "completo"
        ? db
            .from("asistencias")
            .select(
              "id,grupo_id,fecha,estado,observaciones,grupo:grupos(nombre)",
            )
            .eq("gimnasta_id", id)
            .gte("fecha", opciones.desde)
            .lte("fecha", opciones.hasta)
            .order("fecha", { ascending: false })
            .range(0, 999)
        : Promise.resolve({ data: [], error: null }),
      opciones.seccion === "historial" || opciones.seccion === "completo"
        ? db
            .from("gimnasta_expediente_eventos")
            .select("id,tipo,detalle,actor_nombre,created_at")
            .eq("gimnasta_id", id)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(inicio, inicio + 20)
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const resultado of [
      matriculas,
      pertenencias,
      cambios,
      perfil,
      notas,
      asistencias,
      eventos,
    ])
      if (resultado.error) throw resultado.error;
    const gruposRaw = (matriculas.data ?? []) as unknown as {
      hora_inicio: string | null;
      hora_fin: string | null;
      horarios: unknown;
      grupo: GrupoRow | null;
    }[];
    const padresIds = [
      ...new Set(
        gruposRaw.flatMap((m) => (m.grupo?.padre_id ? [m.grupo.padre_id] : [])),
      ),
    ];
    const conjuntoIds = (pertenencias.data ?? []).map(
      (m) => m.conjunto_id as string,
    );
    const [padres, conjuntos, festivos] = await Promise.all([
      padresIds.length
        ? db.from("grupos").select("id,nombre").in("id", padresIds)
        : Promise.resolve({ data: [], error: null }),
      conjuntoIds.length
        ? db
            .from("conjuntos")
            .select(
              "id,numero,via,categoria:categorias(nombre),modalidad:modalidades(*),temporada:temporadas(id),miembros:conjuntos_gimnastas(gimnasta_id,rol,gimnasta:gimnastas(nombre,apellidos,genero))",
            )
            .in("id", conjuntoIds)
        : Promise.resolve({ data: [], error: null }),
      opciones.seccion === "seguimiento" || opciones.seccion === "completo"
        ? db
            .from("festivos")
            .select("fecha,nombre")
            .eq("activo", true)
            .gte("fecha", opciones.desde)
            .lte("fecha", opciones.hasta)
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const resultado of [padres, conjuntos, festivos])
      if (resultado.error) throw resultado.error;
    return {
      alumno: {
        id: alumno.id,
        nombre: alumno.nombre,
        apellidos: alumno.apellidos,
        fecha_nacimiento: alumno.fecha_nacimiento,
        genero: alumno.genero,
        rol_preferido: alumno.rol_preferido,
        activo: alumno.activo,
        en_prueba: alumno.en_prueba,
        matricula_realizada: alumno.matricula_realizada,
        telefono: alumno.telefono,
        telefono_secundario: alumno.telefono_secundario,
        notas: alumno.notas,
        updated_at: alumno.updated_at,
        created_at: alumno.created_at,
        fecha_inactivacion: alumno.fecha_inactivacion,
        urlFoto: alumno.urlFoto,
        urlFotoFull: alumno.urlFotoFull,
      },
      usuarioId: user.id,
      firma: perfil.data?.nombre ?? "",
      grupos: gruposRaw.flatMap((m) =>
        m.grupo
          ? [
              {
                id: m.grupo.id,
                nombre: m.grupo.nombre,
                padre:
                  padres.data?.find((p) => p.id === m.grupo?.padre_id)
                    ?.nombre ?? null,
                sede: m.grupo.sede,
                entrenador: m.grupo.entrenador,
                estado:
                  m.grupo.estado === "archivado" ||
                  (m.grupo.fecha_fin && m.grupo.fecha_fin < opciones.hoy) ||
                  (m.grupo.fecha_inicio && m.grupo.fecha_inicio > opciones.hoy)
                    ? ("histórico" as const)
                    : !alumno.activo
                      ? ("conservada" as const)
                      : ("vigente" as const),
                horarios: horariosExpediente(
                  m.grupo.dias,
                  m.grupo.horarios,
                  m.horarios,
                  m.hora_inicio,
                  m.hora_fin,
                ),
              },
            ]
          : [],
      ),
      conjuntos: ((conjuntos.data ?? []) as unknown as ConjuntoRow[]).map(
        (c) => ({
          id: c.id,
          codigo: referenciaConjunto(
            c.numero,
            codigoModalidad(
              c.modalidad,
              c.miembros.map((m) => m.gimnasta?.genero),
            ),
          ),
          categoria: c.categoria?.nombre ?? "Sin categoría",
          modalidad: c.modalidad?.nombre ?? "Conjunto",
          via: c.via,
          temporada: c.temporada?.id ?? "",
          rol: c.miembros.find((m) => m.gimnasta_id === id)?.rol ?? null,
          companeros: c.miembros
            .filter((m) => m.gimnasta_id !== id && m.gimnasta)
            .map((m) => ({
              id: m.gimnasta_id,
              nombre: `${m.gimnasta!.nombre} ${m.gimnasta!.apellidos}`,
            })),
        }),
      ),
      cambios: cambios.data ?? [],
      observaciones: (notas.data ?? []).slice(
        0,
        20,
      ) as unknown as ObservacionExpediente[],
      masObservaciones: (notas.data?.length ?? 0) > 20,
      asistencias: (asistencias.data ?? []).map((r) => ({
        ...r,
        grupo:
          (r.grupo as unknown as { nombre: string } | null)?.nombre ??
          "Grupo histórico",
        festivo:
          festivos.data?.find((f) => f.fecha === r.fecha)?.nombre ?? null,
      })),
      eventos: (eventos.data ?? []).slice(0, 20),
      masEventos: (eventos.data?.length ?? 0) > 20,
    };
  }
}
