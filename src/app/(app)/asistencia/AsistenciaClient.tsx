"use client";
import {useAcceso} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';

import { useState, useEffect, useRef } from "react";
import { obtenerAsistenciasDeGrupos, registrarAsistencias } from "./actions";
import { AppIcon } from "@/components/ui/AppIcon";
import { EnlaceFichaAlumno } from "@/components/gimnastas/EnlaceFichaAlumno";
import { EmptyState } from "@/components/ui/EmptyState";
import { PortalCapa } from "@/components/ui/PortalCapa";
import { gruposEnFecha, type CambioHorarioGuardado } from "@/lib/grupos/cambiosHorario";
import type { Festivo } from "@/lib/calendario/festivos";
import {
  compararGimnastasPorApellido,
  nombrePaseLista,
} from "@/lib/asistencia/controlListados";

type AsistenciaCargada = {
  grupo_id: string;
  gimnasta_id: string;
  estado: string;
  observaciones?: string | null;
};

function crearMapaAsistencias(asistencias: AsistenciaCargada[]) {
  const mapa: Record<string, { estado: string; observaciones?: string }> = {};
  for (const asistencia of asistencias) {
    mapa[`${asistencia.grupo_id}_${asistencia.gimnasta_id}`] = {
      estado: asistencia.estado,
      observaciones: asistencia.observaciones || undefined,
    };
  }
  return mapa;
}

function formatearFechaLocal(fecha: Date) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
}

function RelojLocal() {
  const obtenerHora = () => {
    const fecha = new Date();
    return `${fecha.getHours().toString().padStart(2, "0")}:${fecha.getMinutes().toString().padStart(2, "0")}`;
  };
  const [hora, setHora] = useState("--:--");

  useEffect(() => {
    setHora(obtenerHora());
    const interval = setInterval(() => setHora(obtenerHora()), 10000);
    return () => clearInterval(interval);
  }, []);

  return <p className="text-3xl font-bold leading-none tracking-tighter text-white tabular-nums">{hora}</p>;
}

