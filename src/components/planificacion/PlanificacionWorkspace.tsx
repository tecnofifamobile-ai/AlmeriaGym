"use client";

import { useMemo, useState } from "react";

import { CalendarioCompeticiones } from "@/components/planificacion/CalendarioCompeticiones";
import { PanelFestivos } from "@/components/configuracion/PanelFestivos";
import type { Festivo } from "@/lib/calendario/festivos";
import { PanelContextoSemana } from "@/components/planificacion/PanelContextoSemana";
import { PanelMacrociclos } from "@/components/planificacion/PanelMacrociclos";
import { PanelRutinasConjunto } from "@/components/planificacion/PanelRutinasConjunto";
import { SelectorConjuntoPlanificacion } from "@/components/planificacion/SelectorConjuntoPlanificacion";
import { formatoISO, parseFechaISO } from "@/lib/calendario/fechas";
import type { ConjuntoDetallado } from "@/lib/dominio";
import { analizarSemanaConCompeticiones } from "@/lib/planificacion/analisisSemanal";
import {
  competicionesParaConjunto,
  construirMacrociclos,
} from "@/lib/planificacion/MacrocicloService";
import { TEMPORADA_ACTIVA_LABEL } from "@/lib/temporada";
import type { Competicion } from "@/types/competicion";
import type { Macrociclo } from "@/types/macrociclo";

interface Props {
  competiciones: Competicion[];
  conjuntos: ConjuntoDetallado[];
  festivos: Festivo[];
}

export function PlanificacionWorkspace({ competiciones, conjuntos, festivos }: Props) {
  const [conjuntoId, setConjuntoId] = useState<string | null>(null);
  const [mesVista, setMesVista] = useState<{ anio: number; mes: number } | null>(null);
  const [macrocicloResaltado, setMacrocicloResaltado] = useState<Macrociclo | null>(null);

  const conjunto = useMemo(
    () => conjuntos.find((c) => c.id === conjuntoId) ?? null,
    [conjuntos, conjuntoId],
  );

  const competicionesAmbito = useMemo(() => {
    if (!conjunto) return competiciones;
    return competicionesParaConjunto(competiciones, conjunto.via);
  }, [competiciones, conjunto]);

  const macrociclos = useMemo(
    () => construirMacrociclos(competicionesAmbito),
    [competicionesAmbito],
  );

  const contextoSemana = useMemo(
    () => analizarSemanaConCompeticiones(formatoISO(new Date()), competicionesAmbito),
    [competicionesAmbito],
  );

  const ambitoLabel = conjunto ? conjunto.nombre : "Calendario general del club";

  function irAMacrociclo(m: Macrociclo) {
    const fecha = parseFechaISO(m.fecha_inicio);
    setMesVista({ anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() });
    setMacrocicloResaltado(m);
    document.getElementById("calendario-planificacion")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="space-y-6">
      <SelectorConjuntoPlanificacion
        conjuntos={conjuntos}
        conjuntoId={conjuntoId}
        onCambiar={setConjuntoId}
      />

      <PanelContextoSemana contexto={contextoSemana} />

      {conjunto && <PanelRutinasConjunto conjunto={conjunto} />}

      <PanelFestivos festivos={festivos} />

      <div id="calendario-planificacion">
        <CalendarioCompeticiones
          competiciones={competicionesAmbito}
          macrociclos={macrociclos}
          mesVista={mesVista}
          macrocicloResaltado={macrocicloResaltado}
          onMesChange={(anio, mes) => {
            setMesVista({ anio, mes });
            setMacrocicloResaltado(null);
          }}
          titulo={conjunto ? `Calendario de ${conjunto.nombre}` : "Calendario competitivo"}
          subtitulo={
            conjunto
              ? `${competicionesAmbito.length} evento${competicionesAmbito.length !== 1 ? "s" : ""} aplicables · vía ${conjunto.via}`
              : `Temporada ${TEMPORADA_ACTIVA_LABEL} · ${competicionesAmbito.length} evento${competicionesAmbito.length !== 1 ? "s" : ""}`
          }
          permitirNotas
          festivos={festivos}
        />
      </div>

      <PanelMacrociclos
        key={conjuntoId ?? "club"}
        macrociclos={macrociclos}
        ambitoLabel={ambitoLabel}
        macrocicloResaltadoId={macrocicloResaltado?.id ?? null}
        onIrAMacrociclo={irAMacrociclo}
      />
    </div>
  );
}
