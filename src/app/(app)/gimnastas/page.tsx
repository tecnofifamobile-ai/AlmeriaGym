import { GimnastasWorkspace } from "@/components/gimnastas/GimnastasWorkspace";
import {
  parseCampoOrdenGimnasta,
} from "@/lib/gimnastas/ordenarGimnastas";
import { parseDireccionOrden } from "@/lib/ordenacion";
import { anioEdadCompeticion } from "@/lib/temporada";
import { GimnastaRepository } from "@/repositories/GimnastaRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";
import type { FiltroActivo, FiltroGenero } from "@/types/gimnasta";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{
    q?: string;
    activo?: FiltroActivo;
    genero?: FiltroGenero;
    orden?: string;
    dir?: string;
  }>;
}

export default async function GimnastasPage({ searchParams }: Props) {
  const { q = "", activo: activoParam, genero: generoParam, orden: ordenParam, dir: dirParam } =
    await searchParams;

  const activo: FiltroActivo =
    activoParam === "inactivos" || activoParam === "todos" ? activoParam : "activos";
  const genero: FiltroGenero =
    generoParam === "M" || generoParam === "F" ? generoParam : "todos";

  const [gimnastas, temporada] = await Promise.all([
    GimnastaRepository.listarResumen(),
    ReferenciaRepository.temporadaActiva(),
  ]);
  const anioCompeticion = anioEdadCompeticion(temporada);

  const orden = parseCampoOrdenGimnasta(ordenParam);
  const dir = parseDireccionOrden(dirParam);

  return (
    <GimnastasWorkspace
      gimnastas={gimnastas}
      anioCompeticion={anioCompeticion}
      initialBusqueda={q}
      initialActivo={activo}
      initialGenero={genero}
      initialOrden={orden}
      initialDir={dir}
    />
  );
}
