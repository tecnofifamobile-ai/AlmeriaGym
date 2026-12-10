"use server";

import { AsistenciaRepository } from "@/repositories/AsistenciaRepository";
import { FestivoRepository } from "@/repositories/FestivoRepository";
import { createClient } from "@/lib/supabase/server";
import type { AsistenciaInsert } from "@/types/asistencia";

async function asegurarDiasLectivos(fechas: readonly string[]) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.is_anonymous) throw new Error("Inicia sesión para registrar asistencia.");
  const fechasRegistro = new Set(fechas);
  const festivo = (await FestivoRepository.listar()).find(dia => fechasRegistro.has(dia.fecha));
  if (festivo) throw new Error(`Este día es festivo: ${festivo.nombre}. No se puede registrar asistencia.`);
}

export async function registrarAsistencia(grupoId: string, gimnastaId: string, fecha: string, estado: "presente" | "ausente" | "justificado", observaciones?: string) {
  await asegurarDiasLectivos([fecha]);
  const asistencia: AsistenciaInsert = {
    grupo_id: grupoId,
    gimnasta_id: gimnastaId,
    fecha,
    estado,
    observaciones,
  };
  await AsistenciaRepository.guardar(asistencia);
}

export async function registrarAsistencias(asistencias: AsistenciaInsert[]) {
  if (asistencias.length === 0) return;
  await asegurarDiasLectivos(asistencias.map(asistencia => asistencia.fecha));
  await AsistenciaRepository.guardarMuchas(asistencias);
}

export async function obtenerAsistencias(grupoId: string, fecha: string) {
  return await AsistenciaRepository.obtenerPorFechaYGrupo(grupoId, fecha);
}

export async function obtenerAsistenciasDeGrupos(grupoIds: string[], fecha: string) {
  return await AsistenciaRepository.obtenerPorFechaYGrupos(grupoIds, fecha);
}

export async function borrarAsistencia(grupoId: string, gimnastaId: string, fecha: string) {
  await AsistenciaRepository.eliminar(grupoId, gimnastaId, fecha);
}
