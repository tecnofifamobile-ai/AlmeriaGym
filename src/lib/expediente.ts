import type {
  AsistenciaExpediente,
  HorarioExpediente,
} from "@/types/expediente";

export function origenExpediente(valor: unknown): string {
  if (
    typeof valor !== "string" ||
    !valor.startsWith("/") ||
    valor.startsWith("//") ||
    /[\\\u0000-\u001f]/.test(valor)
  )
    return "/gimnastas";
  try {
    const url = new URL(valor, "https://acrostella.local");
    if (
      url.origin !== "https://acrostella.local" ||
      !/^\/(gimnastas|grupos|conjuntos|asistencia)(\/|$)/.test(url.pathname)
    )
      return "/gimnastas";
    return `${url.pathname}${url.search}`;
  } catch {
    return "/gimnastas";
  }
}

export function edadCronologica(nacimiento: string, hoy: string): number {
  const [ano, mes, dia] = nacimiento.split("-").map(Number);
  const [actual, mesActual, diaActual] = hoy.split("-").map(Number);
  return (
    actual -
    ano -
    (mesActual < mes || (mesActual === mes && diaActual < dia) ? 1 : 0)
  );
}

type Tramo = { hora_inicio?: string; hora_fin?: string };
function mapaHorario(valor: unknown): Record<string, Tramo> {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return {};
  return Object.fromEntries(
    Object.entries(valor).filter(
      ([, tramo]) => tramo && typeof tramo === "object",
    ),
  );
}
export function horariosExpediente(
  dias: unknown,
  horarioGrupo: unknown,
  individual: unknown,
  inicio?: string | null,
  fin?: string | null,
): HorarioExpediente[] {
  const propios = mapaHorario(individual);
  const grupo = mapaHorario(horarioGrupo);
  const listaDias = Object.keys(propios).length
    ? Object.keys(propios)
    : Array.isArray(dias)
      ? dias.filter((d): d is string => typeof d === "string")
      : Object.keys(grupo);
  const orden = [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo",
  ];
  return listaDias
    .map((dia) => {
      const tramo = Object.keys(propios).length
        ? propios[dia]
        : inicio && fin
          ? { hora_inicio: inicio, hora_fin: fin }
          : grupo[dia];
      return {
        dia,
        inicio: tramo?.hora_inicio?.slice(0, 5) ?? "",
        fin: tramo?.hora_fin?.slice(0, 5) ?? "",
      };
    })
    .sort((a, b) => orden.indexOf(a.dia) - orden.indexOf(b.dia));
}

export function resumenAsistencia(registros: AsistenciaExpediente[]) {
  const sesiones = new Map<string, AsistenciaExpediente>();
  for (const registro of registros)
    if (!registro.festivo)
      sesiones.set(`${registro.grupo_id}:${registro.fecha}`, registro);
  const filas = [...sesiones.values()];
  return {
    total: filas.length,
    presentes: filas.filter((r) => r.estado === "presente").length,
    ausentes: filas.filter((r) => r.estado === "ausente").length,
    justificados: filas.filter((r) => r.estado === "justificado").length,
  };
}

export function limitesMes(mes: string, hoy: string) {
  const valido =
    /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) &&
    Number(mes.slice(0, 4)) >= 1900 &&
    Number(mes.slice(0, 4)) <= 2200;
  const valor = valido ? mes : hoy.slice(0, 7);
  const [ano, numero] = valor.split("-").map(Number);
  return {
    mes: valor,
    desde: `${valor}-01`,
    hasta: `${valor}-${new Date(Date.UTC(ano, numero, 0)).getUTCDate()}`,
  };
}
