"use client";

import { SettingsSwitch } from "@/components/ui/SettingsSwitch";

import { useId, useMemo, useState, useTransition } from "react";
import { SelectorHorarioDias, type Horarios } from "@/components/ui/SelectorHorarioDias";
import { compararGimnastasPorNombre } from "@/lib/asistencia/controlListados";
import { asignarGimnasta } from "../actions";

type GrupoHorario = {
  dias?: string[] | null;
  horarios?: Record<string, { hora_inicio?: string | null; hora_fin?: string | null }> | null;
};
type GimnastaDisponible = { id: string; nombre: string; apellidos?: string | null };

export function FormAsignarGimnasta({
  grupoId,
  grupo,
  gimnastasDisponibles,
}: {
  grupoId: string;
  grupo: GrupoHorario;
  gimnastasDisponibles: GimnastaDisponible[];
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [modoHorario, setModoHorario] = useState("grupo");
  const [mensaje, setMensaje] = useState("");
  const [noAsisteOctubre, setNoAsisteOctubre] = useState(false);
  const horarioId = useId();
  const listaId = useId();
  const gimnastasOrdenados = useMemo(
    () => [...gimnastasDisponibles].sort(compararGimnastasPorNombre),
    [gimnastasDisponibles],
  );
  const diasGrupo = [...new Set([...(grupo.dias || []), ...Object.keys(grupo.horarios || {})])];
  const horariosDefecto: Horarios = Object.fromEntries(
    Object.entries(grupo.horarios || {})
      .filter(([, horario]) => horario.hora_inicio && horario.hora_fin)
      .map(([dia, horario]) => [dia, { hora_inicio: horario.hora_inicio!.slice(0, 5), hora_fin: horario.hora_fin!.slice(0, 5) }]),
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setMensaje("");
    if (!seleccionados.length) {
      setError("Selecciona al menos un gimnasta.");
      return;
    }
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        await asignarGimnasta(grupoId, formData);
        setSeleccionados([]);
        setModoHorario("grupo");
        setNoAsisteOctubre(false);
        setMensaje("Gimnastas añadidos al grupo con el horario seleccionado.");
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "No se pudo completar la asignación");
      }
    });
  };

  if (gimnastasDisponibles.length === 0) {
    return <p className="text-sm text-slate-500">No hay gimnastas disponibles para añadir a este grupo.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-busy={isPending}>
      <fieldset disabled={isPending} className="min-w-0 space-y-4 disabled:opacity-70">
      <div>
        <p id={listaId} className="mb-2 text-sm font-medium text-slate-700">Selecciona gimnastas</p>
        <p className="mb-3 text-xs font-normal text-slate-500">Por orden de nombre. Puedes elegir varios.</p>
        <div role="group" aria-labelledby={listaId} className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1">
          {gimnastasOrdenados.map((g) => (
            <label key={g.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-slate-50">
              <input
                type="checkbox"
                name="gimnasta_ids"
                value={g.id}
                checked={seleccionados.includes(g.id)}
                onChange={event => setSeleccionados(actuales => event.target.checked ? [...actuales, g.id] : actuales.filter(id => id !== g.id))}
                className="h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-sm font-normal text-slate-700">
                {g.nombre} {g.apellidos}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-4">
        <label htmlFor={horarioId} className="block text-sm font-medium text-slate-700">Horario de los seleccionados</label>
        <select
          id={horarioId}
          name="modo_horario"
          value={modoHorario}
          onChange={event => setModoHorario(event.target.value)}
          className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
        >
          <option value="grupo">Usar horario del grupo</option>
          <option value="personalizado">Elegir días y horas</option>
        </select>
        {modoHorario === "personalizado" ? (
          <>
            <p className="text-xs font-normal leading-relaxed text-slate-500">Elige los días y el tramo de cada uno. Este horario se aplicará a todos los gimnastas seleccionados.</p>
            <SelectorHorarioDias
              diasDefecto={diasGrupo}
              horariosDefecto={horariosDefecto}
              diasDisponibles={diasGrupo.length ? diasGrupo : undefined}
              compacto
            />
          </>
        ) : (
          <p className="rounded-xl bg-emerald-50/70 px-3 py-2.5 text-xs font-normal leading-relaxed text-emerald-800">
            Se usarán los días y las horas definidos en este grupo. Para otro tramo, selecciona «Elegir días y horas».
          </p>
        )}
      </div>
        <SettingsSwitch
          label="No asistirá en octubre"
          description="Octubre de 2026 · Aparecerá con * en el control de septiembre."
          name="no_asiste_octubre_2026"
          checked={noAsisteOctubre}
          onChange={event => setNoAsisteOctubre(event.target.checked)}
        />
      </fieldset>

      <button
        type="submit"
        disabled={isPending}
        className="primary-action w-full disabled:opacity-50"
      >
        {isPending ? "Añadiendo…" : "Añadir al grupo"}
      </button>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
      {mensaje ? <p role="status" className="text-sm text-emerald-700">{mensaje}</p> : null}
    </form>
  );
}
