"use client";

import { useCallback, useEffect, useState } from "react";

import { CalendarioMensual } from "@/components/planificacion/CalendarioMensual";
import { LineaTiempoEvento } from "@/components/planificacion/LineaTiempoEvento";
import { ModalNotaDia } from "@/components/planificacion/ModalNotaDia";
import { FadeIn } from "@/components/ui/FadeIn";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { listarFechasConNota } from "@/lib/planificacion/notasCalendario";
import { TEMPORADA_ACTIVA_LABEL } from "@/lib/temporada";
import type { Competicion } from "@/types/competicion";
import type { Macrociclo } from "@/types/macrociclo";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Festivo } from "@/lib/calendario/festivos";

type Vista = "calendario" | "lista";

interface MesVista {
  anio: number;
  mes: number;
}

interface Props {
  competiciones: Competicion[];
  macrociclos: Macrociclo[];
  mesVista?: MesVista | null;
  macrocicloResaltado?: Macrociclo | null;
  onMesChange?: (anio: number, mes: number) => void;
  titulo?: string;
  subtitulo?: string;
  permitirNotas?: boolean;
  festivos?: Festivo[];
}

export function CalendarioCompeticiones({
  competiciones,
  macrociclos,
  mesVista,
  macrocicloResaltado,
  onMesChange,
  titulo = "Calendario competitivo",
  subtitulo,
  permitirNotas = true,
  festivos = [],
}: Props) {
  const [vista, setVista] = useState<Vista>("calendario");
  const [notaModal, setNotaModal] = useState<{ abierto: boolean; fecha: string | null }>({
    abierto: false,
    fecha: null,
  });
  const [fechasConNota, setFechasConNota] = useState<string[]>([]);

  const refrescarNotas = useCallback(() => {
    setFechasConNota(listarFechasConNota());
  }, []);

  useEffect(() => {
    refrescarNotas();
  }, [refrescarNotas]);

  function abrirNota(fecha: string) {
    setNotaModal({ abierto: true, fecha });
  }

  return (
    <>
      <div className="surface-card p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="card-title">{titulo}</h2>
            <p className="card-description">
              {subtitulo ??
                `Temporada ${TEMPORADA_ACTIVA_LABEL} · ${competiciones.length} evento${
                  competiciones.length !== 1 ? "s" : ""
                }`}
            </p>
          </div>

          <div className="hidden md:block">
            <SegmentedControl
              size="sm"
              value={vista}
              onChange={setVista}
              ariaLabel="Vista del calendario"
              options={[
                { value: "calendario", label: "Mes" },
                { value: "lista", label: "Lista" },
              ]}
            />
          </div>
        </div>

        <div className="mt-6 md:hidden">
          {competiciones.length === 0 ? (
            <EmptyState icon="calendar" title="Agenda vacía" description="No hay competiciones en esta vista." />
          ) : (
            <div className="pl-1">
              {competiciones.map((competicion, indice) => (
                <LineaTiempoEvento key={competicion.id} competicion={competicion} esUltimo={indice === competiciones.length - 1} />
              ))}
            </div>
          )}
        </div>

        <FadeIn animationKey={vista} className="mt-6 hidden md:block">
          {vista === "calendario" ? (
            <>
              <p className="mb-3 text-xs text-slate-400">
                {permitirNotas
                  ? "Haz clic en un día para añadir una nota. Pulsa un evento para ver detalles."
                  : "Calendario de referencia. Los colores indican el macrociclo de cada día."}
              </p>
              <CalendarioMensual
                competiciones={competiciones}
                macrociclos={macrociclos}
                mesVista={mesVista}
                macrocicloResaltado={macrocicloResaltado}
                fechasConNota={fechasConNota}
                festivos={festivos}
                onMesChange={onMesChange}
                onDiaClick={permitirNotas ? abrirNota : () => {}}
              />
            </>
          ) : competiciones.length === 0 ? (
            <p className="text-sm text-slate-500">No hay competiciones en esta vista.</p>
          ) : (
            <div className="pl-1">
              {competiciones.map((c, i) => (
                <LineaTiempoEvento
                  key={c.id}
                  competicion={c}
                  esUltimo={i === competiciones.length - 1}
                />
              ))}
            </div>
          )}
        </FadeIn>
      </div>

      {permitirNotas && (
        <ModalNotaDia
          abierto={notaModal.abierto}
          fecha={notaModal.fecha}
          onCerrar={() => setNotaModal({ abierto: false, fecha: null })}
          onGuardada={refrescarNotas}
        />
      )}
    </>
  );
}
