import {
  diferenciaDias,
  finEfectivo,
  formatoISO,
  parseFechaISO,
  sumarDias,
} from "@/lib/calendario/fechas";
import {
  FIN_PREPARACION_TECNICA_ARTISTICA,
  PREPARACION_GENERAL_PRE_TEMPORADA_FIN,
  PREPARACION_GENERAL_PRE_TEMPORADA_INICIO,
  TEMPORADA_FIN,
  TEMPORADA_INICIO,
  VACACIONES_TEMPORADA,
} from "@/lib/temporada";
import type { Macrociclo, FaseMacrociclo } from "@/types/macrociclo";
import type { Competicion } from "@/types/competicion";

const DIAS_PREPARACION_ESPECIFICA = 21;
const DIAS_TRANSICION = 7;
const DIAS_PREVIO_VIAJE = 1;

function semanasEntre(inicio: string, fin: string): number {
  const dias = diferenciaDias(parseFechaISO(inicio), parseFechaISO(fin)) + 1;
  return Math.max(1, Math.round(dias / 7));
}

function diaAnterior(fecha: string): string {
  return formatoISO(sumarDias(parseFechaISO(fecha), -1));
}

function diaSiguiente(fecha: string): string {
  return formatoISO(sumarDias(parseFechaISO(fecha), 1));
}

function requiereViaje(comp: Competicion): boolean {
  const fin = finEfectivo(comp);
  const dias = diferenciaDias(parseFechaISO(comp.fecha_inicio), parseFechaISO(fin)) + 1;
  return dias >= 2 || comp.es_pico_forma;
}

function esPreparacionGeneralPreTemporada(inicio: string): boolean {
  return (
    inicio >= PREPARACION_GENERAL_PRE_TEMPORADA_INICIO &&
    inicio <= PREPARACION_GENERAL_PRE_TEMPORADA_FIN
  );
}

function objetivoFase(fase: FaseMacrociclo, comp: Competicion | null, inicio: string): string {
  switch (fase) {
    case "preparacion_tecnica_artistica":
      return "Creación y desarrollo de las composiciones. Prioridad en técnica y trabajo artístico, con toque de preparación física de mantenimiento.";
    case "preparacion_general":
      if (esPreparacionGeneralPreTemporada(inicio)) {
        return "Preparación física y técnica de verano (22 jun – 31 jul) antes del inicio de temporada en septiembre.";
      }
      return "Desarrollo de base física, elementos nuevos y volumen de entrenamiento progresivo.";
    case "preparacion_especifica":
      return comp
        ? `Aproximación a ${comp.nombre}: reducir volumen, priorizar limpieza de rutina y ajustes técnicos.`
        : "Aproximación competitiva con reducción de carga física.";
    case "competicion":
      return comp
        ? `Bloque competitivo${comp.es_pico_forma ? " (pico de forma)" : ""}: sin tapiz habitual, foco en rendimiento.`
        : "Bloque competitivo sin entrenamiento de tapiz habitual.";
    case "transicion":
      return "Descarga activa, recuperación y revisión técnica ligera antes del siguiente bloque.";
    case "descanso":
      return "Vacaciones. Sin entrenamiento programado en club.";
  }
}

function bloque(
  orden: number,
  fase: FaseMacrociclo,
  inicio: string,
  fin: string,
  comp: Competicion | null,
): Macrociclo | null {
  if (inicio > fin) return null;
  return {
    id: `${fase}-${inicio}-${fin}`,
    orden,
    fase,
    fecha_inicio: inicio,
    fecha_fin: fin,
    semanas: semanasEntre(inicio, fin),
    competicion_id: comp?.id ?? null,
    competicion_nombre: comp?.nombre ?? null,
    objetivo: objetivoFase(fase, comp, inicio),
  };
}

function inicioEneroSiguiente(fecha: string): string {
  const d = parseFechaISO(fecha);
  return formatoISO(new Date(Date.UTC(d.getUTCFullYear() + 1, 0, 1)));
}

/** Pre-temporada: prep. general (22 jun – 31 jul) y descansos en vacaciones. */
function bloquesPreTemporada(ordenInicial: number): { bloques: Macrociclo[]; siguienteOrden: number } {
  const bloques: Macrociclo[] = [];
  let orden = ordenInicial;

  const prep = bloque(
    orden++,
    "preparacion_general",
    PREPARACION_GENERAL_PRE_TEMPORADA_INICIO,
    PREPARACION_GENERAL_PRE_TEMPORADA_FIN,
    null,
  );
  if (prep) bloques.push(prep);

  for (const vac of VACACIONES_TEMPORADA) {
    const descanso = bloque(orden++, "descanso", vac.inicio, vac.fin, null);
    if (descanso) {
      descanso.competicion_nombre = vac.nombre;
      bloques.push(descanso);
    }
  }

  return { bloques, siguienteOrden: orden };
}

/**
 * Genera macrociclos a partir del calendario competitivo.
 * 22 jun–31 jul 2026: prep. general · Ago: vacaciones · Sept–dic: técnica/artística · Ene–jun: bloques competitivos.
 * Tras la última competición no hay transición ni entrenamiento de verano.
 */
