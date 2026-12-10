import fs from "fs";
import {exigirPermiso,PermisoDenegado,obtenerAcceso} from '@/lib/autorizacion/server';
import path from "path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GrupoRepository } from "@/repositories/GrupoRepository";
import { FestivoRepository } from "@/repositories/FestivoRepository";
import { excluirFestivos } from "@/lib/calendario/festivos";
import {
  generarExcelAsistencias,
  type FilaAsistenciaExcel,
  type PestanaAsistenciaExcel,
} from "@/lib/excel/asistencia-workbook";
import {
  nombreControlAsistencia,
} from "@/lib/asistencia/controlListados";
import { calcularPrecioCobro, clasificarGimnastaCobro, cuotaMensualPorMinutos, PERIODO_COBRO_COMBINADO, type CuotasHorarioCobro } from "@/lib/excel/precios-cobro";
import { prepararCobroPorHorarios } from "@/lib/excel/cobro-horarios";
import { fechaLocalClub, gruposEnFecha } from "@/lib/grupos/cambiosHorario";
import { ControlModificacionesRepository as Controles } from "@/repositories/ControlModificacionesRepository";
import { compararControles, nombreGrupoControl, type ModificacionControl } from "@/lib/modificaciones/control";
import { integrarCambiosCobro, usarLeyendaCambiosCobro } from "@/lib/excel/cobro-cambios";
import type { PestanaCobroExcel } from "@/lib/excel/cobro-workbook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Horario = { hora_inicio?: string | null; hora_fin?: string | null };
type Horarios = Record<string, Horario>;
type GimnastaDatos = {
  id: string;
  nombre?: string | null;
  apellidos?: string | null;
  genero?: string | null;
  telefono?: string | null;
  activo?: boolean;
  fecha_inactivacion?: string | null;
  en_prueba?: boolean;
};
type Asignacion = {
  id: string;
  grupo_id: string | null;
  gimnasta_id: string | null;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  horarios?: Horarios | null;
  no_asiste_octubre_2026?: boolean;
  observaciones_cobro?: Record<string, string>;
  gimnasta?: GimnastaDatos | null;
};
type GrupoDatos = {
  id: string;
  nombre: string;
  sede?: string | null;
  entrenador?: string | null;
  dias: string[];
  horarios: Horarios | null;
  padre_id?: string | null;
  estado?: string | null;
  gimnastas: Asignacion[];
};
type AsistenciaDatos = {
  grupo_id: string | null;
  gimnasta_id: string | null;
  fecha: string;
  estado: string;
  observaciones?: string | null;
};

const ORDEN_DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const TERMINOS_PRETEMPORADA = ["pretemporada", "pre-temporada", "previo de temporada", "previa de temporada"];

