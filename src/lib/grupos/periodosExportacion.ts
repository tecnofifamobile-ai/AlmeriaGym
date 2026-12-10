export type GrupoPeriodoExportacion = {
  nombre?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
};
const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const PRETEMPORADA = [
  "pretemporada",
  "pre-temporada",
  "previo de temporada",
  "previa de temporada",
];

export function fechaMadridExportacion(ahora = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(
    ahora,
  );
}

export function esGrupoPretemporada(grupo: GrupoPeriodoExportacion) {
  const nombre = (grupo.nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return PRETEMPORADA.some((termino) => nombre.includes(termino));
}

/** Mes 1-12; desde ese jueves a las 00:00 de Madrid se ofrece el mes siguiente. */
export function ultimoJuevesDelMes(year: number, mes: number): string {
  const ultimo = new Date(Date.UTC(year, mes, 0));
  const dia = ultimo.getUTCDate() - ((ultimo.getUTCDay() - 4 + 7) % 7);
  return `${year}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function periodoMaximoExportacion(hoy: string) {
  const [year, mes] = hoy.split("-").map(Number);
  if (hoy < ultimoJuevesDelMes(year, mes)) return { year, mes };
  return mes === 12 ? { year: year + 1, mes: 1 } : { year, mes: mes + 1 };
}

export function nombreMesExportacion(year: number, mes: number) {
  return `${MESES[mes - 1]} ${year}`;
}

function etiquetaPeriodo(
  grupo: GrupoPeriodoExportacion,
  year: number,
  mes: number,
) {
  const nombre = nombreMesExportacion(year, mes);
  return mes === 9
    ? `${esGrupoPretemporada(grupo) ? "Primera quincena" : "Segunda quincena"} · ${nombre}`
    : nombre;
}

/** Misma ventana para Cobros y Asistencias, respetando la vigencia del grupo. */
export function mesesDelGrupo(
  grupo: GrupoPeriodoExportacion,
  hoy = fechaMadridExportacion(),
) {
  const inicio =
    typeof grupo.fecha_inicio === "string"
      ? grupo.fecha_inicio.slice(0, 7)
      : "2026-09";
  const fin =
    typeof grupo.fecha_fin === "string"
      ? grupo.fecha_fin.slice(0, 7)
      : "2027-06";
  let [year, mes] = inicio.split("-").map(Number);
  const [yearFin, mesFin] = fin.split("-").map(Number);
  if (!year || !mes || !yearFin || !mesFin)
    return [{ year: 2026, mes: 9, etiqueta: etiquetaPeriodo(grupo, 2026, 9) }];
  const limite = periodoMaximoExportacion(hoy);
  const resultado: { year: number; mes: number; etiqueta: string }[] = [];
  while (
    (year < yearFin || (year === yearFin && mes <= mesFin)) &&
    (year < limite.year || (year === limite.year && mes <= limite.mes)) &&
    resultado.length < 24
  ) {
    resultado.push({ year, mes, etiqueta: etiquetaPeriodo(grupo, year, mes) });
    mes++;
    if (mes === 13) {
      mes = 1;
      year++;
    }
  }
  return resultado;
}
