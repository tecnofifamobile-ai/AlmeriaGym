import {
  diferenciaDias,
  finEfectivo,
  finSemanaISO,
  formatoISO,
  inicioSemanaISO,
  parseFechaISO,
  rangoFechas,
  solapanRangos,
  sumarDias,
} from "@/lib/calendario/fechas";
import type {
  Competicion,
  ContextoPlanificacion,
  DiaPlanificado,
  RestriccionEntrenamiento,
} from "@/types/competicion";

const VENTANA_PROXIMIDAD_DIAS = 7;

function duracionDiasCompeticion(c: Competicion): number {
  return diferenciaDias(parseFechaISO(c.fecha_inicio), parseFechaISO(finEfectivo(c))) + 1;
}

function construirMapaDias(
  semanaInicio: string,
  semanaFin: string,
  competiciones: Competicion[],
): DiaPlanificado[] {
  const mapa = new Map<string, DiaPlanificado>();

  for (const fecha of rangoFechas(semanaInicio, semanaFin)) {
    mapa.set(fecha, {
      fecha,
      zona: "entrenamiento",
      competicion_id: null,
      competicion_nombre: null,
      motivo: null,
    });
  }

  for (const comp of competiciones) {
    const duracion = duracionDiasCompeticion(comp);
    const requiereViaje = duracion >= 2 || comp.es_pico_forma;

    if (requiereViaje) {
      const diaViaje = formatoISO(sumarDias(parseFechaISO(comp.fecha_inicio), -1));
      if (mapa.has(diaViaje)) {
        mapa.set(diaViaje, {
          fecha: diaViaje,
          zona: "viaje",
          competicion_id: comp.id,
          competicion_nombre: comp.nombre,
          motivo: `Desplazamiento previo a ${comp.nombre}`,
        });
      }
    }

    for (const fecha of rangoFechas(comp.fecha_inicio, finEfectivo(comp))) {
      if (!mapa.has(fecha)) continue;
      mapa.set(fecha, {
        fecha,
        zona: "competicion",
        competicion_id: comp.id,
        competicion_nombre: comp.nombre,
        motivo: "Zona de Competición — sin entrenamiento de tapiz",
      });
    }

    const diaPosterior = formatoISO(sumarDias(parseFechaISO(finEfectivo(comp)), 1));
    if (mapa.has(diaPosterior) && comp.es_pico_forma) {
      mapa.set(diaPosterior, {
        fecha: diaPosterior,
        zona: "descarga",
        competicion_id: comp.id,
        competicion_nombre: comp.nombre,
        motivo: "Descarga activa post-pico de forma",
      });
    }
  }

  return Array.from(mapa.values()).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

function construirRestricciones(
  enSemana: Competicion[],
  proximas: Competicion[],
): RestriccionEntrenamiento[] {
  const restricciones: RestriccionEntrenamiento[] = [];

  for (const c of enSemana) {
    restricciones.push({
      codigo: "bloqueo_competicion",
      descripcion: `Anular entrenamiento de tapiz habitual durante ${c.nombre} (${c.fecha_inicio}${c.fecha_fin ? ` → ${c.fecha_fin}` : ""}).`,
      prioridad: "alta",
    });

    if (duracionDiasCompeticion(c) >= 2 || c.es_pico_forma) {
      restricciones.push({
        codigo: "bloqueo_viaje",
        descripcion: `Reservar el día anterior a ${c.nombre} para viaje y logística.`,
        prioridad: "alta",
      });
    }
  }

  for (const c of proximas) {
    const etiqueta = c.es_pico_forma ? "pico de forma" : "competición próxima";
    restricciones.push({
      codigo: "reduccion_carga",
      descripcion: `Reducir carga física intensa: ${c.nombre} (${etiqueta}) en menos de ${VENTANA_PROXIMIDAD_DIAS} días.`,
      prioridad: c.es_pico_forma ? "alta" : "media",
    });
    restricciones.push({
      codigo: "prioridad_rutina",
      descripcion: `Priorizar limpieza técnica y ajustes de rutina ante ${c.nombre}.`,
      prioridad: "media",
    });
  }

  return restricciones;
}

function construirInstruccionesPrompt(enSemana: Competicion[], proximas: Competicion[]): string[] {
  const instrucciones: string[] = [];

  for (const c of enSemana) {
    const dias = duracionDiasCompeticion(c);
    instrucciones.push(
      `La semana incluye ${c.nombre} (${dias} día${dias > 1 ? "s" : ""}). Marca esos días como Zona de Competición y elimina sesiones de tapiz.`,
    );
    if (c.es_pico_forma) {
      instrucciones.push(
        `${c.nombre} es un PICO DE FORMA: minimiza volumen, maximiza precisión y descanso estratégico.`,
      );
    }
  }

  for (const c of proximas) {
    const diasRestantes = diferenciaDias(
      parseFechaISO(formatoISO(new Date())),
      parseFechaISO(c.fecha_inicio),
    );
    instrucciones.push(
      `Competición detectada a ${Math.max(diasRestantes, 0)} días (${c.nombre}): aplicar microciclo de aproximación con reducción de carga física.`,
    );
  }

  return instrucciones;
}

/** Análisis semanal puro (sin acceso a base de datos). */
export function analizarSemanaConCompeticiones(
  fechaReferencia: string | Date,
  competiciones: Competicion[],
): ContextoPlanificacion {
  const semanaInicio = inicioSemanaISO(fechaReferencia);
  const semanaFin = finSemanaISO(fechaReferencia);

  const ventanaDesde = formatoISO(sumarDias(parseFechaISO(semanaInicio), -VENTANA_PROXIMIDAD_DIAS));
  const ventanaHasta = formatoISO(sumarDias(parseFechaISO(semanaFin), VENTANA_PROXIMIDAD_DIAS));

  const competicionesVentana = competiciones.filter((c) => {
    const fin = finEfectivo(c);
    return c.fecha_inicio <= ventanaHasta && fin >= ventanaDesde;
  });

  const competicionesEnSemana = competicionesVentana.filter((c) =>
    solapanRangos(c.fecha_inicio, finEfectivo(c), semanaInicio, semanaFin),
  );

  const competicionesProximas = competicionesVentana.filter((c) => {
    const finComp = finEfectivo(c);
    if (solapanRangos(c.fecha_inicio, finComp, semanaInicio, semanaFin)) return false;
    const diasHastaInicio = diferenciaDias(parseFechaISO(semanaInicio), parseFechaISO(c.fecha_inicio));
    return diasHastaInicio >= 0 && diasHastaInicio <= VENTANA_PROXIMIDAD_DIAS;
  });

  return {
    semana_inicio: semanaInicio,
    semana_fin: semanaFin,
    competiciones_en_semana: competicionesEnSemana,
    competiciones_proximas: competicionesProximas,
    dias: construirMapaDias(semanaInicio, semanaFin, competicionesEnSemana),
    restricciones: construirRestricciones(competicionesEnSemana, competicionesProximas),
    instrucciones_prompt: construirInstruccionesPrompt(competicionesEnSemana, competicionesProximas),
  };
}
