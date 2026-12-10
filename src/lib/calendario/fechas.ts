const MS_DIA = 86_400_000;

/** Convierte Date o ISO date (YYYY-MM-DD) a Date UTC medianoche. */
export function parseFechaISO(fecha: string | Date): Date {
  if (fecha instanceof Date) {
    return new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));
  }
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatoISO(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

export function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getTime() + dias * MS_DIA);
}

export function diferenciaDias(desde: Date, hasta: Date): number {
  return Math.round((hasta.getTime() - desde.getTime()) / MS_DIA);
}

/** Lunes de la semana ISO que contiene `fecha`. */
export function inicioSemanaISO(fecha: string | Date): string {
  const d = parseFechaISO(fecha);
  const dia = d.getUTCDay();
  const offset = dia === 0 ? -6 : 1 - dia;
  return formatoISO(sumarDias(d, offset));
}

export function finSemanaISO(fecha: string | Date): string {
  return formatoISO(sumarDias(parseFechaISO(inicioSemanaISO(fecha)), 6));
}

export function rangoFechas(inicio: string, fin: string): string[] {
  const fechas: string[] = [];
  let cursor = parseFechaISO(inicio);
  const end = parseFechaISO(fin);
  while (cursor.getTime() <= end.getTime()) {
    fechas.push(formatoISO(cursor));
    cursor = sumarDias(cursor, 1);
  }
  return fechas;
}

export function finEfectivo(competicion: { fecha_inicio: string; fecha_fin: string | null }): string {
  return competicion.fecha_fin ?? competicion.fecha_inicio;
}

export function solapanRangos(
  inicioA: string,
  finA: string,
  inicioB: string,
  finB: string,
): boolean {
  return inicioA <= finB && finA >= inicioB;
}
