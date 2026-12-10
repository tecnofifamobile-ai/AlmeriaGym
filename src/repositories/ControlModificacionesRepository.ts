import {exigirPermiso} from '@/lib/autorizacion/server';
import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  gruposEnFecha,
  type CambioHorarioGuardado,
} from "@/lib/grupos/cambiosHorario";
import {
  minutosHorario,
  precioSituacion,
  nombreGrupoControl,
  type InstantaneaControl,
  type SituacionControl,
} from "@/lib/modificaciones/control";
import { importesCombinadoCobros } from "@/lib/modificaciones/pagos";
import {
  calcularPrecioCobro,
  PERIODO_COBRO_COMBINADO,
} from "@/lib/excel/precios-cobro";
import type { ControlModificaciones } from "@/types/controlModificaciones";

type Horario = Record<string, { hora_inicio: string; hora_fin: string }>;
type Alumno = {
  id: string;
  nombre: string;
  apellidos: string;
  telefono: string | null;
  activo: boolean;
  en_prueba: boolean;
  fecha_inactivacion: string | null;
};
type Matricula = {
  id: string;
  grupo_id: string;
  gimnasta_id: string;
  horarios: Horario | null;
  hora_inicio: string | null;
  hora_fin: string | null;
  observaciones_cobro: Record<string, string>;
  no_asiste_octubre_2026?: boolean;
  gimnasta: Alumno | null;
};
type Grupo = {
  id: string;
  nombre: string;
  padre_id: string | null;
  estado: string;
  sede: string | null;
  entrenador: string | null;
  dias: string[];
  horarios: Horario;
  gimnastas: Matricula[];
};

