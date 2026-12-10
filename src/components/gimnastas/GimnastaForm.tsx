"use client";

import { SettingsSwitch } from "@/components/ui/SettingsSwitch";
import { GlassButton } from "@/components/ui/glass-button";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";

import type { ActionState } from "@/app/(app)/gimnastas/actions";
import { SelectorFotoGimnasta } from "@/components/gimnastas/SelectorFotoGimnasta";
import type { GimnastaConFoto } from "@/types/gimnasta";

interface Props {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  gimnasta?: GimnastaConFoto;
  successHref?: Route;
  cancelHref?: Route;
}

const rolesOpciones = [
  { value: "", label: "Sin preferencia" },
  { value: "portor", label: "Portor" },
  { value: "medio", label: "Medio" },
  { value: "agil", label: "Ágil" },
];

export function GimnastaForm({ action, gimnasta, successHref = "/gimnastas", cancelHref }: Props) {
  const router = useRouter();
  const fotoInputRef = useRef<HTMLInputElement>(null);
  const [versionInicial] = useState(() => gimnasta?.updated_at);
  const [fotoArchivo, setFotoArchivo] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(gimnasta?.urlFotoFull ?? gimnasta?.urlFoto ?? null);
  const [nombrePreview, setNombrePreview] = useState(gimnasta?.nombre ?? "");
  const [apellidosPreview, setApellidosPreview] = useState(gimnasta?.apellidos ?? "");
  const [enPrueba, setEnPrueba] = useState(gimnasta?.en_prueba ?? false);
  const [sucio, setSucio] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    {},
  );

  useEffect(() => {
    if (state.success) {
      router.push(successHref);
      router.refresh();
    }
  }, [state.success, router, successHref]);

  useEffect(() => {
    if (!sucio || state.success) return;
    const salir = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const enlace = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (target && !target.getAttribute("href")?.startsWith("#") && !confirm("Hay cambios sin guardar. ¿Quieres salir de la edición?")) {
        e.preventDefault(); e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", salir);
    document.addEventListener("click", enlace, true);
    return () => { window.removeEventListener("beforeunload", salir); document.removeEventListener("click", enlace, true); };
  }, [sucio, state.success]);

  useEffect(() => {
    return () => {
      if (previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleFotoChange(archivo: File | null, preview: string | null) {
    setSucio(true);
    if (previewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setFotoArchivo(archivo);
    setPreviewUrl(preview);
  }

  useEffect(() => {
    const input = fotoInputRef.current;
    if (!input) return;
    const dt = new DataTransfer();
    if (fotoArchivo) dt.items.add(fotoArchivo);
    input.files = dt.files;
  }, [fotoArchivo]);

  const inputClass =
    "form-control min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-950 outline-none transition focus:border-slate-950 focus:ring-4 focus:ring-slate-200";
  const labelClass = "block text-sm font-medium text-slate-800 mb-1.5";
  const sectionTitleClass = "card-title mb-4 pb-2 border-b border-slate-100 flex items-center gap-2";

  return (
    <form action={formAction} onReset={e => e.preventDefault()} onChange={() => setSucio(true)} className="gimnasta-form min-w-0 space-y-5">
      {gimnasta && <input type="hidden" name="version" value={state.version ?? versionInicial} />}
      <input ref={fotoInputRef} type="file" name="foto" className="hidden" aria-hidden tabIndex={-1} />
      
      {state.error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600 border border-red-100">
          {state.error}
        </div>
      )}

      {/* BLOQUE FOTO */}
      <div className="form-section">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-800">Foto de perfil</p>
            <p className="mt-1 text-xs text-slate-500">
              Opcional. JPG, PNG o WebP, máximo 5 MB. Puedes añadirla ahora o más tarde.
            </p>
          </div>
          {(fotoArchivo || previewUrl) && (
            <button
              type="button"
              onClick={() => handleFotoChange(null, null)}
              className="danger-action shrink-0"
            >
              Quitar imagen
            </button>
          )}
        </div>
        <div className="mt-4">
          <SelectorFotoGimnasta
            valor={fotoArchivo}
            vistaPrevia={previewUrl}
            onChange={handleFotoChange}
            nombre={nombrePreview}
            apellidos={apellidosPreview}
            urlFotoFull={gimnasta?.urlFotoFull}
            permitirQuitar={false}
          />
        </div>
      </div>

      {/* BLOQUE PERSONAL */}
      <section className="form-section">
        <h3 className={sectionTitleClass}>
          <svg className="w-5 h-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          Información personal
        </h3>
        <div className="form-fields grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="nombre" className={labelClass}>
              Nombre <span className="text-red-500">*</span>
            </label>
            <input
              id="nombre"
              name="nombre"
              type="text"
              required
              defaultValue={gimnasta?.nombre}
              onChange={(e) => setNombrePreview(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="apellidos" className={labelClass}>
              Apellidos <span className="text-red-500">*</span>
            </label>
            <input
              id="apellidos"
              name="apellidos"
              type="text"
              required
              defaultValue={gimnasta?.apellidos}
              onChange={(e) => setApellidosPreview(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="fecha_nacimiento" className={labelClass}>
              Fecha de nacimiento <span className="text-red-500">*</span>
            </label>
            <input
              id="fecha_nacimiento"
              name="fecha_nacimiento"
              type="date"
              required
              defaultValue={gimnasta?.fecha_nacimiento}
              className={inputClass}
            />
          </div>

          <fieldset className="min-w-0">
            <legend className={labelClass}>
              Género <span className="text-red-500">*</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { value: "M", label: "Masculino" },
                  { value: "F", label: "Femenino" },
                ] as const
              ).map(({ value, label }) => (
                <label
                  key={value}
                  className="flex min-h-11 min-w-0 flex-1 basis-32 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm text-slate-800 has-[:checked]:border-emerald-300 has-[:checked]:bg-emerald-50/60"
                >
                  <input
                    type="radio"
                    name="genero"
                    value={value}
                    required
                    defaultChecked={gimnasta?.genero === value}
                    className="h-4 w-4 shrink-0 accent-emerald-700"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      {/* BLOQUE ACRO */}
      <section className="form-section">
        <h3 className={sectionTitleClass}>
          <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Deportivo
        </h3>
        <div className="form-fields grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rol_preferido" className={labelClass}>
              Rol preferido
            </label>
            <select
              id="rol_preferido"
              name="rol_preferido"
              defaultValue={gimnasta?.rol_preferido ?? ""}
              className={inputClass}
            >
              {rolesOpciones.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* BLOQUE ADMINISTRATIVO */}
      <section className="form-section">
        <h3 className={sectionTitleClass}>
          <svg className="w-5 h-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Administrativo
        </h3>
        <div className="form-fields grid gap-4 sm:grid-cols-2">
          {/* Preserve legacy document values when the remaining fields are saved. */}
          <input type="hidden" name="dni_nie_pasaporte" value={gimnasta?.dni_nie_pasaporte ?? ""} />
          <input type="hidden" name="fecha_caducidad_documento" value={gimnasta?.fecha_caducidad_documento ?? ""} />

          <div>
            <label htmlFor="telefono" className={labelClass}>
              Teléfono del tutor o gimnasta
            </label>
            <input
              id="telefono"
              name="telefono"
              type="tel"
              placeholder="+34 600 000 000"
              defaultValue={gimnasta?.telefono ?? ""}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="telefono_secundario" className={labelClass}>
              Teléfono secundario (opcional)
            </label>
            <input
              id="telefono_secundario"
              name="telefono_secundario"
              type="tel"
              inputMode="tel"
              maxLength={20}
              placeholder="+34 600 000 000"
              defaultValue={gimnasta?.telefono_secundario ?? ""}
              className={inputClass}
            />
          </div>

            <SettingsSwitch
              className="sm:col-span-2"
              label="Matrícula realizada"
              description="Inscripción completada en la página del club."
              id="matricula_realizada"
              name="matricula_realizada"
              defaultChecked={gimnasta?.matricula_realizada ?? false}
            />
        </div>
      </section>

      {/* BLOQUE ESTADO / CONFIGURACION */}
      <section className="form-section">
        <h3 className={sectionTitleClass}>
          <svg className="w-5 h-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Estado y prueba
        </h3>
        <div className="form-fields grid gap-4 sm:grid-cols-2">
          
            <input type="hidden" name="en_prueba" value={enPrueba ? "true" : "false"} />
            <SettingsSwitch className="sm:col-span-2" checked={enPrueba} onChange={(e) => setEnPrueba(e.target.checked)} label="Gimnasta en prueba" description="Registra sus asistencias durante la prueba. Su acceso se bloqueará al superar el límite de días." />

          {enPrueba && (
              <div className="animate-fade-in min-w-0">
              <label htmlFor="max_dias_prueba" className={labelClass}>
                Límite de días de prueba
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="max_dias_prueba"
                  name="max_dias_prueba"
                  type="number"
                  min="1"
                  max="30"
                  defaultValue={gimnasta?.max_dias_prueba ?? 2}
                  className={inputClass}
                />
                <span className="text-sm text-slate-500 font-medium">días</span>
              </div>
            </div>
          )}

            <SettingsSwitch className="sm:col-span-2" name="activo" value="true" label="Gimnasta activo" description="Si se desactiva, no aparecerá en listas ni podrá asignarse a grupos."
              defaultChecked={gimnasta?.activo ?? true}
            />
        </div>

        <div className="mt-4">
          <label htmlFor="notas" className={labelClass}>
            Notas internas
          </label>
          <textarea
            id="notas"
            name="notas"
            rows={3}
            defaultValue={gimnasta?.notas ?? ""}
            placeholder="Alergias, observaciones, comentarios..."
            className={`${inputClass} py-3 resize-y`}
          />
        </div>
      </section>

      <div className="form-actions">
        <GlassButton
          type="submit"
          disabled={pending}
          tone="primary"
        >
          {pending ? "Guardando..." : "Guardar gimnasta"}
        </GlassButton>
        <GlassButton
          type="button"
          onClick={() => {
            if (sucio && !confirm("Hay cambios sin guardar. ¿Quieres descartarlos?")) return;
            if (cancelHref) router.push(cancelHref); else router.back();
          }}
          disabled={pending}
        >
          Cancelar
        </GlassButton>
      </div>
    </form>
  );
}
