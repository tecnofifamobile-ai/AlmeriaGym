"use client";

import { useRef, useState } from "react";

import { construirBaseNombreTarifa } from "@/lib/nombreTarifa";
import { getPruebasTarifa, PRUEBA_LABEL } from "@/lib/tarifasPruebas";
import type { PruebaTarifa } from "@/repositories/TarifaRepository";
import { subirTarifaAction } from "@/app/(app)/conjuntos/[id]/tarifa/actions";
import { IconoExcel, IconoPdf } from "@/components/conjuntos/IconosTarifa";

const INPUT_CLS =
  "w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-300 transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10";

const ICONO_DROPZONE = 32;

interface Props {
  conjuntoId: string;
  via: "base" | "absoluto";
  categoriaId: string;
  categoriaNombre: string;
  modalidadCodigo: string;
}

interface DropZoneProps {
  tipo: "excel" | "pdf";
  file: File | null;
  inputRef: (el: HTMLInputElement | null) => void;
  onChange: (f: File | null) => void;
}

function DropZone({ tipo, file, inputRef, onChange }: DropZoneProps) {
  const accept = tipo === "excel" ? ".xlsx,.xls,.xlsm" : ".pdf";
  const label = tipo === "excel" ? "Excel" : "PDF";

  return (
    <label className="relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-white px-3 py-5 transition hover:border-slate-400 hover:bg-slate-50 focus-within:ring-2 focus-within:ring-emerald-600">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        aria-label={`Archivo ${label}`}
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
      {file ? (
        <>
          <span className="max-w-full truncate text-xs font-semibold text-slate-800">
            {file.name}
          </span>
          <span className="mt-0.5 text-xs text-slate-400">Clic para cambiar</span>
        </>
      ) : (
        <div className="flex flex-col items-center">
          {tipo === "excel" ? (
            <IconoExcel size={ICONO_DROPZONE} />
          ) : (
            <IconoPdf size={ICONO_DROPZONE} />
          )}
          <span className="mt-1.5 text-xs font-medium text-slate-500">{label}</span>
        </div>
      )}
    </label>
  );
}

interface PruebaCardProps {
  prueba: PruebaTarifa;
  campeonato: string;
  entrenador: string;
  categoriaNombre: string;
  modalidadCodigo: string;
  files: { excel: File | null; pdf: File | null };
  onExcel: (f: File | null) => void;
  onPdf: (f: File | null) => void;
  refExcel: (el: HTMLInputElement | null) => void;
  refPdf: (el: HTMLInputElement | null) => void;
}

function PruebaCard({
  prueba,
  campeonato,
  entrenador,
  categoriaNombre,
  modalidadCodigo,
  files,
  onExcel,
  onPdf,
  refExcel,
  refPdf,
}: PruebaCardProps) {
  const preview =
    campeonato.trim() && entrenador.trim()
      ? construirBaseNombreTarifa({
          categoriaNombre,
          modalidadCodigo,
          campeonato: campeonato.trim(),
          prueba,
          entrenador: entrenador.trim(),
        })
      : null;

  return (
    <div className="surface-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-slate-950">{PRUEBA_LABEL[prueba]}</p>

      <DropZone tipo="excel" file={files.excel} inputRef={refExcel} onChange={onExcel} />
      <DropZone tipo="pdf" file={files.pdf} inputRef={refPdf} onChange={onPdf} />

      {preview && (
        <p className="break-all rounded-lg bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-500">
          {preview}
        </p>
      )}
    </div>
  );
}

