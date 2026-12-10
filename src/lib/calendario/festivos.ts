export interface Festivo {
  fecha: string;
  nombre: string;
}

/** Omite festivos al exportar; no modifica la asistencia persistida. */
export function excluirFestivos<T extends { fecha: string }>(
  registros: readonly T[],
  fechasFestivas: ReadonlySet<string>,
): T[] {
  return registros.filter((registro) => !fechasFestivas.has(registro.fecha));
}
