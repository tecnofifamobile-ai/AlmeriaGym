"use client";
import {Puede} from '@/components/auth/PermisosProvider';

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { guardarObservacionAction } from "@/app/(app)/gimnastas/[id]/expediente-actions";
import { GlassButton } from "@/components/ui/glass-button";
import { ModalAnimado } from "@/components/ui/ModalAnimado";
import type {
  ObservacionActionState,
  ObservacionExpediente,
} from "@/types/expediente";

type Editor = {
  modo: "crear" | "corregir" | "anular";
  nota?: ObservacionExpediente;
};
type GuardarObservacion = typeof guardarObservacionAction;
const fecha = (valor: string) =>
  new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Madrid",
  }).format(new Date(valor));

function EditorObservacion({
  alumnoId,
  firma,
  editor,
  guardar,
  cerrar,
  guardado,
}: {
  alumnoId: string;
  firma: string;
  editor: Editor;
  guardar: GuardarObservacion;
  cerrar: () => void;
  guardado: (resultado: ObservacionActionState) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [nombre, setNombre] = useState(firma);
  const [texto, setTexto] = useState(
    editor.modo === "anular" ? "" : (editor.nota?.contenido ?? ""),
  );
  const anular = editor.modo === "anular";
  const titulo = anular
    ? "Anular anotación"
    : editor.modo === "corregir"
      ? "Corregir anotación"
      : "Nueva anotación";
  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const datos = new FormData(event.currentTarget);
    setError("");
    startTransition(async () => {
      try {
        const resultado = await guardar(alumnoId, {}, datos);
        if (resultado.success) guardado(resultado);
        else
          setError(
            resultado.error ?? "No se pudo guardar. Tu texto se conserva.",
          );
      } catch {
        setError(
          "No se pudo confirmar el guardado. Tu texto se conserva; comprueba la conexión antes de reintentarlo.",
        );
      }
    });
  }
  return (
    <ModalAnimado
      abierto
      onCerrar={() => {
        if (!pending) cerrar();
      }}
      etiqueta={titulo}
    >
      <form
        onSubmit={enviar}
        aria-busy={pending}
        className="space-y-5 p-5 sm:p-7"
      >
        <div>
          <h2 className="text-xl font-bold text-slate-950">{titulo}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {anular
              ? "La anotación y su historial se conservarán."
              : "Seguimiento interno del alumno."}
          </p>
        </div>
        <input type="hidden" name="operacion" value={editor.modo} />
        {editor.nota && (
          <>
            <input type="hidden" name="observacion" value={editor.nota.id} />
            <input type="hidden" name="version" value={editor.nota.version} />
          </>
        )}
        {anular && (
          <input
            type="hidden"
            name="contenido"
            value={editor.nota?.contenido ?? ""}
          />
        )}
        <label className="block text-sm font-medium">
          Tu nombre de firma
          <input
            name="firma"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            minLength={2}
            maxLength={80}
            required
            autoComplete="name"
            disabled={pending}
            className="form-control mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-emerald-600"
            placeholder="Nombre y apellidos"
          />
        </label>
        <label className="block text-sm font-medium">
          {anular ? "Motivo de anulación" : "Observación"}
          <textarea
            name={anular ? "motivo" : "contenido"}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            required
            maxLength={anular ? 1000 : 5000}
            rows={5}
            disabled={pending}
            className="form-control mt-2 min-h-32 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-3 focus-visible:outline-2 focus-visible:outline-emerald-600"
            placeholder={
              anular
                ? "Explica por qué se anula…"
                : "Escribe una observación para el equipo…"
            }
          />
        </label>
        <p className="text-xs leading-relaxed text-slate-500">
          Visible para los usuarios internos del club. La fecha y el usuario se
          guardan automáticamente.
        </p>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-800"
          >
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
          <GlassButton type="button" disabled={pending} onClick={cerrar}>
            Cancelar
          </GlassButton>
          <GlassButton
            type="submit"
            tone={anular ? "danger" : "primary"}
            disabled={pending}
          >
            {pending
              ? "Guardando…"
              : anular
                ? "Confirmar anulación"
                : "Guardar anotación"}
          </GlassButton>
        </div>
      </form>
    </ModalAnimado>
  );
}

