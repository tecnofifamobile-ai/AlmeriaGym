import {exigirPermiso} from '@/lib/autorizacion/server';
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { resolverUrlsAvatarGimnastas } from "./GimnastaRepository";
import {
  componerExpedienteGrupo,
  idsAmbitoGrupo,
  type GrupoExpedienteOrigen,
  type MatriculaExpedienteOrigen,
} from "@/lib/grupos/expedienteGrupo";

export class ExpedienteGrupoRepository {
  static async obtener(
    id: string,
    emitido: string,
    opciones: { contactos: boolean; conservadas: boolean },
  ) {
    await exigirPermiso("grupos.exportar");
    const db = await createClient();
    const {
      data: { user },
      error: sesionError,
    } = await db.auth.getUser();
    if (sesionError || !user || user.is_anonymous)
      throw new Error("Sesión no disponible.");
    const { data: grupos, error } = await db
      .from("grupos")
      .select(
        "id,nombre,padre_id,estado,sede,entrenador,fecha_inicio,fecha_fin,dias,horarios",
      );
    if (error) throw error;
    const lista = (grupos ?? []) as GrupoExpedienteOrigen[];
    if (!lista.some((g) => g.id === id)) return null;
    const ids = [...idsAmbitoGrupo(lista, id)];
    const matriculas: MatriculaExpedienteOrigen[] = [];
    for (let inicio = 0; ; inicio += 500) {
      const { data, error } = await db
        .from("grupo_gimnastas")
        .select(
          "id,grupo_id,gimnasta_id,horarios,hora_inicio,hora_fin,gimnasta:gimnastas(id,nombre,apellidos,fecha_nacimiento,activo,en_prueba,rol_preferido,telefono,telefono_secundario,ruta_foto)",
        )
        .in("grupo_id", ids)
        .order("id")
        .range(inicio, inicio + 499);
      if (error) throw error;
      matriculas.push(
        ...((data ?? []) as unknown as MatriculaExpedienteOrigen[]),
      );
      if ((data?.length ?? 0) < 500) break;
    }
    const { data: cambios, error: cambiosError } = await db
      .from("cambios_horario_grupo")
      .select(
        "nombre,apellidos,fecha_inicio,grupo_origen_nombre,grupo_destino_nombre,estado",
      )
      .in("estado", ["pendiente", "bloqueado"])
      .or(
        `grupo_origen_id.in.(${ids.join(",")}),grupo_destino_id.in.(${ids.join(",")})`,
      )
      .order("fecha_inicio");
    if (cambiosError) throw cambiosError;
    const expediente = componerExpedienteGrupo(
      lista,
      matriculas,
      id,
      emitido,
      opciones,
      (cambios ?? []).map((c) => ({
        nombre: `${c.apellidos}, ${c.nombre}`,
        fecha: c.fecha_inicio,
        origen: c.grupo_origen_nombre,
        destino: c.grupo_destino_nombre,
        estado: c.estado,
      })),
    );
    if (!expediente) return null;
    const integrantes = new Set([
      ...expediente.unidades.flatMap((u) => u.personas.map((p) => p.id)),
      ...expediente.sinGrupo.map((p) => p.id),
      ...expediente.conservadas.flatMap((u) => u.personas.map((p) => p.id)),
    ]);
    const rutas = new Map(
      matriculas.flatMap((m) =>
        m.gimnasta?.ruta_foto && integrantes.has(m.gimnasta.id)
          ? [[m.gimnasta.id, m.gimnasta.ruta_foto] as const]
          : [],
      ),
    );
    const urls = await resolverUrlsAvatarGimnastas(
      [...new Set(rutas.values())],
      db,
    );
    return {
      expediente,
      fotos: new Map(
        [...rutas].map(([id, ruta]) => [id, urls.get(ruta) ?? null]),
      ),
    };
  }
}