export function AsistenciaClient({
  grupos,
  asistenciasPrueba = {},
  fechaInicial,
  asistenciasIniciales,
  cambiosHorario = [],
  festivos,
}: {
  grupos: any[];
  asistenciasPrueba?: Record<string, number>;
  fechaInicial: string;
  asistenciasIniciales: AsistenciaCargada[];
  cambiosHorario?: CambioHorarioGuardado[];
  festivos: Festivo[];
}) {
  const [fechaObjetivo, setFechaObjetivo] = useState(() => new Date(`${fechaInicial}T12:00:00`));
  const [diaActual, setDiaActual] = useState("");
  const [fechaStr, setFechaStr] = useState(fechaInicial);
  const acceso=useAcceso();
  const editable=puede(acceso,'asistencia.registrar') && (fechaStr===fechaInicial || puede(acceso,'asistencia.editar'));
  const [actualizacionVentana, setActualizacionVentana] = useState(0);
  
  const [gimnastasVisibles, setGimnastasVisibles] = useState<any[]>([]);
  const [tituloVista, setTituloVista] = useState("");
  const [esVistaGlobal, setEsVistaGlobal] = useState(false);
  
  const [asistenciasGuardadas, setAsistenciasGuardadas] = useState<Record<string, { estado: string; observaciones?: string }>>(
    () => crearMapaAsistencias(asistenciasIniciales),
  );
  const [cargando, setCargando] = useState(false);

  const [sheetAbierto, setSheetAbierto] = useState(false);
  const [itemSheet, setItemSheet] = useState<any>(null);
  const [estadoSheet, setEstadoSheet] = useState<"presente" | "ausente" | "justificado" | "">("");
  const [obsSheet, setObsSheet] = useState("");

  const [modoEdicion, setModoEdicion] = useState(asistenciasIniciales.length === 0);
  const [toastMensaje, setToastMensaje] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const secuenciaCarga = useRef(0);
  const cacheAsistencias = useRef(
    new Map([[fechaInicial, crearMapaAsistencias(asistenciasIniciales)]]),
  );

  useEffect(() => {
    const ahora = new Date();
    const target = new Date(fechaObjetivo);
    
    const diaNum = target.getDay();
    const diasMapa = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const diaHoy = diasMapa[diaNum];
    
    const horas = ahora.getHours().toString().padStart(2, "0");
    const minutos = ahora.getMinutes().toString().padStart(2, "0");
    const horaLocal = `${horas}:${minutos}`;
    
    const fechaFormat = formatearFechaLocal(target);
    const fechaHoyFormat = formatearFechaLocal(ahora);

    setDiaActual(diaHoy);
    setFechaStr(fechaFormat);

    const gruposDeHoy = gruposEnFecha(grupos, cambiosHorario, formatearFechaLocal(fechaObjetivo)).filter((g: any) => {
      if (!(g.dias || []).includes(diaHoy)) return false;
      const fechaInicio = typeof g.fecha_inicio === "string" ? g.fecha_inicio.slice(0, 10) : "2026-09-16";
      const fechaFin = typeof g.fecha_fin === "string" ? g.fecha_fin.slice(0, 10) : "2027-06-30";
      if (fechaFormat < fechaInicio) return false;
      if (fechaFormat > fechaFin) return false;
      return true;
    });
    
    let todosLosGimnastasDelDia: any[] = [];
    
    gruposDeHoy.forEach((grupo) => {
      if (!grupo.gimnastas) return;
      grupo.gimnastas.forEach((asig: any) => {
        const tieneHorarioIndividual = asig.horarios
          && !Array.isArray(asig.horarios)
          && Object.keys(asig.horarios).length > 0;
        const horarioAsignado = asig.horarios?.[diaHoy];
        const horarioDelGrupo = tieneHorarioIndividual ? null : grupo.horarios?.[diaHoy];
        const hInicio = horarioAsignado?.hora_inicio
          ?? asig.hora_inicio
          ?? horarioDelGrupo?.hora_inicio;
        const hFin = horarioAsignado?.hora_fin
          ?? asig.hora_fin
          ?? horarioDelGrupo?.hora_fin;
        if (hInicio && hFin && asig.gimnasta) {
          todosLosGimnastasDelDia.push({
            idUnico: `${grupo.id}_${asig.gimnasta.id}`,
            grupoId: grupo.id,
            gimnasta: asig.gimnasta,
            hInicio,
            hFin,
            asigId: asig.id
          });
        }
      });
    });

    const esHoy = fechaFormat === fechaHoyFormat;
    const esFuturo = fechaFormat > fechaHoyFormat;
    
    let mostrarTodo = false;
    let gimnasasFiltrados = [];

    if (esFuturo) {
      // No mostramos a nadie para días futuros
      mostrarTodo = false;
    } else if (esHoy) {
      // Find maximum end time of the day
      let maxHFin = "00:00";
      todosLosGimnastasDelDia.forEach(g => {
        if (g.hFin > maxHFin) maxHFin = g.hFin;
      });

      if (horaLocal >= maxHFin) {
        mostrarTodo = true; // El día ya terminó, mostramos el resumen de todos
      } else {
        // Estamos durante el día, mostramos solo los que deben estar a esta hora
        gimnasasFiltrados = todosLosGimnastasDelDia.filter(g => {
          let [h, m] = g.hInicio.split(':').map(Number);
          m -= 10; // 10 min buffer
          if (m < 0) { m += 60; h -= 1; }
          const hInicioBuffer = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
          
          return horaLocal >= hInicioBuffer && horaLocal < g.hFin;
        });
      }
    } else {
      // Día pasado
      mostrarTodo = true;
    }

    if (esFuturo) {
      setTituloVista("Aún no es el día");
    } else if (mostrarTodo) {
      gimnasasFiltrados = todosLosGimnastasDelDia;
      setTituloVista("Resumen del día");
    } else {
      setTituloVista("Alumnos en este momento");
    }
    
    // El prefijo de prueba es solo visual: el orden siempre parte del apellido real.
    gimnasasFiltrados.sort((a, b) => compararGimnastasPorApellido(a.gimnasta, b.gimnasta));

    setEsVistaGlobal(mostrarTodo);
    setGimnastasVisibles(gimnasasFiltrados);

    // Recalcular al abrirse o cerrarse una ventana, aunque la pantalla siga abierta.
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    if (esHoy) {
      const ahoraMs = ahora.getTime();
      const cambios = todosLosGimnastasDelDia.flatMap((g) => [
        new Date(`${fechaFormat}T${g.hInicio}`).getTime() - 10 * 60_000,
        new Date(`${fechaFormat}T${g.hFin}`).getTime(),
      ]);
      const proximo = Math.min(...cambios.filter((momento) => momento > ahoraMs));
      if (Number.isFinite(proximo)) {
        temporizador = setTimeout(
          () => setActualizacionVentana((valor) => valor + 1),
          Math.max(0, proximo - Date.now() + 100),
        );
      }
    }
    return () => clearTimeout(temporizador);
  }, [grupos, cambiosHorario, fechaObjetivo, actualizacionVentana]);

  useEffect(() => {
    if (fechaStr) {
      const enCache = cacheAsistencias.current.get(fechaStr);
      if (enCache) {
        secuenciaCarga.current++;
        setAsistenciasGuardadas(enCache);
        setModoEdicion(Object.keys(enCache).length === 0);
        setCargando(false);
        return;
      }

      const secuencia = ++secuenciaCarga.current;
      setCargando(true);
      const groupIds = Array.from(new Set(grupos.map((grupo) => grupo.id as string)));

      obtenerAsistenciasDeGrupos(groupIds, fechaStr)
        .then(previas => {
          if (secuencia !== secuenciaCarga.current) return;
          const mapa: Record<string, { estado: string; observaciones?: string }> = {};
          for (const p of previas) {
            mapa[`${p.grupo_id}_${p.gimnasta_id}`] = {
              estado: p.estado,
              observaciones: p.observaciones || undefined,
            };
          }
          cacheAsistencias.current.set(fechaStr, mapa);
          setAsistenciasGuardadas(mapa);
          setModoEdicion(previas.length === 0);
          setCargando(false);
        })
        .catch(error => {
          if (secuencia !== secuenciaCarga.current) return;
          console.error(error);
          setToastMensaje("No se pudo cargar la asistencia");
          setCargando(false);
        });
    } else {
      secuenciaCarga.current++;
      setAsistenciasGuardadas({});
      setCargando(false);
    }
  }, [fechaStr, grupos]);

  const marcarAsistenciaRapida = async (item: any) => {
    const estadoActual = asistenciasGuardadas[item.idUnico]?.estado;
    let nuevoEstado: "presente" | "ausente" | "justificado" | "" = "";
    if (!estadoActual || estadoActual === "ausente" || estadoActual === "justificado") {
      nuevoEstado = "presente";
    } else {
      nuevoEstado = "ausente";
    }

    if (nuevoEstado === "presente" && item.gimnasta.en_prueba) {
       const conteo = asistenciasPrueba[item.gimnasta.id] || 0;
       const limite = item.gimnasta.max_dias_prueba || 2;
       // Si el estado actual no era presente (ósea, está activando) y el límite se superó en la base de datos (descontando si la bd ya incluye un presente de hoy)
       if (conteo >= limite && estadoActual !== "presente") {
          setToastMensaje(`Prueba finalizada (${conteo}/${limite}). Formaliza el alta.`);
          setTimeout(() => setToastMensaje(""), 3000);
          return;
       }
    }

    setAsistenciasGuardadas((prev) => ({
      ...prev,
      [item.idUnico]: { estado: nuevoEstado, observaciones: "" }
    }));
  };

  const abrirSheetFalta = (item: any, ev: React.MouseEvent | React.TouchEvent) => {
    ev.preventDefault(); 
    const guardado = asistenciasGuardadas[item.idUnico];
    setItemSheet(item);
    setEstadoSheet((guardado?.estado as any) || "ausente");
    setObsSheet(guardado?.observaciones || "");
    setSheetAbierto(true);
  };

  const guardarSheetFalta = async () => {
    if (!itemSheet || !estadoSheet) return;
    
    if (estadoSheet === "presente" && itemSheet.gimnasta.en_prueba) {
       const conteo = asistenciasPrueba[itemSheet.gimnasta.id] || 0;
       const limite = itemSheet.gimnasta.max_dias_prueba || 2;
       const estadoActual = asistenciasGuardadas[itemSheet.idUnico]?.estado;
       if (conteo >= limite && estadoActual !== "presente") {
          setToastMensaje(`Prueba finalizada (${conteo}/${limite}). Formaliza el alta.`);
          setTimeout(() => setToastMensaje(""), 3000);
          setSheetAbierto(false);
          return;
       }
    }

    setAsistenciasGuardadas((prev) => ({
      ...prev,
      [itemSheet.idUnico]: { estado: estadoSheet, observaciones: obsSheet }
    }));
    setSheetAbierto(false);
  };

  const crearGestosPulsacion = (item: any) => {
    let timer: NodeJS.Timeout;
    const start = (e: any) => {
      timer = setTimeout(() => {
        abrirSheetFalta(item, e);
      }, 500);
    };
    const clear = () => {
      clearTimeout(timer);
    };
    return {
      onTouchStart: start,
      onTouchEnd: clear,
      onTouchMove: clear,
      onMouseDown: start,
      onMouseUp: clear,
      onMouseLeave: clear,
      onContextMenu: (e: any) => abrirSheetFalta(item, e), 
      onClick: (e: any) => {
        clear(); // en caso de click rapido
        if (!sheetAbierto) {
          marcarAsistenciaRapida(item);
        }
      }
    };
  };
  const festivo = festivos.find(dia => dia.fecha === fechaStr);

  return (
    <div className="relative space-y-5 pb-20">
      <div key={`header-${fechaStr}`} className="animate-fade-in relative mb-2 flex flex-col justify-between gap-4 overflow-hidden rounded-[var(--radius-card)] border border-emerald-100 bg-gradient-to-br from-[#071a33] via-[#0b2b48] to-[#0d6b5a] p-5 text-white shadow-[0_12px_32px_rgba(7,26,51,0.14)] sm:flex-row sm:items-center sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[28px] border-emerald-300/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-16 h-52 w-52 rounded-full border-[24px] border-emerald-400/10" />
        <div className="relative min-w-0">
          <div className="flex items-center gap-2 mb-3">
            <button 
              type="button"
              onClick={() => {
                const prev = new Date(fechaObjetivo);
                prev.setDate(prev.getDate() - 1);
                setFechaObjetivo(prev);
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              aria-label="Día anterior"
            >
              <AppIcon name="chevron-left" className="h-5 w-5" />
            </button>
            <span className="inline-flex min-h-11 min-w-0 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-sm font-semibold text-white">
              <AppIcon name="calendar" className="mr-1.5 h-4 w-4 shrink-0 text-emerald-300" />
              {diaActual} • {fechaStr}
            </span>
            <button 
              type="button"
              onClick={() => {
                const next = new Date(fechaObjetivo);
                next.setDate(next.getDate() + 1);
                setFechaObjetivo(next);
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              aria-label="Día siguiente"
            >
              <AppIcon name="chevron-right" className="h-5 w-5" />
            </button>
          </div>
          
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            {festivo ? "Día festivo" : tituloVista}
          </h2>
          <p className="mt-1 text-sm font-medium text-emerald-200">
            {festivo ? "Sin actividad programada" : `${gimnastasVisibles.length} alumnos en pantalla`}
          </p>
        </div>

        <div className="relative flex shrink-0 items-center justify-center gap-3 self-start rounded-2xl border border-white/15 bg-white/10 px-5 py-4 sm:self-center">
          <AppIcon name="clock" className="h-7 w-7 text-emerald-300" />
          <div>
            <p className="mb-0.5 text-xs font-medium tracking-[0.03em] text-emerald-100">Hora local</p>
            <RelojLocal />
          </div>
        </div>
      </div>

      <div className="surface-card p-4 sm:p-6">
        {!festivo && <p className="text-sm text-slate-500 mb-6 text-center">Toca la foto para marcar 'Presente'. Mantén pulsado para otras faltas.</p>}
        
        {festivo ? (
          <EmptyState
            icon="clock"
            title="Este día es festivo"
            description={`No hay actividad programada para esta fecha por el siguiente motivo: ${festivo.nombre}`}
          />
        ) : cargando ? (
          <div className="p-8 text-center text-slate-500">Cargando alumnos...</div>
        ) : gimnastasVisibles.length === 0 ? (
          <EmptyState
            icon="clock"
            title={esVistaGlobal ? "Sin entrenamientos registrados" : "No hay entrenamientos activos"}
            description={esVistaGlobal ? "No hay actividad programada para esta fecha." : "Los alumnos aparecerán cuando se abra su ventana de asistencia."}
          />
        ) : (
          <>
            <div key={fechaStr} className="animate-fade-in grid grid-cols-2 gap-x-4 gap-y-8 min-[420px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
              {gimnastasVisibles.map((item) => {
                const gimnasta = item.gimnasta;
                const estadoActual = asistenciasGuardadas[item.idUnico]?.estado;
                
                const horaLocal = `${new Date().getHours().toString().padStart(2, "0")}:${new Date().getMinutes().toString().padStart(2, "0")}`;
                const startedEarlier = item.hInicio < horaLocal;
                const hasStatus = !!estadoActual;
                const isLocked = !esVistaGlobal && startedEarlier && hasStatus;
                
                let ringClass = "ring-slate-100 ring-2 opacity-50";
                let bgClass = "bg-slate-100";
                
                if (estadoActual === "presente") {
                  ringClass = "ring-emerald-500 ring-2";
                  bgClass = "bg-emerald-50";
                } else if (estadoActual === "ausente") {
                  ringClass = "ring-red-500 ring-2";
                  bgClass = "bg-red-50";
                } else if (estadoActual === "justificado") {
                  ringClass = "ring-amber-400 ring-2";
                  bgClass = "bg-amber-50";
                }

                const pressHandlers = modoEdicion && editable ? crearGestosPulsacion(item) : {};

                return (
                  <div 
                    key={item.idUnico} 
                    className="flex flex-col items-center gap-2 cursor-pointer select-none relative"
                    {...pressHandlers}
                  >
                    {isLocked && (
                      <div className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap bg-yellow-100 text-yellow-800 text-xs font-semibold px-2 py-0.5 rounded-full border border-yellow-200 z-10 shadow-sm">
                        Verificado
                      </div>
                    )}
                    {gimnasta.en_prueba && (
                      <div className={`absolute ${isLocked ? '-top-6' : '-top-2'} left-1/2 -translate-x-1/2 whitespace-nowrap bg-purple-100 text-purple-800 text-[9px] font-semibold px-2 py-0.5 rounded-full border border-purple-200 z-10 shadow-sm`}>
                        Prueba {(asistenciasPrueba[gimnasta.id] || 0) + (estadoActual === "presente" ? 1 : 0)}/{gimnasta.max_dias_prueba}
                      </div>
                    )}
                    <div className={`relative h-20 w-20 overflow-hidden rounded-full transition-[box-shadow,background-color] duration-150 sm:h-22 sm:w-22 ${ringClass} ${bgClass}`}>
                      {gimnasta.urlFoto ? (
                        <img 
                          src={gimnasta.urlFoto} 
                          alt={gimnasta.nombre}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover pointer-events-none"
                          draggable={false}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400 font-semibold text-xl pointer-events-none">
                          {gimnasta.nombre.charAt(0)}{gimnasta.apellidos.charAt(0)}
                        </div>
                      )}
                      
                      {estadoActual === "presente" && (
                        <>
                          <div className="absolute inset-0 bg-white/20"></div>
                          <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center">
                            <svg className="w-8 h-8 text-emerald-600 drop-shadow-md" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        </>
                      )}
                      
                      {estadoActual === "ausente" && (
                        <>
                          <div className="absolute inset-0 bg-white/20"></div>
                          <div className="absolute inset-0 bg-red-500/20 flex items-center justify-center">
                            <svg className="w-8 h-8 text-red-600 drop-shadow-md" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </div>
                        </>
                      )}

                      {estadoActual === "justificado" && (
                        <>
                          <div className="absolute inset-0 bg-white/20"></div>
                          <div className="absolute inset-0 bg-amber-500/20 flex items-center justify-center">
                            <svg className="w-8 h-8 text-amber-600 drop-shadow-md" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="text-center w-full max-w-full">
                      <p
                        className="line-clamp-2 px-1 text-xs font-semibold leading-tight text-slate-900"
                        title={nombrePaseLista(gimnasta)}
                      >
                        <EnlaceFichaAlumno id={gimnasta.id}>{nombrePaseLista(gimnasta)}</EnlaceFichaAlumno>
                      </p>
                      <p className="text-xs text-slate-500 truncate px-1">
                        {item.hInicio.slice(0, 5)} - {item.hFin.slice(0, 5)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {editable && !festivo && !cargando && gimnastasVisibles.length > 0 && (
        <div className="glass-panel sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mt-4 flex justify-center rounded-2xl border p-2 md:bottom-5">
          {modoEdicion ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={async () => {
                setIsSubmitting(true);
                try {
                  const nuevas = { ...asistenciasGuardadas };
                  const asistencias = gimnastasVisibles.map((item: any) => {
                    let est = nuevas[item.idUnico]?.estado;
                    if (!est) {
                      est = "ausente";
                      nuevas[item.idUnico] = { estado: est, observaciones: "" };
                    }
                    if (est === "ausente" || est === "presente" || est === "justificado") {
                      return {
                        grupo_id: item.grupoId,
                        gimnasta_id: item.gimnasta.id,
                        fecha: fechaStr,
                        estado: est,
                        observaciones: nuevas[item.idUnico].observaciones || "",
                      };
                    }
                    return null;
                  }).filter(Boolean);
                  await registrarAsistencias(asistencias);
                  setAsistenciasGuardadas(nuevas);
                  cacheAsistencias.current.set(fechaStr, nuevas);
                  setModoEdicion(false);
              setToastMensaje("Día registrado con éxito");
                } catch (error) {
                  console.error(error);
                  setToastMensaje("Error al registrar");
                } finally {
                  setIsSubmitting(false);
                  setTimeout(() => setToastMensaje(""), 3000);
                }
              }}
              className="primary-action mx-auto min-h-12 w-full max-w-md disabled:opacity-50"
            >
              {isSubmitting ? "Registrando..." : "Registrar día"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setModoEdicion(true)}
              className="secondary-action mx-auto min-h-12 w-full max-w-md"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
              Editar Registro
            </button>
          )}
        </div>
      )}

      {toastMensaje && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-6 py-3 rounded-full shadow-lg z-50 animate-slide-up flex items-center gap-2 font-medium w-[90%] max-w-sm justify-center">
          <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {toastMensaje}
        </div>
      )}

      {sheetAbierto && (
        <PortalCapa>
        <div 
          className="modal-backdrop fixed inset-0 z-[100] flex flex-col justify-end transition-opacity"
          onClick={() => setSheetAbierto(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Modificar asistencia"
        >
          <div 
            className="glass-panel rounded-t-3xl w-full max-w-lg mx-auto overflow-hidden animate-slide-up pb-safe"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-lg font-semibold text-slate-900">Modificar Asistencia</h3>
              <button 
                type="button"
                onClick={() => setSheetAbierto(false)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                aria-label="Cerrar"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="px-6 py-6 space-y-6">
              {itemSheet && (
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-100">
                    {itemSheet.gimnasta.urlFoto ? (
                      <img src={itemSheet.gimnasta.urlFoto} alt="" decoding="async" className="w-full h-full object-cover" />
                    ) : (
                       <div className="w-full h-full flex items-center justify-center text-slate-400 font-medium">
                          {itemSheet.gimnasta.nombre.charAt(0)}{itemSheet.gimnasta.apellidos.charAt(0)}
                       </div>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{nombrePaseLista(itemSheet.gimnasta)}</p>
                    <p className="text-sm text-slate-500">{itemSheet.hInicio.slice(0, 5)} - {itemSheet.hFin.slice(0, 5)}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={() => setEstadoSheet("presente")}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${estadoSheet === "presente" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-200 hover:border-emerald-200"}`}
                >
                  <span className="font-semibold">Presente</span>
                  {estadoSheet === "presente" && <div className="w-3 h-3 rounded-full bg-emerald-500"></div>}
                </button>
                <button
                  type="button"
                  onClick={() => setEstadoSheet("ausente")}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${estadoSheet === "ausente" ? "border-red-500 bg-red-50 text-red-700" : "border-slate-200 hover:border-red-200"}`}
                >
                  <span className="font-semibold">Falta No Justificada</span>
                  {estadoSheet === "ausente" && <div className="w-3 h-3 rounded-full bg-red-500"></div>}
                </button>
                <button
                  type="button"
                  onClick={() => setEstadoSheet("justificado")}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${estadoSheet === "justificado" ? "border-amber-400 bg-amber-50 text-amber-700" : "border-slate-200 hover:border-amber-200"}`}
                >
                  <span className="font-semibold">Falta Justificada</span>
                  {estadoSheet === "justificado" && <div className="w-3 h-3 rounded-full bg-amber-400"></div>}
                </button>
              </div>

              {estadoSheet === "justificado" && (
                <div className="animate-fade-in">
                  <label className="block text-sm font-medium text-slate-700 mb-2">Motivo de la justificación</label>
                  <input
                    type="text"
                    value={obsSheet}
                    onChange={(e) => setObsSheet(e.target.value)}
                    placeholder="Enfermedad, viaje, etc."
                    className="w-full rounded-xl border-slate-300 focus:border-amber-500 focus:ring-amber-500"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={guardarSheetFalta}
                className="primary-action w-full"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
        </PortalCapa>
      )}
    </div>
  );
}