function Anotacion({
  nota,
  usuarioId,
  abrir,
}: {
  nota: ObservacionExpediente;
  usuarioId: string;
  abrir: (modo: "corregir" | "anular", nota: ObservacionExpediente) => void;
}) {
  return (
    <article
      className={`rounded-2xl border p-4 sm:p-5 ${nota.anulada ? "border-slate-200 bg-slate-50" : "border-slate-200 bg-white"}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="text-sm text-slate-900">{nota.autor_nombre}</strong>
        <time dateTime={nota.created_at} className="text-xs text-slate-500">
          {fecha(nota.created_at)}
        </time>
      </div>
      {nota.anulada && (
        <p className="mt-2 text-sm font-medium text-amber-800">
          Anulada · {nota.motivo_anulacion}
        </p>
      )}
      <p
        className={`mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed ${nota.anulada ? "text-slate-500" : "text-slate-700"}`}
      >
        {nota.contenido}
      </p>
      {nota.version > 1 && (
        <details className="mt-3 text-xs text-slate-500">
          <summary className="min-h-8 cursor-pointer">
            Historial de versiones · {nota.version}
          </summary>
          <p>Última modificación: {fecha(nota.updated_at)}</p>
          {[...nota.revisiones]
            .sort((a, b) => b.version - a.version)
            .map((r) => (
              <div
                key={r.id}
                className="mt-2 rounded-xl border border-slate-200 p-3"
              >
                <p>
                  Versión {r.version} · {r.actor_nombre} · {fecha(r.created_at)}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                  {r.contenido}
                </p>
              </div>
            ))}
        </details>
      )}
      {nota.autor_id === usuarioId && !nota.anulada && (
        <div className="mt-3 flex gap-4">
          <Puede permiso="observaciones.corregir"><button
            type="button"
            onClick={() => abrir("corregir", nota)}
            className="min-h-10 text-sm font-medium text-emerald-700"
          >
            Corregir
          </button></Puede>
          <Puede permiso="observaciones.anular"><button
            type="button"
            onClick={() => abrir("anular", nota)}
            className="min-h-10 text-sm text-red-700"
          >
            Anular
          </button></Puede>
        </div>
      )}
    </article>
  );
}

export function ObservacionesExpediente({
  alumnoId,
  notas,
  usuarioId,
  firma,
  guardar = guardarObservacionAction,
}: {
  alumnoId: string;
  notas: ObservacionExpediente[];
  usuarioId: string;
  firma: string;
  guardar?: GuardarObservacion;
}) {
  const router = useRouter();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [lista, setLista] = useState(notas);
  const [firmaActual, setFirma] = useState(firma);
  const [mensaje, setMensaje] = useState("");
  function abrir(modo: Editor["modo"], nota?: ObservacionExpediente) {
    setMensaje("");
    setEditor({ modo, nota });
  }
  function guardado(resultado: ObservacionActionState) {
    const nota = resultado.observacion;
    if (nota)
      setLista((actual) =>
        actual.some((n) => n.id === nota.id)
          ? actual.map((n) => (n.id === nota.id ? nota : n))
          : [nota, ...actual],
      );
    else router.refresh();
    if (resultado.firma) setFirma(resultado.firma);
    setEditor(null);
    setMensaje(resultado.success ?? "Anotación guardada.");
  }
  return (
    <section
      className="surface-card p-5 sm:p-6"
      aria-labelledby="observaciones-titulo"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2
          id="observaciones-titulo"
          className="text-lg font-bold text-slate-950"
        >
          Observaciones del equipo
        </h2>
        <Puede permiso="observaciones.crear"><GlassButton size="sm" tone="primary" onClick={() => abrir("crear")}>
          + Anotación
        </GlassButton></Puede>
      </div>
      {mensaje && (
        <p
          role="status"
          className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {mensaje}
        </p>
      )}
      <div className="space-y-3">
        {lista.map((n) => (
          <Anotacion key={n.id} nota={n} usuarioId={usuarioId} abrir={abrir} />
        ))}
      </div>
      {!lista.length && (
        <p className="py-4 text-sm text-slate-500">
          Todavía no hay anotaciones en este expediente.
        </p>
      )}
      {editor && (
        <EditorObservacion
          key={`${editor.modo}:${editor.nota?.id ?? "nueva"}`}
          alumnoId={alumnoId}
          firma={firmaActual}
          editor={editor}
          guardar={guardar}
          cerrar={() => setEditor(null)}
          guardado={guardado}
        />
      )}
    </section>
  );
}
