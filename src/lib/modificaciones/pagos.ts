import { prepararCobroPorHorarios } from "@/lib/excel/cobro-horarios";
import {
  calcularPrecioCobro,
  clasificarGimnastaCobro,
} from "@/lib/excel/precios-cobro";
import type { CambioHorarioGuardado } from "@/lib/grupos/cambiosHorario";

type Horario = Record<string, { hora_inicio: string; hora_fin: string }>;
type Grupo = {
  id: string;
  estado: string;
  dias: string[];
  horarios: Horario;
  gimnastas: {
    id: string;
    grupo_id: string;
    gimnasta_id: string;
    horarios: Horario | null;
    hora_inicio: string | null;
    hora_fin: string | null;
    no_asiste_octubre_2026?: boolean;
    gimnasta: {
      id: string;
      activo: boolean;
      en_prueba: boolean;
      fecha_inactivacion: string | null;
    } | null;
  }[];
};

/** El importe del combinado usa exactamente la clasificación y las cuotas de Cobros. */
export function importesCombinadoCobros(
  grupos: Grupo[],
  cambios: CambioHorarioGuardado[],
  ids: Set<string>,
  pruebas: Set<string>,
  presencias: { gimnasta_id: string; fecha: string }[],
) {
  const historico = prepararCobroPorHorarios(grupos, cambios, ids, 9, 2026);
  const fechas = new Map<string, Set<string>>();
  for (const p of presencias) {
    const dias = fechas.get(p.gimnasta_id) ?? new Set<string>();
    dias.add(p.fecha);
    fechas.set(p.gimnasta_id, dias);
  }
  const importes: Record<string, number | null> = {};
  for (const g of historico.grupos)
    for (const m of g.gimnastas) {
      const a = m.gimnasta;
      if (!a) continue;
      const clase = clasificarGimnastaCobro({
        mes: 9,
        year: 2026,
        esGrupoPretemporada: false,
        activo: a.activo,
        fechaInactivacion: a.fecha_inactivacion,
        noAsisteOctubreManual: m.no_asiste_octubre_2026 === true,
        fuePruebaEnElMes: pruebas.has(a.id),
        sigueEnPrueba: a.en_prueba,
        presencias: fechas.get(a.id)?.size ?? 0,
      });
      if (!clase.incluir) continue;
      const importe = clase.esPruebaSinCobro
        ? 0
        : Number.parseFloat(
            calcularPrecioCobro({
              minutosSemanales: 0,
              mes: 9,
              year: 2026,
              esGrupoPretemporada: false,
              noAsisteOctubre: clase.noAsisteOctubre,
              comienzaOctubre: clase.comienzaOctubre,
              cuotasPorHorario: historico.cuotasPorGimnasta.get(a.id),
            }),
          );
      importes[a.id] = Number.isFinite(importe) ? importe : null;
    }
  return importes;
}
