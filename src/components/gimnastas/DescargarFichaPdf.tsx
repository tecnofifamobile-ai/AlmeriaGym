"use client";

import { useRef, useState } from "react";
import { ModalAnimado } from "@/components/ui/ModalAnimado";
import { SettingsSwitch } from "@/components/ui/SettingsSwitch";
import { nombreArchivoFicha } from "@/lib/pdf/ficha-alumno";

export function DescargarFichaPdf({
  id,
  nombre,
  apellidos,
}: {
  id: string;
  nombre: string;
  apellidos: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [internas, setInternas] = useState(false);
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState("");
  const enCurso = useRef(false);
  async function descargar() {
    if (enCurso.current) return;
    enCurso.current = true;
    setPendiente(true);
    setError("");
    try {
      const respuesta = await fetch(
        `/api/gimnastas/${id}/expediente/pdf?internas=${internas ? "1" : "0"}`,
        {
          cache: "no-store",
          signal: AbortSignal.timeout(45000),
        },
      );
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => null);
        throw new Error(datos?.error || "No se pudo descargar la ficha.");
      }
      const blob = await respuesta.blob();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = nombreArchivoFicha(nombre, apellidos);
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setAbierto(false);
    } catch (e) {
      setError(
        e instanceof Error && e.name === "TimeoutError"
          ? "La descarga ha tardado demasiado. Puedes intentarlo de nuevo."
          : e instanceof Error
            ? e.message
            : "No se pudo descargar la ficha.",
      );
    } finally {
      enCurso.current = false;
      setPendiente(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="secondary-action"
        aria-label="Descargar ficha PDF"
        onClick={() => {
          setError("");
          setInternas(false);
          setAbierto(true);
        }}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path
            d="M12 3v12m-4-4 4 4 4-4M5 16v5h14v-5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        PDF
      </button>
      <ModalAnimado
        abierto={abierto}
        onCerrar={() => {
          if (!pendiente) setAbierto(false);
        }}
        etiqueta="Descargar ficha del alumno"
        tamano="sm"
      >
        <div className="space-y-5 p-6 sm:p-7">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              Expediente del alumno
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-950">
              Descargar ficha PDF
            </h2>
            <p className="mt-2 break-words text-sm text-slate-600">
              {nombre} {apellidos}
            </p>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Foto, datos personales, contactos, grupos, horarios y conjuntos.
          </p>
          <SettingsSwitch
            label="Incluir notas internas"
            description="Añade las notas generales y las observaciones del equipo con fecha y autor. Esta copia es para uso interno del club."
            checked={internas}
            disabled={pendiente}
            onChange={(e) => setInternas(e.target.checked)}
          />
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="secondary-action"
              disabled={pendiente}
              onClick={() => setAbierto(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="primary-action"
              disabled={pendiente}
              aria-busy={pendiente}
              onClick={descargar}
            >
              {pendiente ? "Preparando PDF…" : "Descargar PDF"}
            </button>
          </div>
        </div>
      </ModalAnimado>
    </>
  );
}
