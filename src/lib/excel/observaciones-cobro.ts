type HorarioObservacion = Record<string, { hora_inicio: string; hora_fin: string }>;

/** Datos del cambio confirmado; la fecha efectiva no aplica por sí sola una transferencia. */
export interface CambioHorarioObservacion {
  nombre: string;
  apellidos: string;
  genero?: string | null;
  fechaInicio: string;
  grupoOrigen: { id: string; nombre: string };
  grupoDestino: { id: string; nombre: string };
  horarioAnterior: HorarioObservacion;
  horarioNuevo: HorarioObservacion;
}

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

function describirHorario(horario: HorarioObservacion) {
  return DIAS.filter(dia => horario[dia]?.hora_inicio && horario[dia]?.hora_fin)
    .map(dia => `${dia} ${horario[dia].hora_inicio.slice(0, 5)} - ${horario[dia].hora_fin.slice(0, 5)}`)
    .join(", ") || "sin horario asignado";
}

/** Texto reutilizable para el bloque de cobros cuando se incorporen los cambios con fecha. */
export function observacionCambioHorario(cambio: CambioHorarioObservacion) {
  const fecha = new Date(`${cambio.fechaInicio}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cambio.fechaInicio) || !Number.isFinite(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== cambio.fechaInicio) {
    throw new Error("La fecha de inicio del cambio no es válida");
  }
  const mes = fecha.toLocaleDateString("es-ES", { month: "long", timeZone: "UTC" });
  const fechaTexto = `${fecha.getUTCDate()} de ${mes[0].toUpperCase()}${mes.slice(1)} de ${fecha.getUTCFullYear()}`;
  const nombre = [cambio.apellidos.trim(), cambio.nombre.trim()].filter(Boolean).join(", ");
  const traslado = cambio.grupoOrigen.id !== cambio.grupoDestino.id
    ? `, por lo que cambiará de grupo a «${cambio.grupoDestino.nombre}»`
    : "";
  const articulo = cambio.genero === "F" ? "La" : "El";
  const ajustePrecio = fecha.getUTCDate() <= 10 ? " Los precios están ajustados acorde al horario nuevo." : "";
  return `${articulo} gimnasta ${nombre} ha efectuado un cambio de horario a partir del ${fechaTexto}. Dicho cambio es de ${describirHorario(cambio.horarioAnterior)} a ${describirHorario(cambio.horarioNuevo)}${traslado}.${ajustePrecio}`;
}
