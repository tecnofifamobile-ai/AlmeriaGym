import type { Horarios } from "@/components/ui/SelectorHorarioDias";

export type GrupoDestinoHorario = { id: string; nombre: string; dias: string[]; horarios: Horarios };
export type CambioHorarioGuardado = {
  id: string;
  asignacion_id: string | null;
  gimnasta_id: string;
  grupo_origen_id: string;
  grupo_destino_id: string;
  grupo_origen_nombre: string;
  grupo_destino_nombre: string;
  nombre: string;
  apellidos: string;
  fecha_inicio: string;
  horario_anterior: Horarios;
  horario_nuevo: Horarios;
  estado: "pendiente" | "aplicado" | "cancelado" | "bloqueado";
  ultimo_error: string | null;
  created_at: string;
};

export function fechaLocalClub() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}

type MatriculaPeriodo = { id: string; grupo_id: string | null; horarios?: unknown; hora_inicio?: string | null; hora_fin?: string | null };

/** Reconstruye horarios para exportar meses anteriores o proyectar un cambio pendiente. */
export function gruposEnFecha<T extends { id: string; gimnastas: MatriculaPeriodo[] }>(grupos: T[], cambios: CambioHorarioGuardado[], fecha: string): T[] {
  const resultado = grupos.map(grupo => ({ ...grupo, gimnastas: grupo.gimnastas.map(m => ({ ...m })) }));
  const mover = (cambio: CambioHorarioGuardado, destino: string, horarios: Horarios) => {
    if (!cambio.asignacion_id) return;
    const origen = resultado.find(g => g.gimnastas.some(m => m.id === cambio.asignacion_id));
    const grupoDestino = resultado.find(g => g.id === destino);
    if (!origen || !grupoDestino) return;
    const indice = origen.gimnastas.findIndex(m => m.id === cambio.asignacion_id);
    const [matricula] = origen.gimnastas.splice(indice, 1);
    grupoDestino.gimnastas.push({ ...matricula, grupo_id: destino, horarios, hora_inicio: null, hora_fin: null });
  };
  const ordenar = (a: CambioHorarioGuardado, b: CambioHorarioGuardado) => a.fecha_inicio.localeCompare(b.fecha_inicio) || a.created_at.localeCompare(b.created_at);
  cambios.filter(c => c.estado === "aplicado" && c.fecha_inicio > fecha).sort((a,b) => ordenar(b,a))
    .forEach(c => mover(c, c.grupo_origen_id, c.horario_anterior));
  cambios.filter(c => c.estado === "pendiente" && c.fecha_inicio <= fecha).sort(ordenar)
    .forEach(c => mover(c, c.grupo_destino_id, c.horario_nuevo));
  return resultado;
}
