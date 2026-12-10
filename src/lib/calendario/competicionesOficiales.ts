import type { CompeticionInsert, NivelCompeticion } from "@/types/competicion";
import { TEMPORADA_ACTIVA_ID } from "@/lib/temporada";

/** IDs fijos para seed idempotente del calendario oficial. */
export const IDS_COMPETICIONES_OFICIALES = {
  andalucia: "a1000001-0001-4001-8001-000000000001",
  openMadrid: "a1000001-0001-4001-8001-000000000002",
  torneoJico: "a1000001-0001-4001-8001-000000000003",
  espana: "a1000001-0001-4001-8001-000000000004",
  diputacionAlmeria: "a1000001-0001-4001-8001-000000000005",
} as const;

export interface CompeticionOficialSeed extends CompeticionInsert {
  id: string;
}

function oficial(
  id: string,
  nombre: string,
  fecha_inicio: string,
  fecha_fin: string | null,
  nivel: NivelCompeticion,
  es_pico_forma: boolean,
): CompeticionOficialSeed {
  return {
    id,
    temporada_id: TEMPORADA_ACTIVA_ID,
    nombre,
    fecha_inicio,
    fecha_fin,
    nivel,
    es_pico_forma,
    es_oficial: true,
    notas: null,
    organizador: null,
    importancia: es_pico_forma ? "alta" : "media",
  };
}

/** Calendario oficial — Temporada 2026-27 (competiciones en 2027). */
export const COMPETICIONES_OFICIALES: readonly CompeticionOficialSeed[] = [
  oficial(
    IDS_COMPETICIONES_OFICIALES.andalucia,
    "Cto. de Andalucía Absoluto y Base",
    "2027-03-13",
    "2027-03-15",
    "mixto",
    false,
  ),
  oficial(
    IDS_COMPETICIONES_OFICIALES.openMadrid,
    "OPEN MADRID ACRO",
    "2027-03-28",
    "2027-03-29",
    "mixto",
    false,
  ),
  oficial(
    IDS_COMPETICIONES_OFICIALES.torneoJico,
    "XII TORNEO JICO",
    "2027-05-08",
    "2027-05-10",
    "mixto",
    false,
  ),
  oficial(
    IDS_COMPETICIONES_OFICIALES.espana,
    "RFEG Campeonato de España Base y Absoluto",
    "2027-05-19",
    "2027-05-24",
    "mixto",
    true,
  ),
  oficial(
    IDS_COMPETICIONES_OFICIALES.diputacionAlmeria,
    "DIPUTACIÓN ALMERÍA 1º FASE ACRO",
    "2027-06-20",
    null,
    "base",
    false,
  ),
] as const;

/** @deprecated Usar COMPETICIONES_OFICIALES */
export const COMPETICIONES_OFICIALES_2025_26 = COMPETICIONES_OFICIALES;
