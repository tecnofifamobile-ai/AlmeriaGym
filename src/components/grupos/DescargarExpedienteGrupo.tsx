"use client";

import { useRef, useState } from "react";
import { AppIcon } from "@/components/ui/AppIcon";
import { ModalAnimado } from "@/components/ui/ModalAnimado";
import { SettingsSwitch } from "@/components/ui/SettingsSwitch";
import { nombreArchivoGrupoPdf } from "@/lib/grupos/expedienteGrupo";

export function DescargarExpedienteGrupo({
  id,
  nombre,
}: {
  id: string;
  nombre: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [contactos, setContactos] = useState(false);
  const [conservadas, setConservadas] = useState(false);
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
        `/api/grupos/${id}/expediente/pdf?contactos=${contactos ? "1" : "0"}&conservadas=${conservadas ? "1" : "0"}`,
        {
          cache: "no-store",
          signal: AbortSignal.timeout(45000),
        },
      );
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => null);
        throw new Error(datos?.error || "No se pudo descargar el expediente.");
      }
      const blob = await respuesta.blob();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = nombreArchivoGrupoPdf(nombre);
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
            : "No se pudo descargar el expediente.",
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
        aria-label="Descargar expediente PDF del grupo"
        onClick={() => {
          setContactos(false);
          setConservadas(false);
          setError("");
          setAbierto(true);
        }}
      >
        <AppIcon name="file" className="h-4 w-4" /> PDF de grupo
      </button>
      <ModalAnimado
        abierto={abierto}
        onCerrar={() => {
          if (!pendiente) setAbierto(false);
        }}
        etiqueta="Descargar expediente del grupo"
        tamano="sm"
      >
        <div className="space-y-5 p-6 sm:p-7">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              Expediente de grupo
            </p>
            <h2 className="mt-1 break-words text-xl font-bold text-slate-950">
              {nombre}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Expediente deportivo con la organización del grupo, agenda semanal y
            directorio de integrantes con foto y horarios. Los recuentos
            incluyen a quienes están en prueba.
          </p>
          <div className="space-y-3">
            <SettingsSwitch
              label="Incluir contactos"
              description="Añade los dos teléfonos registrados en la ficha de cada gimnasta."
              checked={contactos}
              disabled={pendiente}
              onChange={(e) => setContactos(e.target.checked)}
            />
            <SettingsSwitch
              label="Incluir integrantes fuera de actividad"
              description="Anexo de inactivos y grupos fuera de actividad. No se suman a los recuentos activos."
              checked={conservadas}
              disabled={pendiente}
              onChange={(e) => setConservadas(e.target.checked)}
            />
          </div>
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
