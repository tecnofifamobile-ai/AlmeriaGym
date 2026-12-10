"use client";
import {useAcceso} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { IconButton } from "@/components/ui/IconButton";
import { ModalAnimado } from "@/components/ui/ModalAnimado";
import { PERIODO_COBRO_COMBINADO } from "@/lib/excel/precios-cobro";
import { mesesDelGrupo, esGrupoPretemporada, fechaMadridExportacion } from "@/lib/grupos/periodosExportacion";

const ExportarModificaciones = dynamic(() => import("@/components/modificaciones/ExportarModificaciones"), {
  loading: () => <p role="status" className="py-3 text-sm text-slate-500">Cargando ajustes…</p>,
});

interface Props {
  grupoId: string;
  grupo: GrupoExportacion;
  gimnastasCobro: GimnastaCobro[];
  modificacionesIniciales?: { mes?: string; fecha?: string };
}

interface GimnastaCobro {
  id: string;
  nombre: string;
}

interface GrupoExportacion {
  nombre?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
}

export function BotonExportarExcel({ grupoId, grupo, gimnastasCobro, modificacionesIniciales }: Props) {
  const acceso=useAcceso();
  const [abierto, setAbierto] = useState(!!modificacionesIniciales);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const puedeModificaciones=puede(acceso,'cobros.exportar') || puede(acceso,'cobros.preparar') || puede(acceso,'cobros.confirmar');
  const [tipoExportacion, setTipoExportacion] = useState(modificacionesIniciales && puedeModificaciones ? "modificaciones" : puede(acceso,'asistencia.exportar') ? "asistencia" : puede(acceso,'cobros.exportar') ? "cobro" : "modificaciones");
  const [excepcionesCobro, setExcepcionesCobro] = useState<Set<string>>(() => new Set());
  const [busquedaExcepciones, setBusquedaExcepciones] = useState("");
  const hoy = fechaMadridExportacion();
  const opciones = useMemo(() => mesesDelGrupo(grupo, hoy), [grupo, hoy]);
  const ultimoPeriodo = opciones.at(-1);
  const gimnastasFiltrados = useMemo(() => {
    const termino = busquedaExcepciones.trim().toLocaleLowerCase("es");
    if (!termino) return gimnastasCobro;
    return gimnastasCobro.filter(gimnasta => gimnasta.nombre.toLocaleLowerCase("es").includes(termino));
  }, [busquedaExcepciones, gimnastasCobro]);

  const alternarExcepcion = (id: string) => {
    setExcepcionesCobro(actuales => {
      const siguientes = new Set(actuales);
      if (siguientes.has(id)) siguientes.delete(id);
      else siguientes.add(id);
      return siguientes;
    });
  };

  const handleExport = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (tipoExportacion === "modificaciones") {
      return;
    }
    setCargando(true);
    setError("");
    const formData = new FormData(e.currentTarget);
    const [year, mes] = String(formData.get("periodo") || "").split("-");
    const tipo = formData.get("tipo") || "asistencia";
    try {
      const parametros = new URLSearchParams({ mes, year, tipo: String(tipo) });
      if (tipo === "cobro") {
        for (const id of excepcionesCobro) parametros.append("excluir", id);
      }
      const observaciones = tipo === "cobro" ? String(formData.get("observaciones") || "").trim() : "";
      const respuesta = await fetch(`/api/grupos/${grupoId}/exportar-excel?${parametros.toString()}`, observaciones ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observaciones }),
      } : undefined);
      if (!respuesta.ok) {
        const detalle = await respuesta.json().catch(() => null) as { error?: string } | null;
        throw new Error(detalle?.error || "No se pudo generar el archivo");
      }
      const tipoContenido = respuesta.headers.get("Content-Type") || "";
      if (!tipoContenido.includes("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")) {
        throw new Error("El servidor no devolvió un archivo Excel válido");
      }
      const blob = await respuesta.blob();
      if (blob.size < 1000) {
        throw new Error("El archivo Excel generado está incompleto");
      }
      const disposicion = respuesta.headers.get("Content-Disposition") || "";
      const nombreUtf8 = disposicion.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const nombre = nombreUtf8 ? decodeURIComponent(nombreUtf8) : disposicion.match(/filename="([^"]+)"/)?.[1] || `Exportacion_${year}_${mes}.xlsx`;
      const enlace = document.createElement("a");
      const url = URL.createObjectURL(blob);
      enlace.href = url;
      enlace.download = nombre;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setExcepcionesCobro(new Set());
      setBusquedaExcepciones("");
      setAbierto(false);
    } catch (errorDescarga) {
      setError(errorDescarga instanceof Error ? errorDescarga.message : "No se pudo descargar el Excel");
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      <IconButton
        icon="download"
        label={opciones.length ? "Exportar Excel" : "Todavía no hay periodos disponibles"}
        onClick={() => { setError(""); setAbierto(true); }}
        disabled={opciones.length === 0}
      />

      <ModalAnimado abierto={abierto} onCerrar={() => !cargando && setAbierto(false)} etiqueta="Exportar Excel">
        <div className="bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.03em] text-emerald-700">Listados</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">Exportar Excel</h2>
            </div>
            <button
              type="button"
              onClick={() => !cargando && setAbierto(false)}
              disabled={cargando}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-40"
              aria-label="Cerrar exportación"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <form onSubmit={handleExport} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Tipo de exportación</label>
              <select
                name="tipo"
                value={tipoExportacion}
                onChange={(e) => setTipoExportacion(e.target.value)}
                disabled={cargando}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 disabled:opacity-50"
              >
                {puede(acceso,'asistencia.exportar') && <option value="asistencia">Control de Asistencias</option>}
                {puede(acceso,'cobros.exportar') && <option value="cobro">Control de Cobros</option>}
                {puedeModificaciones && !esGrupoPretemporada(grupo) && <option value="modificaciones">Control de modificaciones</option>}
              </select>
            </div>

            {tipoExportacion === "modificaciones" && <ExportarModificaciones grupo={grupoId} inicial={modificacionesIniciales} onBusyChange={setCargando} />}

            {tipoExportacion !== "modificaciones" && <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Periodo</label>
              <select
                name="periodo"
                defaultValue={ultimoPeriodo ? `${ultimoPeriodo.year}-${String(ultimoPeriodo.mes).padStart(2, "0")}` : undefined}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              >
                {opciones.map(opcion => (
                  <option key={`${opcion.year}-${opcion.mes}`} value={`${opcion.year}-${String(opcion.mes).padStart(2, "0")}`}>
                    {tipoExportacion === "cobro" && opcion.year === 2026 && opcion.mes === 9 && !esGrupoPretemporada(grupo)
                      ? PERIODO_COBRO_COMBINADO
                      : opcion.etiqueta}
                  </option>
                ))}
              </select>
            </div>}

            {tipoExportacion === "cobro" ? (
              <div>
                <label htmlFor="observaciones-exportacion" className="mb-1 block text-sm font-medium text-slate-700">Observaciones generales</label>
                <textarea
                  id="observaciones-exportacion"
                  name="observaciones"
                  rows={3}
                  maxLength={8000}
                  disabled={cargando}
                  placeholder="Escribe una observación por línea..."
                  aria-describedby="ayuda-observaciones-exportacion"
                  className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
                <p id="ayuda-observaciones-exportacion" className="mt-1 text-xs text-slate-500">Aparecerán primero en las observaciones del Excel. Solo se aplican a esta descarga.</p>
              </div>
            ) : null}

            {tipoExportacion === "cobro" ? (
              <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <legend className="text-sm font-semibold text-slate-800">Excepciones</legend>
                <div className="mt-1 flex items-start justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Selecciona los gimnastas que no deben aparecer en este cobro.
                  </p>
                  {excepcionesCobro.size > 0 ? (
                    <button
                      type="button"
                      onClick={() => setExcepcionesCobro(new Set())}
                      className="shrink-0 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      Limpiar ({excepcionesCobro.size})
                    </button>
                  ) : null}
                </div>
                <input
                  type="search"
                  value={busquedaExcepciones}
                  onChange={evento => setBusquedaExcepciones(evento.target.value)}
                  placeholder="Buscar gimnasta..."
                  className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
                <div className="mt-3 max-h-44 space-y-1 overflow-y-auto pr-1">
                  {gimnastasFiltrados.length ? gimnastasFiltrados.map(gimnasta => (
                    <label
                      key={gimnasta.id}
                      className="flex cursor-pointer items-center gap-3 rounded-lg bg-white px-3 py-2 text-sm text-slate-700 hover:bg-emerald-50"
                    >
                      <input
                        type="checkbox"
                        checked={excepcionesCobro.has(gimnasta.id)}
                        onChange={() => alternarExcepcion(gimnasta.id)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>{gimnasta.nombre}</span>
                    </label>
                  )) : (
                    <p className="px-2 py-3 text-center text-xs text-slate-500">No hay coincidencias.</p>
                  )}
                </div>
              </fieldset>
            ) : null}

            {tipoExportacion !== "modificaciones" && <p className="rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-800">
              {tipoExportacion === "asistencia"
                ? "El libro creará una pestaña por cada grupo operativo que tenga datos en el periodo seleccionado."
                : "Se generará una única pestaña con todos los gimnastas del grupo mezclados y ordenados de la A a la Z."}
            </p>}
            {error && tipoExportacion !== "modificaciones" && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                {error}
              </p>
            )}

            {tipoExportacion !== "modificaciones" && <div className="mt-6 flex gap-3 border-t border-slate-100 pt-6">
              <button
                type="submit"
                disabled={cargando}
                className="primary-action min-h-12 flex-1 disabled:opacity-50"
              >
                {cargando ? "Generando..." : "Descargar Excel"}
              </button>
            </div>}
          </form>
        </div>
      </ModalAnimado>
    </>
  );
}
