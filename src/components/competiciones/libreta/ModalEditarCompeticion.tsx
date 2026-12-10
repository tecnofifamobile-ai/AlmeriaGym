"use client";

import { SettingsSwitch } from "@/components/ui/SettingsSwitch";

import { useEffect, useState } from "react";

import { actualizarCompeticionAction } from "@/app/(app)/competiciones/[id]/actions";
import { SelectorCartelCompeticion } from "@/components/competiciones/SelectorCartelCompeticion";
import { ModalAnimado } from "@/components/ui/ModalAnimado";
import { IMPORTANCIA_COMPETICION_LABEL, type CompeticionConCartel } from "@/types/competicion";
import type { CompeticionFormValues } from "@/validators/competicion.schema";

const INPUT_CLS =
  "w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10";

interface Props {
  competicion: CompeticionConCartel;
  abierto: boolean;
  onCerrar: () => void;
}

export function ModalEditarCompeticion({ competicion, abierto, onCerrar }: Props) {
  const [valores, setValores] = useState<CompeticionFormValues>({
    nombre: competicion.nombre,
    fecha_inicio: competicion.fecha_inicio,
    fecha_fin: competicion.fecha_fin,
    nivel: competicion.nivel,
    es_pico_forma: competicion.es_pico_forma,
    notas: competicion.notas,
    organizador: competicion.organizador ?? "",
    importancia: competicion.importancia,
  });
  const [multidia, setMultidia] = useState(Boolean(competicion.fecha_fin));
  const [cartelArchivo, setCartelArchivo] = useState<File | null>(null);
  const [cartelPreview, setCartelPreview] = useState<string | null>(competicion.urlCartel);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (abierto) {
      setValores({
        nombre: competicion.nombre,
        fecha_inicio: competicion.fecha_inicio,
        fecha_fin: competicion.fecha_fin,
        nivel: competicion.nivel,
        es_pico_forma: competicion.es_pico_forma,
        notas: competicion.notas,
        organizador: competicion.organizador ?? "",
        importancia: competicion.importancia,
      });
      setMultidia(Boolean(competicion.fecha_fin));
      if (cartelPreview?.startsWith("blob:")) URL.revokeObjectURL(cartelPreview);
      setCartelArchivo(null);
      setCartelPreview(competicion.urlCartel);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir
  }, [abierto, competicion]);

  function handleCartelChange(archivo: File | null, preview: string | null) {
    if (cartelPreview?.startsWith("blob:")) URL.revokeObjectURL(cartelPreview);
    setCartelArchivo(archivo);
    setCartelPreview(preview);
  }

  function cerrar() {
    if (guardando) return;
    if (cartelPreview?.startsWith("blob:")) URL.revokeObjectURL(cartelPreview);
    setCartelArchivo(null);
    setError(null);
    onCerrar();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGuardando(true);

    const formData = new FormData();
    formData.set("nombre", valores.nombre);
    formData.set("organizador", valores.organizador);
    formData.set("fecha_inicio", valores.fecha_inicio);
    formData.set("nivel", valores.nivel);
    formData.set("importancia", valores.importancia);
    formData.set("multidia", multidia ? "true" : "false");
    formData.set("es_pico_forma", valores.es_pico_forma ? "true" : "false");
    if (multidia && valores.fecha_fin) formData.set("fecha_fin", valores.fecha_fin);
    if (cartelArchivo) formData.set("cartel", cartelArchivo);

    const result = await actualizarCompeticionAction(competicion.id, formData);
    setGuardando(false);

    if (result.ok) {
      if (result.aviso) alert(result.aviso);
      cerrar();
      window.location.reload();
    } else {
      setError(result.error);
    }
  }

  return (
    <ModalAnimado abierto={abierto} onCerrar={cerrar} etiqueta="Editar competición" tamano="md">
      <form
        className="p-5 sm:p-6"
        onSubmit={handleSubmit}
      >
        <h3 className="text-lg font-semibold text-slate-950">Editar ficha del evento</h3>
        <p className="mt-1 text-sm text-slate-500">
          Actualiza los datos de la competición. Los cambios se reflejarán en la planificación.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="edit-event-nombre" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nombre del evento
            </label>
            <input
              type="text"
              required
              id="edit-event-nombre" value={valores.nombre}
              onChange={(e) => setValores((v) => ({ ...v, nombre: e.target.value }))}
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label htmlFor="edit-event-organizador" className="mb-1.5 block text-sm font-medium text-slate-700">
              Organizador
            </label>
            <input
              type="text"
              required
              id="edit-event-organizador" value={valores.organizador}
              onChange={(e) => setValores((v) => ({ ...v, organizador: e.target.value }))}
              className={INPUT_CLS}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-event-fecha_inicio" className="mb-1.5 block text-sm font-medium text-slate-700">
                Fecha inicio
              </label>
              <input
                type="date"
                required
                id="edit-event-fecha_inicio" value={valores.fecha_inicio}
                onChange={(e) => setValores((v) => ({ ...v, fecha_inicio: e.target.value }))}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor="edit-event-nivel" className="mb-1.5 block text-sm font-medium text-slate-700">
                Nivel
              </label>
              <select
                id="edit-event-nivel" value={valores.nivel}
                onChange={(e) =>
                  setValores((v) => ({
                    ...v,
                    nivel: e.target.value as CompeticionFormValues["nivel"],
                  }))
                }
                className={INPUT_CLS}
              >
                <option value="base">Base</option>
                <option value="absoluto">Absoluto</option>
                <option value="mixto">Base y Absoluto</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-event-importancia" className="mb-1.5 block text-sm font-medium text-slate-700">
              Importancia
            </label>
            <select
              id="edit-event-importancia" value={valores.importancia}
              onChange={(e) =>
                setValores((v) => ({
                  ...v,
                  importancia: e.target.value as CompeticionFormValues["importancia"],
                }))
              }
              className={INPUT_CLS}
            >
              {(Object.entries(IMPORTANCIA_COMPETICION_LABEL) as [CompeticionFormValues["importancia"], string][]).map(
                ([valor, etiqueta]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                ),
              )}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Cartel del evento
            </label>
            <SelectorCartelCompeticion
              valor={cartelArchivo}
              vistaPrevia={cartelPreview}
              onChange={handleCartelChange}
              permitirQuitar={false}
              etiquetaSubida="Cambiar imagen del cartel"
            />
          </div>

          <SettingsSwitch
              checked={multidia}
              onChange={(e) => setMultidia(e.target.checked)}
             label="Evento de varios días" />

          {multidia && (
            <div>
              <label htmlFor="edit-event-fecha_fin" className="mb-1.5 block text-sm font-medium text-slate-700">
                Fecha fin
              </label>
              <input
                type="date"
                id="edit-event-fecha_fin" value={valores.fecha_fin ?? ""}
                min={valores.fecha_inicio || undefined}
                onChange={(e) =>
                  setValores((v) => ({ ...v, fecha_fin: e.target.value || null }))
                }
                className={INPUT_CLS}
              />
            </div>
          )}

          <SettingsSwitch
              checked={valores.es_pico_forma}
              onChange={(e) =>
                setValores((v) => ({ ...v, es_pico_forma: e.target.checked }))
              }
             label="Pico de forma" description="Prioridad máxima en la planificación." />
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <div className="form-actions mt-6 justify-end">
          <button
            type="button"
            onClick={cerrar}
            disabled={guardando}
            className="secondary-action disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="primary-action disabled:opacity-50"
          >
            {guardando ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </form>
    </ModalAnimado>
  );
}
