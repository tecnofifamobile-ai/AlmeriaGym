"use client";

import { useState } from "react";
import { Puede, useAcceso } from '@/components/auth/PermisosProvider';
import { puede } from '@/lib/autorizacion/permisos';

import { guardarNotasLibretaAction } from "@/app/(app)/competiciones/[id]/actions";

interface Props {
  competicionId: string;
  notasIniciales: string | null;
}

export function SeccionLogisticaCompeticion({ competicionId, notasIniciales }: Props) {
  const editable=puede(useAcceso(),'competiciones.editar');
  const [notas, setNotas] = useState(notasIniciales ?? "");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGuardar() {
    setMensaje(null);
    setError(null);
    setGuardando(true);
    const result = await guardarNotasLibretaAction(competicionId, notas);
    setGuardando(false);
    if (result.ok) {
      setMensaje("Notas guardadas.");
    } else {
      setError(result.error);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="card-title">Logística</h2>
        <p className="mt-1 text-sm text-slate-500">
          Viajes, horarios de convocatoria, alojamiento, contactos del organizador y cualquier
          detalle operativo del evento.
        </p>
      </div>

      <div className="form-section">
        <label htmlFor="notas-logistica" className="mb-1.5 block text-sm font-medium text-slate-700">
          Notas de logística
        </label>
        <textarea
          id="notas-logistica"
          readOnly={!editable}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={12}
          placeholder="Ej. Salida en autobús el viernes 8:00 desde el pabellón. Check-in dorsales sábado 7:30…"
          className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10"
        />
        <p className="mt-1 text-xs text-slate-400">{notas.length} / 2000 caracteres</p>

        {mensaje && (
          <p className="mt-3 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{mensaje}</p>
        )}
        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <Puede permiso="competiciones.editar"><button
          type="button"
          onClick={handleGuardar}
          disabled={guardando}
          className="mt-4 primary-action disabled:opacity-50"
        >
          {guardando ? "Guardando…" : "Guardar notas"}
        </button></Puede>
      </div>
    </div>
  );
}
