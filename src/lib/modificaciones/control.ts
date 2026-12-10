import { cuotaMensualPorMinutos } from "@/lib/excel/precios-cobro";

export type SituacionControl = {
  id: string;
  nombre: string;
  telefono: string;
  grupos: string;
  minutos: number;
  precio: number | null;
  /** Importe del último control enviado; se muestra sin usarlo como tarifa para detectar cambios. */
  importePago?: number | null;
  /** Cuota del mes ya cerrado; informativa, no sustituye la nueva mensualidad. */
  precioMes?: number | null;
  horario: string;
  activo: boolean;
  prueba: boolean;
};
export type InstantaneaControl = {
  version: 1;
  grupo: {
    id: string;
    nombre: string;
    sede: string;
    profesor: string;
    dias: string;
  };
  fecha: string;
  mes: string;
  filas: SituacionControl[];
  avisos: string[];
  bajasClub?: string[];
  idsClub?: string[];
  revisionAltas?: 1;
  revisionTarifas?: 1;
  revisionBajas?: 1;
  pagoAnterior?: {
    version: 1;
    controlId: string;
    periodo: string;
    importes: Record<string, number | null>;
  };
  /** Cálculo transitorio: se retira al congelar pagoAnterior. */
  importesCombinado?: Record<string, number | null>;
  /** Evidencia recuperada que falta en la referencia original. Se congela al preparar. */
  antecedentes?: {
    id: string;
    situacion: SituacionControl;
    fuente: string;
    constatadaHasta: string;
    fechaBaja: string | null;
    nota?: string;
  }[];
  /** Evidencia de versiones antiguas; no determina altas frente a un cobro confirmado. */
  altasHistoricas?: {
    id: string;
    fechaRegistro: string;
    primeraAsistencia: string | null;
  }[];
  anotaciones: {
    tipo?: "manual" | "baja";
    alumnoId: string;
    nombre: string;
    fecha: string;
    texto: string;
  }[];
};
export type ModificacionControl = {
  id: string;
  nombre: string;
  telefono: string;
  tipo: "Alta" | "Baja" | "Retirada del grupo" | "Cambio";
  anterior: SituacionControl | null;
  actual: SituacionControl | null;
};

export function referenciaPagoValida(
  control: InstantaneaControl,
  baseId?: string,
): boolean {
  return (
    control.pagoAnterior?.version === 1 &&
    (!baseId || control.pagoAnterior.controlId === baseId) &&
    !!control.pagoAnterior.periodo &&
    !!control.pagoAnterior.importes &&
    typeof control.pagoAnterior.importes === "object"
  );
}

