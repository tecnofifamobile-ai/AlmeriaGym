import { GrupoRepository } from "@/repositories/GrupoRepository";
import { AsistenciaClient } from "./AsistenciaClient";
import { resolverUrlsAvatarGimnastas } from "@/repositories/GimnastaRepository";
import { AsistenciaRepository } from "@/repositories/AsistenciaRepository";
import { FestivoRepository } from "@/repositories/FestivoRepository";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

function fechaActualEnMadrid() {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find(parte => parte.type === tipo)?.value || "";
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
}

export default async function AsistenciaPage() {
  const gruposConDetalle = (await GrupoRepository.listarConGimnastasParaAsistencia()) as any[];
  const cambiosHorario = await GrupoRepository.listarCambiosHorario();
  const supabase = await createClient();
  const gimnastasPruebaIds = new Set<string>();
  const rutasFoto = new Set<string>();
  for (const grupo of gruposConDetalle) {
    grupo.gimnastas = (grupo.gimnastas || []).filter((a: any) => a.gimnasta && a.gimnasta.activo !== false);
    for (const asignacion of grupo.gimnastas || []) {
      if (!asignacion.gimnasta) continue;
      if (asignacion.gimnasta.en_prueba) gimnastasPruebaIds.add(asignacion.gimnasta.id);
      if (asignacion.gimnasta.ruta_foto) rutasFoto.add(asignacion.gimnasta.ruta_foto);
    }
  }

  const fechaInicial = fechaActualEnMadrid();
  const idsGrupos = gruposConDetalle.map(grupo => grupo.id);
  const [urlsFoto, conteoPrueba, asistenciasIniciales, festivos] = await Promise.all([
    resolverUrlsAvatarGimnastas([...rutasFoto], supabase),
    AsistenciaRepository.contarAsistenciasPresentes([...gimnastasPruebaIds]),
    AsistenciaRepository.obtenerPorFechaYGrupos(idsGrupos, fechaInicial),
    FestivoRepository.listar(),
  ]);
  const urlPorRuta = urlsFoto;
  for (const grupo of gruposConDetalle) {
    for (const asignacion of grupo.gimnastas || []) {
      if (asignacion.gimnasta?.ruta_foto) {
        asignacion.gimnasta.urlFoto = urlPorRuta.get(asignacion.gimnasta.ruta_foto) || null;
      }
    }
  }

  return (
    <div className="animate-panel-in space-y-6">
      <PageHeader
        eyebrow="Operativa diaria"
        title="Asistencia"
        icon="clipboard"
        description="Control de presencia por horarios, consulta histórica y registro de faltas."
      />

      <AsistenciaClient
        grupos={gruposConDetalle}
        cambiosHorario={cambiosHorario}
        asistenciasPrueba={conteoPrueba}
        fechaInicial={fechaInicial}
        asistenciasIniciales={asistenciasIniciales}
        festivos={festivos}
      />
    </div>
  );
}