function esNombrePretemporada(nombre?: string | null) {
  const normalizado = (nombre || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return TERMINOS_PRETEMPORADA.some(termino => normalizado.includes(termino));
}

function horaAMinutos(hora?: string | null) {
  if (!hora) return null;
  const [horas, minutos] = hora.split(":").map(Number);
  if (!Number.isInteger(horas) || !Number.isInteger(minutos) || horas < 0 || horas > 23 || minutos < 0 || minutos > 59) return null;
  return horas * 60 + minutos;
}

function duracionHorario(horario?: Horario | null) {
  const inicio = horaAMinutos(horario?.hora_inicio);
  const fin = horaAMinutos(horario?.hora_fin);
  if (inicio === null || fin === null || fin <= inicio) return 0;
  return fin - inicio;
}

function minutosSemanales(asignacion: Asignacion | undefined, grupo: GrupoDatos) {
  const horarios = asignacion?.horarios && Object.keys(asignacion.horarios).length
    ? asignacion.horarios
    : grupo.horarios;
  if (horarios) return Object.values(horarios).reduce((total, horario) => total + duracionHorario(horario), 0);
  const duracion = duracionHorario({ hora_inicio: asignacion?.hora_inicio, hora_fin: asignacion?.hora_fin });
  return duracion * Math.max(1, grupo.dias.length);
}

export function calcularPrecio(
  minutosSemanales: number,
  mes: number,
  esGrupoPretemporada: boolean,
) {
  const cuotaMensual = cuotaMensualPorMinutos(minutosSemanales);
  if (mes === 9 && esGrupoPretemporada) return "40 €";
  if (cuotaMensual === 0) return "";
  const cuotaPeriodo = mes === 9 ? Math.round(cuotaMensual / 2) : cuotaMensual;
  return `${cuotaPeriodo} €`;
}

async function listarDescendientes(padreId: string) {
  const descendientes: GrupoDatos[] = [];
  const visitados = new Set<string>([padreId]);
  let pendientes = [padreId];

  while (pendientes.length) {
    const niveles = await Promise.all(
      pendientes.map(id => GrupoRepository.listarSubgruposConGimnastas(id, true)),
    );
    pendientes = [];
    for (const nivel of niveles) {
      for (const grupo of nivel.map(normalizarGrupo)) {
        if (visitados.has(grupo.id)) continue;
        visitados.add(grupo.id);
        descendientes.push(grupo);
        pendientes.push(grupo.id);
      }
    }
  }

  return descendientes;
}

function consolidarAsistencias(
  asistencias: AsistenciaDatos[],
  grupos: GrupoDatos[],
) {
  const gruposPorId = new Map(grupos.map(grupo => [grupo.id, grupo]));
  const resolverGrupoVigente = (grupoId: string | null) => {
    if (!grupoId) return grupoId;
    let actual = gruposPorId.get(grupoId);
    const visitados = new Set<string>();
    while (actual?.estado === "archivado" && actual.padre_id && !visitados.has(actual.id)) {
      visitados.add(actual.id);
      actual = gruposPorId.get(actual.padre_id);
    }
    return actual?.id || grupoId;
  };

  const consolidadas = new Map<string, AsistenciaDatos>();
  for (const asistencia of asistencias) {
    const grupoVigente = resolverGrupoVigente(asistencia.grupo_id);
    const clave = `${grupoVigente}:${asistencia.gimnasta_id}:${asistencia.fecha}`;
    const normalizada = { ...asistencia, grupo_id: grupoVigente };
    if (!consolidadas.has(clave) || asistencia.grupo_id === grupoVigente) {
      consolidadas.set(clave, normalizada);
    }
  }
  return [...consolidadas.values()];
}

function etiquetaPeriodo(mes: number, year: number, esGrupoPretemporada: boolean) {
  const mesAnual = `${MESES[mes - 1]} ${year}`;
  if (mes !== 9) return mesAnual;
  return `${esGrupoPretemporada ? "Primera quincena" : "Segunda quincena"} · ${mesAnual}`;
}

function redondearHorasSemanales(minutos: number) {
  return Math.floor((Math.max(0, minutos) + 30) / 60) * 60;
}

function formatearFecha(fecha: string) {
  const [, mes, dia] = fecha.split("-");
  return mes && dia ? `${dia}/${mes}` : fecha;
}

function formatearDias(grupo: GrupoDatos) {
  const dias = [...new Set([
    ...grupo.dias,
    ...Object.keys(grupo.horarios || {}),
  ])].sort((a, b) => ORDEN_DIAS.indexOf(a) - ORDEN_DIAS.indexOf(b));
  if (!dias.length) return "Sin días";
  if (dias.length === 1) return dias[0];
  return `${dias.slice(0, -1).join(", ")} y ${dias.at(-1)}`;
}

function normalizarGrupo(grupo: unknown): GrupoDatos {
  const datos = grupo as Record<string, unknown>;
  return {
    id: String(datos.id),
    nombre: typeof datos.nombre === "string" ? datos.nombre : "",
    sede: typeof datos.sede === "string" ? datos.sede : null,
    entrenador: typeof datos.entrenador === "string" ? datos.entrenador : null,
    dias: Array.isArray(datos.dias) ? datos.dias.filter((dia): dia is string => typeof dia === "string") : [],
    horarios: datos.horarios && typeof datos.horarios === "object" ? datos.horarios as Horarios : null,
    padre_id: typeof datos.padre_id === "string" ? datos.padre_id : null,
    estado: typeof datos.estado === "string" ? datos.estado : null,
    gimnastas: Array.isArray(datos.gimnastas) ? datos.gimnastas as Asignacion[] : [],
  };
}

function crearPestana(
  grupo: GrupoDatos,
  asistencias: AsistenciaDatos[],
  mes: number,
  esGrupoPretemporada: boolean,
): PestanaAsistenciaExcel | null {
  const asistenciasGrupo = asistencias.filter(asistencia => asistencia.grupo_id === grupo.id);

  const asignacionesPorGimnasta = new Map<string, Asignacion>();
  for (const asignacion of grupo.gimnastas) {
    if (asignacion.gimnasta_id && asignacion.gimnasta) {
      if (asignacion.gimnasta.activo === false) {
        const tieneAsistencias = asistenciasGrupo.some(a => a.gimnasta_id === asignacion.gimnasta_id);
        if (!tieneAsistencias) continue;
      }
      asignacionesPorGimnasta.set(asignacion.gimnasta_id, asignacion);
    }
  }
  if (!asignacionesPorGimnasta.size) return null;
  const fechas = [...new Set(asistenciasGrupo.map(asistencia => asistencia.fecha))].sort();
  const porClave = new Map(
    asistenciasGrupo
      .filter(asistencia => asistencia.gimnasta_id)
      .map(asistencia => [`${asistencia.gimnasta_id}:${asistencia.fecha}`, asistencia]),
  );
  const minutosExactos = minutosSemanales([...asignacionesPorGimnasta.values()][0], grupo);
  const minutosCabecera = redondearHorasSemanales(minutosExactos);

  const filas: FilaAsistenciaExcel[] = [];

  for (const [gimnastaId, asignacion] of asignacionesPorGimnasta) {
    const gimnasta = asignacion.gimnasta!;
    const presentes: string[] = [];
    const observaciones: string[] = [];

    for (const fecha of fechas) {
      const asistencia = porClave.get(`${gimnastaId}:${fecha}`);
      if (asistencia?.estado === "presente") {
        presentes.push(fecha);
        continue;
      }
      const observacion = asistencia?.observaciones?.trim();
      if (asistencia?.estado === "justificado" && observacion) {
        observaciones.push(`${formatearFecha(fecha)}: ${observacion}`);
      }
    }

    const minutosGimnasta = minutosSemanales(asignacion, grupo);

    filas.push({
      nombre: nombreControlAsistencia(gimnasta),
      telefono: gimnasta.telefono || "",
      precio: calcularPrecio(minutosGimnasta, mes, esGrupoPretemporada),
      presentes,
      observaciones: observaciones.join(" · "),
    });
  }

  const filasFinales = filas.sort((a, b) => (
    a.nombre.replace(/^\[PRUEBA\]\s*\|\s*/i, "")
      .localeCompare(b.nombre.replace(/^\[PRUEBA\]\s*\|\s*/i, ""), "es", { sensitivity: "base" })
  ));

  return {
    nombre: grupo.nombre,
    minutosSemanales: minutosCabecera,
    sede: grupo.sede || "",
    dias: formatearDias(grupo),
    profesor: grupo.entrenador || "",
    grupo: grupo.nombre,
    fechas,
    filas: filasFinales,
  };
}

function crearPestanaCobro(
  grupoCabecera: GrupoDatos,
  grupos: GrupoDatos[],
  mes: number,
  year: number,
  esGrupoPretemporada: boolean,
  exclusiones: Set<string>,
  gimnastasPruebaDelPeriodo: Set<string>,
  presenciasPeriodo: Array<{ gimnasta_id: string | null; fecha: string }>,
  cuotasPorGimnasta?: Map<string, CuotasHorarioCobro>,
  horariosIniciales?: ReturnType<typeof prepararCobroPorHorarios>['horariosIniciales'],
): PestanaCobroExcel {
  const porGimnasta = new Map<string, {
    nombre: string;
    telefono: string;
    horarios: Horarios;
    minutosSemanales: number;
    noAsisteOctubre: boolean;
    comienzaOctubre: boolean;
  }>();
  const pruebasPorGimnasta = new Map<string, {
    nombre: string;
    telefono: string;
    fechasAsistidas: Set<string>;
  }>();
  const fechasPorGimnasta = new Map<string, Set<string>>();
  for (const presencia of presenciasPeriodo) {
    if (!presencia.gimnasta_id || !presencia.fecha) continue;
    const fechas = fechasPorGimnasta.get(presencia.gimnasta_id) ?? new Set<string>();
    fechas.add(presencia.fecha);
    fechasPorGimnasta.set(presencia.gimnasta_id, fechas);
  }
  for (const grupo of grupos) {
    for (const asignacion of grupo.gimnastas) {
      if (!asignacion.gimnasta_id || !asignacion.gimnasta) continue;
      if (exclusiones.has(asignacion.gimnasta_id)) continue;
      const nombre = `${asignacion.gimnasta.apellidos || ""}, ${asignacion.gimnasta.nombre || ""}`.replace(/^,\s*/, "").trim();
      const fechasAsistidas = fechasPorGimnasta.get(asignacion.gimnasta_id) ?? new Set<string>();
      const { incluir, noAsisteOctubre, comienzaOctubre, esPruebaSinCobro } = clasificarGimnastaCobro({
        mes,
        year,
        esGrupoPretemporada,
        activo: asignacion.gimnasta.activo !== false,
        fechaInactivacion: asignacion.gimnasta.fecha_inactivacion,
        noAsisteOctubreManual: asignacion.no_asiste_octubre_2026 === true,
        fuePruebaEnElMes: gimnastasPruebaDelPeriodo.has(asignacion.gimnasta_id),
        sigueEnPrueba: asignacion.gimnasta.en_prueba === true,
        presencias: fechasAsistidas.size,
      });
      if (!incluir) continue;
      if (esPruebaSinCobro) {
        pruebasPorGimnasta.set(asignacion.gimnasta_id, {
          nombre,
          telefono: asignacion.gimnasta.telefono || "",
          fechasAsistidas,
        });
        continue;
      }
      const horarios = asignacion.horarios && Object.keys(asignacion.horarios).length
        ? asignacion.horarios
        : (grupo.horarios || {});
      const anterior = porGimnasta.get(asignacion.gimnasta_id);
      porGimnasta.set(asignacion.gimnasta_id, {
        nombre,
        telefono: asignacion.gimnasta.telefono || "",
        horarios: { ...(anterior?.horarios || {}), ...horarios },
        minutosSemanales: (anterior?.minutosSemanales || 0) + minutosSemanales(asignacion, grupo),
        noAsisteOctubre: (anterior?.noAsisteOctubre || false) || noAsisteOctubre,
        comienzaOctubre: (anterior?.comienzaOctubre || false) || comienzaOctubre,
      });
    }
  }
  const filasFinales = [...porGimnasta.entries()]
    .map(([gimnastaId, fila]) => ({
      ...fila,
      gimnastaId,
      ...(mes === 9 && year === 2026 && !esGrupoPretemporada
        ? horariosIniciales?.get(gimnastaId)?.get(fila.comienzaOctubre ? 10 : 9)
        : {}),
      nombre: `${fila.nombre}${fila.noAsisteOctubre ? " *" : fila.comienzaOctubre ? " **" : ""}`,
      precio: calcularPrecioCobro({
        minutosSemanales: fila.minutosSemanales,
        mes,
        year,
        esGrupoPretemporada,
        noAsisteOctubre: fila.noAsisteOctubre,
        comienzaOctubre: fila.comienzaOctubre,
        cuotasPorHorario: cuotasPorGimnasta?.get(gimnastaId),
      }),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const filasPrueba = [...pruebasPorGimnasta.values()]
    .map(fila => ({
      ...fila,
      fechasAsistidas: [...fila.fechasAsistidas].sort(),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  const dias = [...new Set(grupos.flatMap(grupo => [
    ...grupo.dias,
    ...Object.keys(grupo.horarios || {}),
    ...grupo.gimnastas.flatMap(asignacion => Object.keys(asignacion.horarios || {})),
  ]))]
    .sort((a, b) => ORDEN_DIAS.indexOf(a) - ORDEN_DIAS.indexOf(b));

  return {
    nombre: grupoCabecera.nombre,
    sede: grupoCabecera.sede || grupos[0]?.sede || "",
    dias: dias.length > 1 ? `${dias.slice(0, -1).join(", ")} y ${dias.at(-1)}` : (dias[0] || "Sin días"),
    profesor: grupoCabecera.entrenador || grupos[0]?.entrenador || "",
    grupo: grupoCabecera.nombre,
    filas: filasFinales,
    filasPrueba,
  };
}

async function exportarExcel(request: Request, context: { params: Promise<{ id: string }> }, observacionesGenerales: string[] = []) {
  try {
    if(!await obtenerAcceso()) return NextResponse.json({error:'Inicia sesión.'},{status:401});
    const { id } = await context.params;
    const url = new URL(request.url);
    const mes = Number(url.searchParams.get("mes") || "9");
    const year = Number(url.searchParams.get("year") || "2026");
    if (!Number.isInteger(mes) || mes < 1 || mes > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) {
      return NextResponse.json({ error: "Mes o año no válido" }, { status: 400 });
    }

    const tipo = url.searchParams.get("tipo") || "asistencia";
    if(!['asistencia','cobro'].includes(tipo)) return NextResponse.json({error:'Tipo de control no válido.'},{status:400});
    await exigirPermiso(tipo==='cobro'?'cobros.exportar':'asistencia.exportar');
    const grupoObtenido = await GrupoRepository.obtenerPorId(id);
    if (!grupoObtenido) return NextResponse.json({ error: "Grupo no encontrado" }, { status: 404 });
    let grupoSolicitado = normalizarGrupo(grupoObtenido);
    let subgrupos = await listarDescendientes(id);
    const cambiosHorario = await GrupoRepository.listarCambiosHorario();
    let gruposConHistorial: GrupoDatos[] | null = null;
    if (cambiosHorario.some(cambio => cambio.estado === "aplicado" || cambio.estado === "pendiente")) {
      const fechaFinalMes = new Date(Date.UTC(year, mes, 0)).toISOString().slice(0, 10);
      gruposConHistorial = (await GrupoRepository.listarParaExportacion()).map(normalizarGrupo);
      const gruposPeriodo = gruposEnFecha(gruposConHistorial, cambiosHorario, fechaFinalMes);
      grupoSolicitado = gruposPeriodo.find(grupo => grupo.id === id) || grupoSolicitado;
      const descendientes = new Set([id]);
      let anteriores = 0;
      while (anteriores !== descendientes.size) {
        anteriores = descendientes.size;
        gruposPeriodo.filter(g => g.padre_id && descendientes.has(g.padre_id)).forEach(g => descendientes.add(g.id));
      }
      subgrupos = gruposPeriodo.filter(grupo => grupo.id !== id && descendientes.has(grupo.id));
    }
    const gruposConsulta = [grupoSolicitado, ...subgrupos];

    const primerDia = `${year}-${String(mes).padStart(2, "0")}-01`;
    const mesSiguiente = mes === 12 ? 1 : mes + 1;
    const yearSiguiente = mes === 12 ? year + 1 : year;
    const primerDiaSiguiente = `${yearSiguiente}-${String(mesSiguiente).padStart(2, "0")}-01`;
    const hoy = fechaLocalClub();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("asistencias")
      .select("grupo_id, gimnasta_id, fecha, estado, observaciones")
      .in("grupo_id", gruposConsulta.map(grupo => grupo.id))
      .gte("fecha", primerDia)
      .lt("fecha", primerDiaSiguiente)
      .lte("fecha", hoy)
      .order("fecha", { ascending: true });
    if (error) throw error;

    const asistencias = consolidarAsistencias((data || []) as AsistenciaDatos[], gruposConsulta);
    const padresConHijosActivos = new Set(
      subgrupos
        .filter(grupo => grupo.estado !== "archivado" && grupo.padre_id)
        .map(grupo => grupo.padre_id as string),
    );
    const gruposExportacion = gruposConsulta.filter(grupo => (
      grupo.estado !== "archivado"
      && grupo.gimnastas.length > 0
      && !padresConHijosActivos.has(grupo.id)
    ));
    
    const esGrupoPretemporada = esNombrePretemporada(grupoSolicitado.nombre);
    const periodo = etiquetaPeriodo(mes, year, esGrupoPretemporada);

    let resultado: Uint8Array;
    let nombreArchivoPrefix = "Asistencias";

    if (tipo === "cobro") {
      const exclusiones = new Set(url.searchParams.getAll("excluir").filter(Boolean));
      const idsCategoria = new Set(gruposConsulta.map(grupo => grupo.id));
      const historicoCobro = gruposConHistorial && !esGrupoPretemporada
        ? prepararCobroPorHorarios(gruposConHistorial, cambiosHorario, idsCategoria, mes, year)
        : null;
      const gruposCobro = historicoCobro ? historicoCobro.grupos
        : grupoSolicitado.gimnastas.length ? [grupoSolicitado] : gruposExportacion;
      const { data: pruebasDelPeriodo, error: errorPruebasDelPeriodo } = await supabase
        .from("gimnastas_prueba_meses")
        .select("gimnasta_id")
        .eq("mes", primerDia);
      if (errorPruebasDelPeriodo) throw errorPruebasDelPeriodo;

      const gimnastasPruebaDelPeriodo = new Set(
        (pruebasDelPeriodo || []).map(registro => registro.gimnasta_id).filter(Boolean),
      );
      if (hoy.slice(0, 7) === primerDia.slice(0, 7)) {
        for (const grupo of gruposCobro) {
          for (const asignacion of grupo.gimnastas) {
            if (asignacion.gimnasta_id && asignacion.gimnasta?.en_prueba) {
              gimnastasPruebaDelPeriodo.add(asignacion.gimnasta_id);
            }
          }
        }
      }
      let presenciasPeriodo = asistencias
        .filter(asistencia => asistencia.estado === "presente")
        .map(asistencia => ({
          gimnasta_id: asistencia.gimnasta_id,
          fecha: asistencia.fecha,
        }));
      // Una transferencia no reinicia los días de prueba que ya asistió en otro grupo.
      const idsGimnastasCobro = [...new Set(gruposCobro.flatMap(grupo => grupo.gimnastas
        .map(asignacion => asignacion.gimnasta_id).filter((id): id is string => Boolean(id))))];
      if (historicoCobro && idsGimnastasCobro.length) {
        const { data: presencias, error: errorPresencias } = await supabase.from("asistencias")
          .select("gimnasta_id, fecha").in("gimnasta_id", idsGimnastasCobro).eq("estado", "presente")
          .gte("fecha", primerDia).lt("fecha", primerDiaSiguiente).lte("fecha", hoy);
        if (errorPresencias) throw errorPresencias;
        presenciasPeriodo = presencias || [];
      }

      const pestanaCobro = crearPestanaCobro(
        grupoSolicitado,
        gruposCobro,
        mes,
        year,
        esGrupoPretemporada,
        exclusiones,
        gimnastasPruebaDelPeriodo,
        presenciasPeriodo,
        historicoCobro?.cuotasPorGimnasta,
        historicoCobro?.horariosIniciales,
      );
      const combinado = mes === 9 && year === 2026 && !esGrupoPretemporada;
      const leyendaCambios = usarLeyendaCambiosCobro(year, mes, esGrupoPretemporada);
      if (leyendaCambios) {
        const todos = gruposConHistorial ?? (await GrupoRepository.listarParaExportacion()).map(normalizarGrupo);
        let categoria = grupoSolicitado;
        const visitados = new Set<string>();
        while (categoria.padre_id && !visitados.has(categoria.id)) {
          visitados.add(categoria.id);
          const padre = todos.find((g) => g.id === categoria.padre_id);
          if (!padre) break;
          categoria = padre;
        }
        const referencia = await Controles.ultimaReferencia(categoria.id);
        if (referencia) {
          const fechaCorte = [hoy, new Date(Date.UTC(year, mes, 0)).toISOString().slice(0, 10)].sort()[0];
          const { instantanea } = await Controles.contexto(categoria.id, fechaCorte, `${year}-${String(mes).padStart(2, "0")}`);
          if (!instantanea) throw new Error("No se pudo revisar la referencia de cobros");
          const actual = await Controles.incorporarAntecedentes(referencia, instantanea);
          const cambios = compararControles(referencia.datos, actual).filter((c) => !exclusiones.has(c.id) &&
            (categoria.id === grupoSolicitado.id ||
              [c.anterior?.grupos, c.actual?.grupos].some((nombre) => nombre?.split(" + ").includes(nombreGrupoControl(grupoSolicitado.nombre)))))
            .map((c): ModificacionControl => {
              if (categoria.id === grupoSolicitado.id) return c;
              const grupo = nombreGrupoControl(grupoSolicitado.nombre);
              const antes = c.anterior?.grupos.split(" + ").includes(grupo);
              const ahora = c.actual?.grupos.split(" + ").includes(grupo);
              if (antes && !ahora) return { ...c, tipo: "Retirada del grupo", actual: null };
              if (!antes && ahora) return { ...c, tipo: "Alta", anterior: null };
              return c;
            });
          pestanaCobro.filas = integrarCambiosCobro(pestanaCobro.filas, cambios);
        }
      }
      const mesesObservaciones = combinado ? ["2026-09", "2026-10"] : [primerDia.slice(0, 7)];
      const observaciones = [...observacionesGenerales, ...gruposCobro.flatMap(grupo => grupo.gimnastas
        .filter(asignacion => asignacion.gimnasta_id && !exclusiones.has(asignacion.gimnasta_id))
        .flatMap(asignacion => mesesObservaciones.map(clave => {
          const texto = asignacion.observaciones_cobro?.[clave]?.trim();
          if (!texto) return "";
          const nombre = `${asignacion.gimnasta?.apellidos || ""}, ${asignacion.gimnasta?.nombre || ""}`.replace(/^,\s*/, "").trim();
          return `${nombre}: ${texto}`;
        }).filter(Boolean)))];
      const templatePath = path.join(process.cwd(), "docs", "plantillas", "PLANTILLA-FINAL_CONTROL DE COBROS.xlsx");
      if (!fs.existsSync(templatePath)) return NextResponse.json({ error: "Plantilla de cobros no encontrada" }, { status: 500 });
      
      const { generarExcelCobros } = await import("@/lib/excel/cobro-workbook");
      resultado = await generarExcelCobros(fs.readFileSync(templatePath), {
        leyendaCambios,
        avisoMatricula: combinado,
        actividad: "Gimnasia Acrobática",
        sede: grupoSolicitado.sede || "",
        mes: year === 2026 && mes === 9 && !esGrupoPretemporada
          ? PERIODO_COBRO_COMBINADO
          : periodo,
        dias: pestanaCobro.dias,
        profesor: grupoSolicitado.entrenador || "",
        grupo: grupoSolicitado.nombre,
        pestana: { ...pestanaCobro, observaciones },
      });
      nombreArchivoPrefix = "Control_de_cobros";
    } else {
      const festivos = await FestivoRepository.listar();
      const fechasFestivas = new Set(festivos.map((festivo) => festivo.fecha));
      const asistenciasExportables = excluirFestivos(asistencias, fechasFestivas);
      const pestanas = gruposExportacion
        .map(grupo => crearPestana(grupo, asistenciasExportables, mes, esGrupoPretemporada))
        .filter((pestana): pestana is PestanaAsistenciaExcel => Boolean(pestana));
      if (!pestanas.length) {
        return NextResponse.json({ error: "No hay datos de asistencia para exportar" }, { status: 400 });
      }

      const templatePath = path.join(process.cwd(), "docs", "plantillas", "PLANTILLA_ASISTENCIA POR SUBGRUPOS.xlsx");
      if (!fs.existsSync(templatePath)) return NextResponse.json({ error: "Plantilla de asistencias no encontrada" }, { status: 500 });
      
      resultado = await generarExcelAsistencias(fs.readFileSync(templatePath), {
        actividad: "Gimnasia Acrobática",
        sede: grupoSolicitado.sede || "",
        mes: periodo,
        dias: formatearDias(grupoSolicitado),
        profesor: grupoSolicitado.entrenador || "",
        grupo: grupoSolicitado.nombre,
        pestanas,
        fechasFestivas: [...fechasFestivas],
      });
    }

    const nombreGrupo = grupoSolicitado.nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
    const nombrePeriodo = mes === 9
      ? (tipo === "cobro" && year === 2026 && !esGrupoPretemporada
        ? "2a_Quincena_Septiembre_+_Octubre"
        : `${esGrupoPretemporada ? "Primera" : "Segunda"}_quincena_Septiembre`)
      : MESES[mes - 1];
    const arrayBuffer = resultado.buffer.slice(resultado.byteOffset, resultado.byteOffset + resultado.byteLength) as ArrayBuffer;
    const nombreDescarga = tipo === "cobro" && year === 2026 && mes === 9 && !esGrupoPretemporada
      ? `${nombreArchivoPrefix}_${nombreGrupo}_${PERIODO_COBRO_COMBINADO}.xlsx`
      : `${nombreArchivoPrefix}_${nombreGrupo}_${nombrePeriodo}_${year}.xlsx`;
    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${nombreArchivoPrefix}_${nombreGrupo}_${nombrePeriodo}_${year}.xlsx"; filename*=UTF-8''${encodeURIComponent(nombreDescarga)}`,
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (error) {
    if(error instanceof PermisoDenegado) return NextResponse.json({error:error.message},{status:403});
    console.error("No se pudo exportar el Excel de asistencias", error);
    return NextResponse.json({ error: "No se pudo generar el Excel de asistencias" }, { status: 500 });
  }
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return exportarExcel(request, context);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  let entrada: unknown;
  try {
    entrada = await request.json();
  } catch {
    return NextResponse.json({ error: "Las observaciones no son válidas" }, { status: 400 });
  }
  const datos = z.object({ observaciones: z.string().trim().max(8000) }).safeParse(entrada);
  if (!datos.success) return NextResponse.json({ error: "Las observaciones no pueden superar 8000 caracteres" }, { status: 400 });
  return exportarExcel(request, context, datos.data.observaciones.split(/\r?\n/).map(texto => texto.trim()).filter(Boolean));
}
