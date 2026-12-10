"use client";

import { useTransition } from "react";
import { eliminarAsignacion } from "../actions";

export function BotonEliminarAsignacion({ id, grupoId }: { id: string; grupoId: string }) {
  const [isPending, startTransition] = useTransition();

  const handleEliminar = () => {
    if (confirm("¿Seguro que quieres quitar a este gimnasta del grupo?")) {
      startTransition(() => {
        eliminarAsignacion(id, grupoId);
      });
    }
  };

  return (
    <button
      type="button"
      onClick={handleEliminar}
      disabled={isPending}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
      title="Quitar del grupo"
      aria-label="Quitar del grupo"
    >
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  );
}
