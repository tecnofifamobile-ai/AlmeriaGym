import { gruposEnFecha, type CambioHorarioGuardado } from "../grupos/cambiosHorario";
import { cuotaMensualPorMinutos, type CuotasHorarioCobro } from "./precios-cobro";

type Horario = { hora_inicio?: string | null; hora_fin?: string | null };
type Matricula = {
  id: string;
  grupo_id: string | null;
  gimnasta_id: string | null;
  horarios?: Record<string, Horario> | null;
  hora_inicio?: string | null;
  hora_fin?: string | null;
};
type Grupo = { id: string; estado?: string | null; dias: string[]; horarios: Record<string, Horario> | null; gimnastas: Matricula[] };

function duracion(horario: Horario) {
  const minutos = (hora?: string | null) => {
    if (!hora || !/^\d{2}:\d{2}(?::\d{2})?$/.test(hora)) return NaN;
    const [h, m] = hora.split(":").map(Number);
    return h < 24 && m < 60 ? h * 60 + m : NaN;
  };
  const diferencia = minutos(horario.hora_fin) - minutos(horario.hora_inicio);
  return Number.isFinite(diferencia) ? Math.max(0, diferencia) : 0;
}

/** Los cambios del 1 al 10 cobran la tarifa nueva; los posteriores conservan la anterior ese mes. */
export function prepararCobroPorHorarios<T extends Grupo>(
  grupos: T[], cambios: CambioHorarioGuardado[], idsCategoria: Set<string>, mes: number, year: number,
) {
  const cuotasPorGimnasta = new Map<string, CuotasHorarioCobro>();
  const gruposPeriodo = new Map<string, T>();
  const ultimaUbicacion = new Map<string, string>();
  const horariosIniciales = new Map<string, Map<number, { horarios: Record<string, Horario>; minutosSemanales: number }>>();
  const combinado = mes === 9 && year === 2026;
  for (const mesPeriodo of combinado ? [9, 10] : [mes]) {
    const diasMes = new Date(Date.UTC(year, mesPeriodo, 0)).getUTCDate();
    const primerDia = mesPeriodo === 9 ? 16 : 1;
    const minutosTarifa = new Map<string, number>();
    // El día 10 decide el precio; el último día conserva la presentación vigente del horario.
    for (const dia of [primerDia, 10, diasMes]) {
      const fecha = `${year}-${String(mesPeriodo).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
      const minutosPorGimnasta = new Map<string, number>();
      for (const grupo of gruposEnFecha(grupos, cambios, fecha)) {
        if (!idsCategoria.has(grupo.id) || grupo.estado === "archivado") continue;
        const acumulado = gruposPeriodo.get(grupo.id) ?? { ...grupo, gimnastas: [] };
        const matriculas = new Map(acumulado.gimnastas.map(m => [m.id, m]));
        for (const matricula of grupo.gimnastas) {
          if (!matricula.gimnasta_id) continue;
          matriculas.set(matricula.id, matricula);
          ultimaUbicacion.set(matricula.id, grupo.id);
          const horarios = matricula.horarios && Object.keys(matricula.horarios).length ? matricula.horarios : grupo.horarios;
          const minutos = horarios
            ? Object.values(horarios).reduce((total, horario) => total + duracion(horario), 0)
            : duracion(matricula) * Math.max(1, grupo.dias.length);
          minutosPorGimnasta.set(matricula.gimnasta_id, (minutosPorGimnasta.get(matricula.gimnasta_id) ?? 0) + minutos);
          if (dia === primerDia) {
            const mesesIniciales = horariosIniciales.get(matricula.gimnasta_id) ?? new Map();
            const anterior = mesesIniciales.get(mesPeriodo);
            const horarioInicial = horarios || Object.fromEntries(grupo.dias.map(d => [d, { hora_inicio: matricula.hora_inicio, hora_fin: matricula.hora_fin }]));
            mesesIniciales.set(mesPeriodo, {
              horarios: { ...anterior?.horarios, ...horarioInicial },
              minutosSemanales: (anterior?.minutosSemanales ?? 0) + minutos,
            });
            horariosIniciales.set(matricula.gimnasta_id, mesesIniciales);
          }
        }
        gruposPeriodo.set(grupo.id, { ...acumulado, gimnastas: [...matriculas.values()] } as T);
      }
      if (dia === 10) for (const [id, minutos] of minutosPorGimnasta) minutosTarifa.set(id, minutos);
    }
    for (const [id, minutos] of minutosTarifa) {
      const cuotas = cuotasPorGimnasta.get(id) ?? { septiembre: 0, octubre: 0, mes: 0 };
      const cuota = Math.round(cuotaMensualPorMinutos(minutos) * (mesPeriodo === 9 ? 0.5 : 1));
      if (mesPeriodo === 9) cuotas.septiembre = cuota;
      if (mesPeriodo === 10) cuotas.octubre = cuota;
      if (mesPeriodo === mes) cuotas.mes = cuota;
      cuotasPorGimnasta.set(id, cuotas);
    }
  }
  // Un traslado después del día 10 puede aparecer en su destino sin cuota allí este mes.
  for (const grupo of gruposPeriodo.values()) for (const matricula of grupo.gimnastas) {
    if (matricula.gimnasta_id && !cuotasPorGimnasta.has(matricula.gimnasta_id)) {
      cuotasPorGimnasta.set(matricula.gimnasta_id, { septiembre: 0, octubre: 0, mes: 0 });
    }
  }
  return {
    grupos: [...gruposPeriodo.values()].map(grupo => ({ ...grupo, gimnastas: grupo.gimnastas.filter(m => ultimaUbicacion.get(m.id) === grupo.id) })) as T[],
    cuotasPorGimnasta,
    horariosIniciales,
  };
}
