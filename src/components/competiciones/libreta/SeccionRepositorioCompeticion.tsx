"use client";

import { useState } from "react";
import { Puede } from '@/components/auth/PermisosProvider';

import {
  eliminarDocumentoCompeticionAction,
  subirDocumentoCompeticionAction,
} from "@/app/(app)/competiciones/[id]/actions";
import { IconoPdf } from "@/components/conjuntos/IconosTarifa";
import {
  TIPO_DOCUMENTO_LABEL,
  type CompeticionDocumentoConUrl,
  type TipoDocumentoCompeticion,
} from "@/types/competicionLibreta";

const INPUT_CLS =
  "w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10";

interface Props {
  competicionId: string;
  documentos: CompeticionDocumentoConUrl[];
}

export function SeccionRepositorioCompeticion({ competicionId, documentos }: Props) {
  const [tipo, setTipo] = useState<TipoDocumentoCompeticion>("normativa");
  const [nombre, setNombre] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubir(e: React.FormEvent) {
    e.preventDefault();
    if (!archivo) {
      setError("Selecciona un archivo.");
      return;
    }

    setError(null);
    setSubiendo(true);

    const formData = new FormData();
    formData.set("tipo", tipo);
    formData.set("nombre", nombre.trim() || archivo.name);
    formData.set("archivo", archivo);

    const result = await subirDocumentoCompeticionAction(competicionId, formData);
    setSubiendo(false);

    if (result.ok) {
      window.location.reload();
    } else {
      setError(result.error);
    }
  }

  async function handleEliminar(documentoId: string) {
    if (!confirm("¿Eliminar este documento del repositorio?")) return;
    const result = await eliminarDocumentoCompeticionAction(competicionId, documentoId);
    if (result.ok) window.location.reload();
    else alert(result.error);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="card-title">Repositorio</h2>
        <p className="mt-1 text-sm text-slate-500">
          Normativas, reglamentos y documentación oficial del organizador. PDF, Word o imagen.
        </p>
      </div>

      <Puede permiso="competiciones.documentos"><form
        onSubmit={handleSubir}
        className="form-section"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="documento-tipo" className="mb-1.5 block text-sm font-medium text-slate-700">
              Tipo
            </label>
            <select
              id="documento-tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoDocumentoCompeticion)}
              className={INPUT_CLS}
            >
              {(Object.entries(TIPO_DOCUMENTO_LABEL) as [TipoDocumentoCompeticion, string][]).map(
                ([valor, etiqueta]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                ),
              )}
            </select>
          </div>
          <div>
            <label htmlFor="documento-nombre" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nombre (opcional)
            </label>
            <input
              id="documento-nombre"
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Normativa técnica 2027"
              className={INPUT_CLS}
            />
          </div>
        </div>

        <label className="mt-4 flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-white px-4 py-6 text-center transition hover:border-slate-400">
          <input
            type="file"
            accept=".pdf,.doc,.docx,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
          />
          {archivo ? (
            <>
              <span className="text-sm font-semibold text-slate-800">{archivo.name}</span>
              <span className="mt-1 text-xs text-slate-400">Clic para cambiar</span>
            </>
          ) : (
            <>
              <IconoPdf size={28} />
              <span className="mt-2 text-sm font-medium text-slate-600">Subir documento</span>
              <span className="mt-0.5 text-xs text-slate-400">PDF, Word o imagen · máx. 15 MB</span>
            </>
          )}
        </label>

        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <button
          type="submit"
          disabled={!archivo || subiendo}
          className="mt-4 primary-action disabled:opacity-50"
        >
          {subiendo ? "Subiendo…" : "Añadir al repositorio"}
        </button>
      </form></Puede>

      {documentos.length === 0 ? (
        <p className="text-sm text-slate-500">No hay documentos en el repositorio.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {documentos.map((doc) => (
            <li
              key={doc.id}
              className="data-row flex flex-wrap items-center justify-between gap-3 px-4 py-4"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{doc.nombre}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {TIPO_DOCUMENTO_LABEL[doc.tipo]} ·{" "}
                  {new Date(doc.created_at).toLocaleDateString("es-ES", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {doc.urlDescarga && (
                  <a
                    href={doc.urlDescarga}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="secondary-action"
                  >
                    Descargar
                  </a>
                )}
                <Puede permiso="competiciones.documentos"><button
                  type="button"
                  onClick={() => handleEliminar(doc.id)}
                  className="secondary-action h-11 w-11 !p-0 text-red-600"
                  aria-label="Eliminar documento"
                >
                  ✕
                </button></Puede>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
