/** Horarios históricos de PostgreSQL pueden incluir segundos cero. No redondear otros valores. */
export function normalizarHoraHorario(valor: string): string {
  return /^([01]\d|2[0-3]):[0-5]\d:00$/.test(valor) ? valor.slice(0, 5) : valor;
}
