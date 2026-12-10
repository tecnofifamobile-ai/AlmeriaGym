import { finEfectivo, formatoISO, parseFechaISO, sumarDias } from "@/lib/calendario/fechas";
import type { Competicion } from "@/types/competicion";

export interface CeldaMes {
  fecha: string;
  enMesActual: boolean;
}

const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;

export function etiquetaMesAnio(anio: number, mes: number): string {
  return new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(anio, mes, 1)));
}

export function construirGrillaMes(anio: number, mes: number): CeldaMes[] {
  const primerDia = new Date(Date.UTC(anio, mes, 1));
  const diaSemana = primerDia.getUTCDay();
  const offset = diaSemana === 0 ? -6 : 1 - diaSemana;
  const inicioGrilla = sumarDias(primerDia, offset);

  const celdas: CeldaMes[] = [];
  for (let i = 0; i < 42; i++) {
    const fecha = sumarDias(inicioGrilla, i);
    celdas.push({
      fecha: formatoISO(fecha),
      enMesActual: fecha.getUTCMonth() === mes,
    });
  }
  return celdas;
}

export function competicionesEnDia(
  competiciones: Competicion[],
  fecha: string,
): Competicion[] {
  return competiciones.filter((c) => {
    const fin = finEfectivo(c);
    return c.fecha_inicio <= fecha && fin >= fecha;
  });
}

export function esHoy(fecha: string): boolean {
  return fecha === formatoISO(new Date());
}

export function esPasado(fecha: string): boolean {
  return fecha < formatoISO(new Date());
}

export { DIAS_SEMANA };