export function SubidaTarifa({
  conjuntoId,
  via,
  categoriaId,
  categoriaNombre,
  modalidadCodigo,
}: Props) {
  const pruebas = getPruebasTarifa(via, categoriaId);

  const [campeonato, setCampeonato] = useState("");
  const [entrenador, setEntrenador] = useState("");
  const [files, setFiles] = useState<Record<PruebaTarifa, { excel: File | null; pdf: File | null }>>(
    { equilibrio: { excel: null, pdf: null }, dinamico: { excel: null, pdf: null }, combinado: { excel: null, pdf: null } },
  );
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  const inputRefs = useRef<Record<PruebaTarifa, { excel: HTMLInputElement | null; pdf: HTMLInputElement | null }>>({
    equilibrio: { excel: null, pdf: null },
    dinamico: { excel: null, pdf: null },
    combinado: { excel: null, pdf: null },
  });

  const pruebasCompletas = pruebas.filter(
    (p) => files[p].excel !== null && files[p].pdf !== null,
  );

  const puedeSubir =
    campeonato.trim().length > 0 &&
    entrenador.trim().length > 0 &&
    pruebasCompletas.length > 0 &&
    !subiendo;

  function setFile(prueba: PruebaTarifa, tipo: "excel" | "pdf", file: File | null) {
    setFiles((prev) => ({ ...prev, [prueba]: { ...prev[prueba], [tipo]: file } }));
    setMensaje(null);
  }

  async function handleSubirTodo() {
    if (!puedeSubir) return;

    setMensaje(null);
    setSubiendo(true);

    for (const prueba of pruebasCompletas) {
      const f = files[prueba];
      const formData = new FormData();
      formData.set("campeonato", campeonato.trim());
      formData.set("entrenador", entrenador.trim());
      formData.set("prueba", prueba);
      formData.set("excel", f.excel!);
      formData.set("pdf", f.pdf!);

      const result = await subirTarifaAction(conjuntoId, formData);

      if (!result.ok) {
        setMensaje({
          tipo: "error",
          texto: `${PRUEBA_LABEL[prueba]}: ${result.error}`,
        });
        setSubiendo(false);
        return;
      }
    }

    window.location.href = `/conjuntos/${conjuntoId}`;
  }

  return (
    <div className="surface-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-950">Subir tarifas</h2>
      <p className="mt-1 text-sm text-slate-500">
        Introduce la competición y el entrenador, luego sube el Excel y el PDF de cada ejercicio.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tarifa-competicion" className="mb-1.5 block text-sm font-medium text-slate-700">
            Competición
          </label>
          <input
            id="tarifa-competicion"
            type="text"
            value={campeonato}
            onChange={(e) => setCampeonato(e.target.value)}
            placeholder="Ej. Campeonato de España"
            className={INPUT_CLS}
          />
        </div>
        <div>
          <label htmlFor="tarifa-entrenador" className="mb-1.5 block text-sm font-medium text-slate-700">
            Entrenador Adjunto
          </label>
          <input
            id="tarifa-entrenador"
            type="text"
            value={entrenador}
            onChange={(e) => setEntrenador(e.target.value)}
            placeholder="Ej. Entrenador de ejemplo"
            className={INPUT_CLS}
          />
        </div>
      </div>

      <div
        className={`mt-6 grid gap-4 ${
          pruebas.length === 1
            ? "max-w-xs"
            : pruebas.length === 2
              ? "sm:grid-cols-2"
              : "sm:grid-cols-3"
        }`}
      >
        {pruebas.map((prueba) => (
          <PruebaCard
            key={prueba}
            prueba={prueba}
            campeonato={campeonato}
            entrenador={entrenador}
            categoriaNombre={categoriaNombre}
            modalidadCodigo={modalidadCodigo}
            files={files[prueba]}
            onExcel={(f) => setFile(prueba, "excel", f)}
            onPdf={(f) => setFile(prueba, "pdf", f)}
            refExcel={(el) => { inputRefs.current[prueba].excel = el; }}
            refPdf={(el) => { inputRefs.current[prueba].pdf = el; }}
          />
        ))}
      </div>

      {mensaje && (
        <p
          className={`mt-4 rounded-xl px-3 py-2 text-sm ${
            mensaje.tipo === "ok"
              ? "bg-green-50 text-green-800"
              : "bg-red-50 text-red-700"
          }`}
        >
          {mensaje.texto}
        </p>
      )}

      <button
        type="button"
        onClick={handleSubirTodo}
        disabled={!puedeSubir}
        className="mt-6 w-full rounded-xl bg-slate-950 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {subiendo ? "Subiendo…" : "Subir tarifas"}
      </button>
    </div>
  );
}