export class ControlModificacionesRepository {
  static async contexto(
    grupoId?: string,
    fecha?: string,
    mes?: string,
    historico = false,
    prepararPagoInicial = false,
  ) {
    await exigirPermiso("cobros.ver");
    const db = await createClient();
    const mesConsulta = mes ?? new Date().toISOString().slice(0, 7);
    const [
      grupos,
      cambios,
      eventos,
      pruebas,
      presencias,
      alumnos,
      pruebasIniciales,
      presenciasIniciales,
    ] = await Promise.all([
      db
        .from("grupos")
        .select(
          "id,nombre,padre_id,estado,sede,entrenador,dias,horarios,gimnastas:grupo_gimnastas(id,grupo_id,gimnasta_id,horarios,hora_inicio,hora_fin,observaciones_cobro,no_asiste_octubre_2026,gimnasta:gimnastas(id,nombre,apellidos,telefono,activo,en_prueba,fecha_inactivacion))",
        ),
      db.from("cambios_horario_grupo").select("*"),
      db
        .from("gimnasta_expediente_eventos")
        .select("gimnasta_id,tipo,created_at")
        .eq("tipo", "ficha_creada"),
      db
        .from("gimnastas_prueba_meses")
        .select("gimnasta_id")
        .eq("mes", `${mesConsulta}-01`),
      db
        .from("asistencias")
        .select("gimnasta_id,fecha")
        .eq("estado", "presente")
        .gte("fecha", `${mesConsulta}-01`)
        .lte("fecha", fecha ?? new Date().toISOString().slice(0, 10))
        .lt(
          "fecha",
          new Date(
            Date.UTC(
              Number(mesConsulta.slice(0, 4)),
              Number(mesConsulta.slice(5)),
              1,
            ),
          )
            .toISOString()
            .slice(0, 10),
        ),
      db.from("gimnastas").select("id,activo,fecha_inactivacion,created_at"),
      prepararPagoInicial
        ? db
            .from("gimnastas_prueba_meses")
            .select("gimnasta_id")
            .eq("mes", "2026-09-01")
        : Promise.resolve({ data: [], error: null }),
      prepararPagoInicial
        ? db
            .from("asistencias")
            .select("gimnasta_id,fecha")
            .eq("estado", "presente")
            .gte("fecha", "2026-09-01")
            .lt("fecha", "2026-10-01")
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const r of [
      grupos,
      cambios,
      eventos,
      pruebas,
      presencias,
      alumnos,
      pruebasIniciales,
      presenciasIniciales,
    ])
      if (r.error) throw r.error;
    const todos = (grupos.data ?? []) as unknown as Grupo[];
    const categorias = todos.filter(
      (g) =>
        !g.padre_id &&
        g.estado !== "archivado" &&
        !/pretemporada/i.test(g.nombre),
    );
    const cabecera = todos.find((g) => g.id === grupoId) ?? categorias[0];
    if (!cabecera || !fecha || !mes) return { categorias, instantanea: null };
    const ids = new Set([cabecera.id]);
    for (let n = -1; n !== ids.size;) {
      n = ids.size;
      for (const g of todos)
        if (g.padre_id && ids.has(g.padre_id)) ids.add(g.id);
    }
    const confirmados = (cambios.data ?? []).filter(
      (c) => c.estado === "aplicado",
    ) as CambioHorarioGuardado[];
    const ubicaciones = gruposEnFecha(todos, confirmados, fecha).filter((g) =>
      ids.has(g.id),
    );
    // La regla del día 10 es compartida con cobros. Para una base histórica no se proyectan fechas posteriores al corte.
    const fechaTarifa = [`${mes}-10`, fecha].sort()[0];
    const tarifas = gruposEnFecha(todos, confirmados, fechaTarifa).filter((g) =>
      ids.has(g.id),
    );
    const horarioDe = (m: Matricula, g: Grupo): Horario =>
      m.horarios && Object.keys(m.horarios).length
        ? m.horarios
        : m.hora_inicio && m.hora_fin
          ? Object.fromEntries(
              (g.dias ?? []).map((d) => [
                d,
                { hora_inicio: m.hora_inicio!, hora_fin: m.hora_fin! },
              ]),
            )
          : (g.horarios ?? {});
    const minutosTarifa = new Map<string, number>();
    for (const g of tarifas)
      for (const m of g.gimnastas)
        minutosTarifa.set(
          m.gimnasta_id,
          (minutosTarifa.get(m.gimnasta_id) ?? 0) +
            minutosHorario(horarioDe(m, g)),
        );
    const pruebasMes = new Set((pruebas.data ?? []).map((p) => p.gimnasta_id));
    const presentes = new Map<string, Set<string>>();
    for (const p of presencias.data ?? [])
      if (p.gimnasta_id) {
        const dias = presentes.get(p.gimnasta_id) ?? new Set<string>();
        dias.add(p.fecha);
        presentes.set(p.gimnasta_id, dias);
      }
    const filas = new Map<string, SituacionControl>();
    const anotaciones: InstantaneaControl["anotaciones"] = [];
    const avisos = new Set<string>();
    if (historico)
      avisos.add(
        "Base reconstruida con el historial disponible del combinado septiembre/octubre. Revisa sus integrantes y horarios antes de confirmarla; las altas técnicas antiguas no acreditan la fecha real de incorporación.",
      );
    for (const g of ubicaciones)
      for (const m of g.gimnastas) {
        const a = m.gimnasta;
        if (!a) continue;
        if (
          historico &&
          eventos.data?.some(
            (e) => e.gimnasta_id === a.id && e.created_at.slice(0, 10) > fecha,
          )
        )
          continue;
        const activo =
          a.activo || !!(a.fecha_inactivacion && a.fecha_inactivacion > fecha);
        const h = horarioDe(m, g);
        const minutos = minutosHorario(h);
        if (!Number.isFinite(minutos) || minutos <= 0)
          avisos.add(
            `${a.apellidos}, ${a.nombre}: revisa el horario; el precio se deja vacío.`,
          );
        const previa = filas.get(a.id);
        const acumulados = (previa?.minutos ?? 0) + minutos;
        const prueba =
          (pruebasMes.has(a.id) ||
            (mes ===
              new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" })
                .format(new Date())
                .slice(0, 7) &&
              a.en_prueba)) &&
          (presentes.get(a.id)?.size ?? 0) <= 2;
        const orden = Object.keys(h).sort((a, b) => a.localeCompare(b, "es"));
        const detalle = orden
          .map(
            (d) =>
              `${d} ${h[d].hora_inicio?.slice(0, 5)}–${h[d].hora_fin?.slice(0, 5)}`,
          )
          .join(", ");
        filas.set(a.id, {
          id: a.id,
          nombre: `${a.apellidos}, ${a.nombre}`,
          telefono: a.telefono ?? "",
          grupos: [previa?.grupos, nombreGrupoControl(g.nombre)]
            .filter(Boolean)
            .join(" + "),
          minutos: acumulados,
          precio: precioSituacion(acumulados, prueba),
          precioMes: precioSituacion(
            minutosTarifa.get(a.id) ?? acumulados,
            prueba,
          ),
          horario: [
            previa?.horario,
            `${nombreGrupoControl(g.nombre)}: ${detalle}`,
          ]
            .filter(Boolean)
            .join("; "),
          activo,
          prueba,
        });
        for (const [periodo, texto] of Object.entries(
          m.observaciones_cobro ?? {},
        ))
          if (texto.trim() && (!historico || periodo <= fecha.slice(0, 7)))
            anotaciones.push({
              tipo: "manual",
              alumnoId: a.id,
              nombre: `${a.apellidos}, ${a.nombre}`,
              fecha: periodo,
              texto,
            });
      }
    for (const g of ubicaciones)
      for (const m of g.gimnastas) {
        const a = m.gimnasta;
        if (
          a &&
          !a.activo &&
          a.fecha_inactivacion &&
          a.fecha_inactivacion <= fecha
        ) {
          if (
            !anotaciones.some(
              (n) => n.alumnoId === a.id && n.texto === "Salida del club",
            )
          )
            anotaciones.push({
              tipo: "baja",
              alumnoId: a.id,
              nombre: `${a.apellidos}, ${a.nombre}`,
              fecha: a.fecha_inactivacion,
              texto: "Salida del club",
            });
        }
      }
    // Las bajas históricas forman parte de la comparación inicial aunque el alumno ya no esté activo.
    const instantanea: InstantaneaControl = {
      version: 1,
      grupo: {
        id: cabecera.id,
        nombre: cabecera.nombre,
        sede: cabecera.sede ?? "",
        profesor: cabecera.entrenador ?? "",
        dias: [...new Set(ubicaciones.flatMap((g) => g.dias ?? []))].join(", "),
      },
      fecha,
      mes,
      filas: [...filas.values()].sort((a, b) =>
        a.nombre.localeCompare(b.nombre, "es"),
      ),
      avisos: [...avisos],
      bajasClub: (alumnos.data ?? [])
        .filter(
          (a) =>
            !a.activo &&
            !!a.fecha_inactivacion &&
            a.fecha_inactivacion <= fecha,
        )
        .map((a) => a.id),
      idsClub: (alumnos.data ?? []).map((a) => a.id),
      revisionAltas: 1,
      revisionTarifas: 1,
      revisionBajas: 1,
      anotaciones,
    };
    if (prepararPagoInicial)
      instantanea.importesCombinado = importesCombinadoCobros(
        todos,
        confirmados,
        ids,
        new Set((pruebasIniciales.data ?? []).map((p) => p.gimnasta_id)),
        presenciasIniciales.data ?? [],
      );
    return { categorias, instantanea };
  }

  static async incorporarAntecedentes(
    base: ControlModificaciones,
    actual: InstantaneaControl,
  ) {
    await exigirPermiso("cobros.ver");
    const db = await createClient();
    const { data, error } = await db
      .from("control_modificaciones_antecedentes")
      .select("id,datos,fuente,constatada_hasta,fecha_baja")
      .eq("referencia_id", base.id)
      .eq("grupo_id", base.grupo_id)
      .lte("constatada_hasta", actual.fecha)
      .order("created_at");
    if (error) throw error;
    const existentes = new Set(base.datos.filas.map((f) => f.id));
    const antecedentes: NonNullable<InstantaneaControl["antecedentes"]> = [];
    for (const fila of data ?? []) {
      const datos = fila.datos as {
        situacion?: SituacionControl;
        nota?: string;
      };
      if (
        !datos.situacion?.grupos?.trim() ||
        existentes.has(datos.situacion.id)
      )
        continue;
      existentes.add(datos.situacion.id);
      antecedentes.push({
        id: fila.id,
        situacion: datos.situacion,
        fuente: fila.fuente,
        constatadaHasta: fila.constatada_hasta,
        fechaBaja: fila.fecha_baja,
        nota: datos.nota,
      });
    }
    const { importesCombinado, ...congelada } = actual;
    const inicial = base.tipo === "base";
    const pagoAnterior =
      actual.pagoAnterior?.controlId === base.id
        ? {
            ...actual.pagoAnterior,
            importes: { ...actual.pagoAnterior.importes },
          }
        : {
            version: 1 as const,
            controlId: base.id,
            periodo: inicial ? PERIODO_COBRO_COMBINADO : base.datos.mes,
            importes: Object.fromEntries(
              base.datos.filas.map((f) => [
                f.id,
                inicial
                  ? (importesCombinado?.[f.id] ?? (f.prueba ? 0 : null))
                  : f.precio,
              ]),
            ),
          };
    for (const a of antecedentes) {
      // Las bajas eliminadas conservan sus horas acreditadas: se aplica la misma tarifa del periodo.
      if (pagoAnterior.importes[a.situacion.id] === undefined)
        pagoAnterior.importes[a.situacion.id] = inicial
          ? Number.parseFloat(
              calcularPrecioCobro({
                minutosSemanales: a.situacion.minutos,
                mes: 9,
                year: 2026,
                esGrupoPretemporada: false,
              }),
            ) || null
          : a.situacion.precio;
    }
    return {
      ...congelada,
      revisionBajas: 1 as const,
      antecedentes,
      pagoAnterior,
    };
  }

  static async listar(grupoId: string): Promise<ControlModificaciones[]> {
    await exigirPermiso("cobros.ver");
    const db = await createClient();
    const { data, error } = await db
      .from("controles_modificaciones")
      .select("*")
      .eq("grupo_id", grupoId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as unknown as ControlModificaciones[];
  }
  static async ultimaReferencia(
    grupoId: string,
  ): Promise<ControlModificaciones | null> {
    await exigirPermiso("cobros.ver");
    const db = await createClient();
    const { data, error } = await db
      .from("controles_modificaciones")
      .select("*")
      .eq("grupo_id", grupoId)
      .eq("estado", "aplicado")
      .order("aplicado_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data as ControlModificaciones | null;
  }
  static async obtener(id: string): Promise<ControlModificaciones | null> {
    await exigirPermiso("cobros.ver");
    const db = await createClient();
    const { data, error } = await db
      .from("controles_modificaciones")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data as ControlModificaciones | null;
  }
  static async guardar(
    grupoId: string,
    baseId: string | null,
    referencia: string,
    datos: InstantaneaControl,
  ) {
    await exigirPermiso("cobros.preparar");
    const db = await createClient();
    const { data, error } = await db.rpc("guardar_control_modificaciones", {
      p_grupo: grupoId,
      p_base: baseId,
      p_referencia: referencia,
      p_datos: datos,
    });
    if (error) throw error;
    return data as string;
  }
  static async confirmar(id: string) {
    await exigirPermiso("cobros.confirmar");
    const db = await createClient();
    const { error } = await db.rpc("confirmar_control_modificaciones", {
      p_id: id,
    });
    if (error) throw error;
  }
}
