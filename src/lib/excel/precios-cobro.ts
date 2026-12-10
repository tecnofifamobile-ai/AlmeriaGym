export const PERIODO_COBRO_COMBINADO = "2º Quincena Septiembre + Octubre 2026";

export type CuotasHorarioCobro = { septiembre: number; octubre: number; mes: number };

const TARIFAS_HORAS = [
  { h: 20, p: 180 }, { h: 18, p: 165 }, { h: 17, p: 155 },
  { h: 16, p: 145 }, { h: 15, p: 135 }, { h: 14, p: 125 },
  { h: 13, p: 120 }, { h: 12, p: 110 }, { h: 11, p: 105 },
  { h: 10, p: 95 }, { h: 9, p: 90 }, { h: 8, p: 80 },
  { h: 6, p: 70 }, { h: 4, p: 54 }, { h: 3, p: 42 },
  { h: 2, p: 30 },
];

export function cuotaMensualPorMinutos(minutosSemanales: number) {
  const horas = Math.floor((Math.max(0, minutosSemanales) + 30) / 60);
  return TARIFAS_HORAS.find(tarifa => horas >= tarifa.h)?.p ?? 0;
}

export function calcularPrecioCobro({
  minutosSemanales,
  mes,
  year,
  esGrupoPretemporada,
  noAsisteOctubre = false,
  comienzaOctubre = false,
  cuotasPorHorario,
}: {
  minutosSemanales: number;
  mes: number;
  year: number;
  esGrupoPretemporada: boolean;
  noAsisteOctubre?: boolean;
  comienzaOctubre?: boolean;
  cuotasPorHorario?: CuotasHorarioCobro;
}) {
  if (mes === 9 && esGrupoPretemporada) return "40 €";
  if (cuotasPorHorario) {
    const cuota = year === 2026 && mes === 9
      ? (comienzaOctubre ? 0 : cuotasPorHorario.septiembre) + (noAsisteOctubre ? 0 : cuotasPorHorario.octubre)
      : cuotasPorHorario.mes;
    return `${cuota} €`;
  }
  const mensualidad = cuotaMensualPorMinutos(minutosSemanales);
  if (!mensualidad) return "";
  if (year === 2026 && mes === 9) {
    const septiembre = comienzaOctubre ? 0 : Math.round(mensualidad / 2);
    const octubre = noAsisteOctubre ? 0 : mensualidad;
    return `${septiembre + octubre} €`;
  }
  return `${mes === 9 ? Math.round(mensualidad / 2) : mensualidad} €`;
}

export function clasificarGimnastaCobro({
  mes,
  year,
  esGrupoPretemporada,
  activo,
  fechaInactivacion,
  noAsisteOctubreManual,
  fuePruebaEnElMes,
  sigueEnPrueba,
  presencias,
}: {
  mes: number;
  year: number;
  esGrupoPretemporada: boolean;
  activo: boolean;
  fechaInactivacion?: string | null;
  noAsisteOctubreManual: boolean;
  fuePruebaEnElMes: boolean;
  sigueEnPrueba: boolean;
  presencias: number;
}) {
  const controlCombinado = year === 2026 && mes === 9 && !esGrupoPretemporada;
  const mesInactivacion = fechaInactivacion?.slice(0, 7);
  const periodoSolicitado = `${year}-${String(mes).padStart(2, "0")}`;
  const incluir = activo
    || mesInactivacion === periodoSolicitado
    || (controlCombinado && mesInactivacion === "2026-10");
  const noAsisteOctubre = controlCombinado && (!activo || noAsisteOctubreManual);
  const comienzaOctubre = controlCombinado
    && !noAsisteOctubre
    && ((fuePruebaEnElMes && presencias === 3)
      || (!fuePruebaEnElMes && !sigueEnPrueba && presencias === 0));
  const esPruebaSinCobro = fuePruebaEnElMes && presencias <= 2;
  return { incluir, noAsisteOctubre, comienzaOctubre, esPruebaSinCobro };
}
