"use client";

import { useEffect, useState } from "react";

import { ModalAnimado } from "@/components/ui/ModalAnimado";
import { formatearFechaLarga } from "@/lib/calendario/formato";
import {
  eliminarNotaDia,
  guardarNotaDia,
  obtenerNotaDia,
  type NotaDia,
} from "@/lib/planificacion/notasCalendario";

const INPUT_CLS =
  "w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10";

interface Props {
  abierto: boolean;
  fecha: string | null;
  onCerrar: () => void;
  onGuardada: () => void;
}

export function ModalNotaDia({ abierto, fecha, onCerrar, onGuardada }: Props) {
  const [titulo, setTitulo] = useState("");
  const [contenido, setContenido] = useState("");

  useEffect(() => {
    if (!abierto || !fecha) return;
    const nota = obtenerNotaDia(fecha);
    setTitulo(nota?.titulo ?? "");
    setContenido(nota?.contenido ?? "");
  }, [abierto, fecha]);

  function cerrar() {
    setTitulo("");
    setContenido("");
    onCerrar();
  }

  function handleGuardar(e: React.FormEvent) {
    e.preventDefault();
    if (!fecha) return;
    const nota: NotaDia = { titulo: titulo.trim(), contenido: contenido.trim() };
    guardarNotaDia(fecha, nota);
    onGuardada();
    cerrar();
  }

  function handleEliminar() {
    if (!fecha) return;
    if (!confirm("¿Eliminar la nota de este día?")) return;
    eliminarNotaDia(fecha);
    onGuardada();
    cerrar();
  }

  const tieneNota = Boolean(titulo.trim() || contenido.trim());

  return (
    <ModalAnimado
      abierto={abierto && Boolean(fecha)}
      onCerrar={cerrar}
      etiqueta="Nota del día"
      tamano="md"
    >
      <form
        className="glass-panel rounded-2xl border border-slate-200 p-6"
        onSubmit={handleGuardar}
      >
        <h3 className="text-lg font-semibold text-slate-950">Nota del día</h3>
        {fecha && (
          <p className="mt-1 text-sm capitalize text-slate-500">{formatearFechaLarga(fecha)}</p>
        )}

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Título (opcional)
            </label>
            <input
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej. Ensayo general, reunión padres…"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Nota
            </label>
            <textarea
              value={contenido}
              onChange={(e) => setContenido(e.target.value)}
              rows={4}
              placeholder="Apunta lo que quieras recordar para este día."
              className={`${INPUT_CLS} resize-y`}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
          {tieneNota ? (
            <button
              type="button"
              onClick={handleEliminar}
              className="danger-action"
            >
              Eliminar
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={cerrar}
              className="secondary-action"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="primary-action"
            >
              Guardar
            </button>
          </div>
        </div>
      </form>
    </ModalAnimado>
  );
}
