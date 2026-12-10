"use client";

import { useState } from "react";

import { eliminarCompeticionAction } from "@/app/(app)/competiciones/actions";
import { PortalCapa } from "@/components/ui/PortalCapa";

interface Props {
  competicionId: string;
  nombre: string;
  numConjuntos: number;
  numDocumentos: number;
  tieneCartel: boolean;
  esOficial?: boolean;
}

export function ConfirmarEliminarCompeticion({
  nombre,
  numConjuntos,
  numDocumentos,
  tieneCartel,
  esOficial,
  onCancelar,
  eliminando,
  onConfirmar,
}: Props & {
  onCancelar: () => void;
  eliminando: boolean;
  onConfirmar: () => void;
}) {
  return (
    <PortalCapa>
    <div
      className="modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirmar-eliminar-comp-titulo"
      onClick={onCancelar}
    >
      <div
        className="glass-panel w-full max-w-md rounded-2xl border border-slate-200 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="confirmar-eliminar-comp-titulo" className="text-lg font-semibold text-slate-950">
          ¿Eliminar esta competición?
        </h3>
        <p className="mt-2 text-sm font-medium text-slate-800">{nombre}</p>

        <ul className="mt-4 space-y-2 text-sm text-slate-600">
          <li>• Se borrará la ficha y toda la libreta del evento.</li>
          {esOficial && (
            <li>• Es una competición del calendario oficial de la temporada.</li>
          )}
          {numConjuntos > 0 && (
            <li>
              • Se quitarán {numConjuntos} conjunto{numConjuntos !== 1 ? "s" : ""} participante
              {numConjuntos !== 1 ? "s" : ""}.
            </li>
          )}
          {numDocumentos > 0 && (
            <li>
              • Se eliminarán {numDocumentos} documento{numDocumentos !== 1 ? "s" : ""} del
              repositorio.
            </li>
          )}
          {tieneCartel && <li>• Se borrará el cartel subido.</li>}
          <li>• Dejará de aparecer en el listado y en la planificación.</li>
          <li>• Esta acción no se puede deshacer.</li>
        </ul>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancelar}
            disabled={eliminando}
            className="secondary-action disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            disabled={eliminando}
            className="danger-action disabled:opacity-50"
          >
            {eliminando ? "Eliminando…" : "Eliminar competición"}
          </button>
        </div>
      </div>
    </div>
    </PortalCapa>
  );
}

export function BotonEliminarCompeticion({
  competicionId,
  nombre,
  numConjuntos,
  numDocumentos,
  tieneCartel,
  esOficial,
}: Props) {
  const [confirmar, setConfirmar] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  async function handleConfirmar() {
    setEliminando(true);
    const result = await eliminarCompeticionAction(competicionId);
    setEliminando(false);

    if (result.ok) {
      window.location.href = "/competiciones";
      return;
    } else {
      alert(result.error ?? "Error al eliminar.");
      setConfirmar(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmar(true)}
        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100"
      >
        Eliminar
      </button>

      {confirmar && (
        <ConfirmarEliminarCompeticion
          competicionId={competicionId}
          nombre={nombre}
          numConjuntos={numConjuntos}
          numDocumentos={numDocumentos}
          tieneCartel={tieneCartel}
          esOficial={esOficial}
          eliminando={eliminando}
          onCancelar={() => !eliminando && setConfirmar(false)}
          onConfirmar={handleConfirmar}
        />
      )}
    </>
  );
}