export function construirMacrociclos(competiciones: Competicion[]): Macrociclo[] {
  const ordenadas = [...competiciones].sort((a, b) =>
    a.fecha_inicio.localeCompare(b.fecha_inicio),
  );

  if (ordenadas.length === 0) {
    const bloques: Macrociclo[] = [];
    const pre = bloquesPreTemporada(1);
    bloques.push(...pre.bloques);
    let orden = pre.siguienteOrden;

    const artistica = bloque(
      orden++,
      "preparacion_tecnica_artistica",
      TEMPORADA_INICIO,
      FIN_PREPARACION_TECNICA_ARTISTICA,
      null,
    );
    if (artistica) bloques.push(artistica);

    const eneroJunio = bloque(
      orden,
      "preparacion_general",
      inicioEneroSiguiente(TEMPORADA_INICIO),
      TEMPORADA_FIN,
      null,
    );
    if (eneroJunio) bloques.push(eneroJunio);

    return bloques.length > 0
      ? bloques
      : [
          {
            id: "temporada-completa",
            orden: 1,
            fase: "preparacion_general",
            fecha_inicio: TEMPORADA_INICIO,
            fecha_fin: TEMPORADA_FIN,
            semanas: semanasEntre(TEMPORADA_INICIO, TEMPORADA_FIN),
            competicion_id: null,
            competicion_nombre: null,
            objetivo:
              "Temporada sin competiciones agendadas. Mantén progresión general hasta definir el calendario.",
          },
        ];
  }

  const bloques: Macrociclo[] = [];
  const pre = bloquesPreTemporada(1);
  bloques.push(...pre.bloques);
  let orden = pre.siguienteOrden;

  let cursor = TEMPORADA_INICIO;

  if (cursor <= FIN_PREPARACION_TECNICA_ARTISTICA) {
    const artistica = bloque(
      orden++,
      "preparacion_tecnica_artistica",
      cursor,
      FIN_PREPARACION_TECNICA_ARTISTICA,
      null,
    );
    if (artistica) bloques.push(artistica);
    cursor = inicioEneroSiguiente(FIN_PREPARACION_TECNICA_ARTISTICA);
  }

  const ultimaComp = ordenadas[ordenadas.length - 1];

  for (const comp of ordenadas) {
    const finComp = finEfectivo(comp);
    const esUltima = comp.id === ultimaComp.id;
    const inicioEspecifica = formatoISO(
      sumarDias(parseFechaISO(comp.fecha_inicio), -DIAS_PREPARACION_ESPECIFICA),
    );
    const inicioCompetitivo = requiereViaje(comp)
      ? formatoISO(sumarDias(parseFechaISO(comp.fecha_inicio), -DIAS_PREVIO_VIAJE))
      : comp.fecha_inicio;
    const finEspecifica = diaAnterior(inicioCompetitivo);
    const finTransicion = formatoISO(sumarDias(parseFechaISO(finComp), DIAS_TRANSICION));

    const general = bloque(orden++, "preparacion_general", cursor, diaAnterior(inicioEspecifica), null);
    if (general) bloques.push(general);

    const especifica = bloque(orden++, "preparacion_especifica", inicioEspecifica, finEspecifica, comp);
    if (especifica) bloques.push(especifica);

    const competitivo = bloque(orden++, "competicion", inicioCompetitivo, finComp, comp);
    if (competitivo) bloques.push(competitivo);

    if (!esUltima) {
      const transicion = bloque(orden++, "transicion", diaSiguiente(finComp), finTransicion, comp);
      if (transicion) bloques.push(transicion);
      cursor = diaSiguiente(finTransicion);
    }
  }

  return bloques;
}

export function macrocicloActivo(
  macrociclos: Macrociclo[],
  fecha = formatoISO(new Date()),
): Macrociclo | null {
  if (macrociclos.length === 0) return null;

  const exacto = macrociclos.find((m) => m.fecha_inicio <= fecha && m.fecha_fin >= fecha);
  if (exacto) return exacto;

  if (fecha < macrociclos[0].fecha_inicio) {
    return (
      macrociclos.find((m) => m.fase === "preparacion_general") ?? macrociclos[0]
    );
  }

  if (fecha > macrociclos[macrociclos.length - 1].fecha_fin) {
    return macrociclos[macrociclos.length - 1];
  }

  const bloqueAnterior = [...macrociclos]
    .filter((m) => m.fecha_fin < fecha)
    .sort((a, b) => b.fecha_fin.localeCompare(a.fecha_fin))[0];

  return bloqueAnterior ?? null;
}

export function macrocicloEnFecha(fecha: string, macrociclos: Macrociclo[]): Macrociclo | null {
  return (
    macrociclos.find((m) => m.fecha_inicio <= fecha && m.fecha_fin >= fecha) ?? null
  );
}

/** Competiciones aplicables a un conjunto según su vía (base / absoluto). */
export function competicionesParaConjunto(
  competiciones: Competicion[],
  via: "base" | "absoluto",
): Competicion[] {
  return competiciones.filter((c) => c.nivel === "mixto" || c.nivel === via);
}