/** Una corrección de las horas/cuota también invalida un borrador anterior de esa evidencia. */
export function antecedentesActualizados(
  guardado: InstantaneaControl,
  vigente: InstantaneaControl,
): boolean {
  const firma = (s: SituacionControl) =>
    JSON.stringify(
      Object.entries(s)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  const anteriores = new Map(
    (guardado.antecedentes ?? []).map((a) => [a.id, firma(a.situacion)]),
  );
  return (vigente.antecedentes ?? []).every(
    (a) => anteriores.get(a.id) === firma(a.situacion),
  );
}

export function compararControles(
  base: InstantaneaControl,
  actual: InstantaneaControl,
): ModificacionControl[] {
  const consumidos = new Set(base.antecedentes?.map((a) => a.id));
  const recuperadas = (actual.antecedentes ?? [])
    .filter((a) => !consumidos.has(a.id) && a.constatadaHasta <= actual.fecha)
    .map((a) => a.situacion);
  // Lo que ya consta en la referencia prevalece sobre el anexo recuperado.
  const anteriores = new Map(
    [...recuperadas, ...base.filas]
      .filter((f) => f.activo && !f.prueba && !!f.grupos.trim())
      .map((f) => [f.id, f]),
  );
  const actuales = new Map(
    actual.filas
      .filter((f) => f.activo && !!f.grupos.trim())
      .map((f) => [f.id, f]),
  );
  const conocidas = new Set(
    base.anotaciones.map((n) => `${n.alumnoId}:${n.fecha}:${n.texto}`),
  );
  const notasManualesNuevas = new Set(
    actual.anotaciones
      .filter(
        (n) =>
          n.tipo === "manual" &&
          !conocidas.has(`${n.alumnoId}:${n.fecha}:${n.texto}`),
      )
      .map((n) => n.alumnoId),
  );
  const ids = new Set([...anteriores.keys(), ...actuales.keys()]);
  return [...ids]
    .flatMap((id) => {
      const anterior = anteriores.get(id) ?? null;
      const nueva = actuales.get(id) ?? null;
      // Estar únicamente en la tabla de pruebas no acredita una cuota anterior.
      if (!anterior && nueva?.prueba) return [];
      if (
        anterior &&
        nueva &&
        anterior.grupos === nueva.grupos &&
        anterior.horario === nueva.horario &&
        anterior.precio === nueva.precio &&
        anterior.prueba === nueva.prueba &&
        !notasManualesNuevas.has(id)
      )
        return [];
      const persona = nueva ?? anterior!;
      return [
        {
          id,
          nombre: persona.nombre,
          telefono: persona.telefono,
          tipo: !anterior
            ? ("Alta" as const)
            : !nueva
              ? actual.bajasClub?.includes(id) ||
                actual.filas.some((f) => f.id === id && !f.activo) ||
                (actual.idsClub !== undefined && !actual.idsClub.includes(id))
                ? ("Baja" as const)
                : ("Retirada del grupo" as const)
              : ("Cambio" as const),
          anterior:
            anterior && actual.pagoAnterior
              ? {
                  ...anterior,
                  importePago: actual.pagoAnterior.importes[id] ?? null,
                }
              : anterior,
          actual: nueva,
        },
      ];
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Etiquetas del documento; no cambia los nombres guardados de los grupos. */
export function nombreGrupoControl(nombre: string): string {
  const clave = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s/g, "");
  if (clave.includes("tecnificacion")) return "Tecnificación";
  if (clave.includes("escuela")) {
    if (
      /l(?:&|-|y)?x/.test(clave) ||
      (clave.includes("lunes") && clave.includes("miercoles"))
    )
      return "Escuela L - X";
    if (
      /m(?:&|-|y)?j/.test(clave) ||
      (clave.includes("martes") && clave.includes("jueves"))
    )
      return "Escuela M - J";
    if (/escuelav(?:iernes)?$/.test(clave)) return "Escuela V";
  }
  return nombre;
}

export function minutosHorario(
  horarios: Record<
    string,
    { hora_inicio?: string | null; hora_fin?: string | null }
  >,
): number {
  return Object.values(horarios).reduce((total, h) => {
    const leer = (valor: string | null | undefined) => {
      if (!valor || !/^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(valor))
        return NaN;
      const [horas, minutos] = valor.split(":").map(Number);
      return horas * 60 + minutos;
    };
    const duracion = leer(h.hora_fin) - leer(h.hora_inicio);
    return Number.isFinite(total) && duracion > 0 ? total + duracion : NaN;
  }, 0);
}

export function precioSituacion(
  minutos: number,
  prueba = false,
): number | null {
  return prueba
    ? 0
    : !Number.isFinite(minutos) || minutos <= 0
      ? null
      : cuotaMensualPorMinutos(minutos);
}

export function horasControl(minutos: number): string {
  if (!Number.isFinite(minutos) || minutos <= 0) return "Sin horario";
  return `${Math.floor(minutos / 60)}${minutos % 60 ? ` h ${minutos % 60} min` : " h"}/sem`;
}

/** El documento propone la mensualidad nueva; el cobro ya hecho conserva su regla. */
export function aclaracionTarifaControl(
  fila: SituacionControl,
  mes: string,
): string | null {
  const tarifaHorario = precioSituacion(fila.minutos, fila.prueba);
  const cuotaMes = fila.precioMes === undefined ? fila.precio : fila.precioMes;
  if (
    fila.prueba ||
    cuotaMes === null ||
    tarifaHorario === null ||
    tarifaHorario === cuotaMes
  )
    return null;
  const [year, numeroMes] = mes.split("-").map(Number);
  const fecha = new Date(Date.UTC(year, numeroMes - 1, 1));
  const siguiente = new Date(Date.UTC(year, numeroMes, 1));
  const formato = new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${fila.nombre}: nueva cuota de ${tarifaHorario} €/mes desde ${formato.format(siguiente)} (${horasControl(fila.minutos)}). El cobro de ${formato.format(fecha)} conserva ${cuotaMes} € por la regla del día 10.`;
}
