"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { guardarFestivoAction } from "@/app/(app)/configuracion/actions";
import { formatearFechaLarga } from "@/lib/calendario/formato";
import type { Festivo } from "@/lib/calendario/festivos";

const CAMPO = "form-control min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10 disabled:opacity-60";

export function PanelFestivos({ festivos }: { festivos: Festivo[] }) {
  const id = useId();
  const router = useRouter();
  const [pendiente, startTransition] = useTransition();
  const [lista, setLista] = useOptimistic(festivos);
  const [fecha, setFecha] = useState("");
  const [nombre, setNombre] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  function guardar(festivo: Festivo, activo: boolean) {
    setMensaje("");
    setError("");
    startTransition(async () => {
      const resultado = await guardarFestivoAction({ ...festivo, activo });
      if (!resultado.ok) { setError(resultado.error); return; }
      setLista(activo
        ? [...lista.filter((dia) => dia.fecha !== festivo.fecha), festivo].sort((a, b) => a.fecha.localeCompare(b.fecha))
        : lista.filter((dia) => dia.fecha !== festivo.fecha));
      setMensaje(activo ? "Festivo guardado para todos los grupos." : "El día vuelve a incluirse en el Excel de asistencias.");
      if (activo) { setFecha(""); setNombre(""); }
      router.refresh();
    });
  }

  return (
    <section className="surface-card p-4 sm:p-6" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className="card-title">Festivos del club</h2>
      <p className="card-description">Se aplican a todos los grupos y no aparecen en el Excel de asistencias.</p>
      <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        guardar({ fecha, nombre: nombre.trim() || "Festivo" }, true);
      }}>
        <div className="min-w-0 flex-1 basis-44">
          <label htmlFor={`${id}-fecha`} className="mb-1.5 block text-sm font-medium">Fecha</label>
          <input id={`${id}-fecha`} type="date" className={CAMPO} required value={fecha} onChange={(event) => setFecha(event.target.value)} disabled={pendiente} />
        </div>
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor={`${id}-nombre`} className="mb-1.5 block text-sm font-medium">Nombre <span className="font-normal text-slate-500">(opcional)</span></label>
          <input id={`${id}-nombre`} className={CAMPO} placeholder="Ej. Fiesta local" maxLength={80} value={nombre} onChange={(event) => setNombre(event.target.value)} disabled={pendiente} />
        </div>
        <button type="submit" className="primary-action min-h-11" disabled={pendiente}>{pendiente ? "Guardando…" : "Marcar festivo"}</button>
      </form>
      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
      <p role="status" className="mt-3 text-sm text-emerald-700">{mensaje}</p>
      {lista.length ? (
        <ul className="mt-3 divide-y divide-slate-100">
          {lista.map((festivo) => <li key={festivo.fecha} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0"><p className="break-words text-sm font-semibold">{festivo.nombre}</p><p className="text-sm capitalize text-slate-600">{formatearFechaLarga(festivo.fecha)}</p></div>
            <button type="button" disabled={pendiente} className="secondary-action min-h-11 text-sm" aria-label={`Desmarcar festivo del ${formatearFechaLarga(festivo.fecha)}`} onClick={() => guardar(festivo, false)}>Desmarcar</button>
          </li>)}
        </ul>
      ) : <p className="mt-3 text-sm text-slate-500">Todavía no hay festivos marcados.</p>}
    </section>
  );
}
