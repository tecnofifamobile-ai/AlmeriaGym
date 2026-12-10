import { DashboardWorkspace } from "@/components/dashboard/DashboardWorkspace";
import { calcularResumenDashboard } from "@/lib/dashboard/resumenDashboard";
import { anioEdadCompeticion } from "@/lib/temporada";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { GimnastaRepository } from "@/repositories/GimnastaRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";

import { AsistenciaRepository } from "@/repositories/AsistenciaRepository";
import type { Alerta } from "@/components/dashboard/CentroAlertas";
import Link from 'next/link';
import {obtenerAcceso} from '@/lib/autorizacion/server';
import {puede} from '@/lib/autorizacion/permisos';
import {ENLACES_NAV} from '@/components/layout/navLinks';

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const acceso=await obtenerAcceso();
  if(!acceso?.activo) return null;
  if(!puede(acceso,'dashboard.ver') || !(['gimnastas.ver','conjuntos.ver','asistencia.ver','grupos.ver'] as const).every(p=>puede(acceso,p)))
    return <div className="space-y-6"><header><p className="page-eyebrow">AcroStella</p><h1 className="page-title">Tu espacio</h1><p className="page-description">Accede a las herramientas disponibles para tu cuenta.</p></header><div className="grid gap-4 sm:grid-cols-2">{ENLACES_NAV.filter(item=>item.permiso && puede(acceso,item.permiso)).map(item=><Link key={item.href} href={item.href} className="surface-card p-5 font-semibold text-emerald-800">{item.label}</Link>)}</div></div>;
  const [temporada, gimnastas, conjuntos, gimnastasConGrupoIds] = await Promise.all([
    ReferenciaRepository.temporadaActiva(),
    GimnastaRepository.listarSinFotos(),
    ConjuntoRepository.listarParaDashboard(),
    GimnastaRepository.listarIdsConGrupo(),
  ]);
  const anioCompeticion = anioEdadCompeticion(temporada);
  const gimnastasConGrupo = new Set(gimnastasConGrupoIds);

  const resumen = calcularResumenDashboard(gimnastas, conjuntos, anioCompeticion);

  const alertas: Alerta[] = [];
  
  const gimnastasPruebaIds = gimnastas.filter(g => g.en_prueba).map(g => g.id);
  let conteoPrueba: Record<string, number> = {};
  if (gimnastasPruebaIds.length > 0) {
      conteoPrueba = await AsistenciaRepository.contarAsistenciasPresentes(gimnastasPruebaIds);
  }

  gimnastas.forEach(g => {
    // Los avisos de prueba se insertan primero y el centro conserva este orden
    // mediante su categoría prioritaria.
    if (g.en_prueba) {
       const dias = conteoPrueba[g.id] || 0;
       const max = g.max_dias_prueba || 2;
       if (dias >= max) {
         alertas.push({
           id: `prueba-fin-${g.id}`,
           categoria: "dias-prueba",
           tipo: "peligro",
           titulo: `Prueba Finalizada: ${g.nombre} ${g.apellidos}`,
           mensaje: `Ha superado su límite de prueba (${dias}/${max} asistencias). Contactar tutor y formalizar alta.`,
           link: `/gimnastas/${g.id}`
         });
       } else if (dias > 0 && dias === max - 1) {
         alertas.push({
           id: `prueba-aviso-${g.id}`,
           categoria: "dias-prueba",
           tipo: "info",
           titulo: `Último día de prueba: ${g.nombre} ${g.apellidos}`,
           mensaje: `Hoy es su último día de prueba (${dias}/${max}).`,
           link: `/gimnastas/${g.id}`
         });
       }
    }

    if (!g.telefono) {
      alertas.push({
        id: `falta-telefono-${g.id}`,
        categoria: "falta-telefono",
        tipo: g.en_prueba ? "info" : "advertencia",
        titulo: `Falta teléfono: ${g.nombre} ${g.apellidos}`,
        mensaje: "No hay ningún teléfono de contacto registrado.",
        link: `/gimnastas/${g.id}`,
      });
    }

    if (!g.fecha_nacimiento || g.fecha_nacimiento <= "1900-01-01") {
      alertas.push({
        id: `falta-fecha-${g.id}`,
        categoria: "falta-fecha",
        tipo: "advertencia",
        titulo: `Falta fecha de nacimiento: ${g.nombre} ${g.apellidos}`,
        mensaje: "La fecha de nacimiento está pendiente de confirmar.",
        link: `/gimnastas/${g.id}`,
      });
    }

    if (g.activo && !gimnastasConGrupo.has(g.id)) {
      alertas.push({
        id: `falta-grupo-${g.id}`,
        categoria: "falta-grupo",
        tipo: "advertencia",
        titulo: `Falta grupo: ${g.nombre} ${g.apellidos}`,
        mensaje: "La gimnasta no está matriculada en ningún grupo de entrenamiento.",
        link: `/gimnastas/${g.id}`,
      });
    }

  });

  return <DashboardWorkspace resumen={resumen} alertas={alertas} />;
}
