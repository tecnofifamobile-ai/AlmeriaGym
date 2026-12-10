"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface Props {
  url: string;
  titulo: string;
  abierto: boolean;
  onCerrar: () => void;
}

export function FotoPreviewLightbox({ url, titulo, abierto, onCerrar }: Props) {
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
  }, []);

  const handleEscape = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    },
    [onCerrar],
  );

  useEffect(() => {
    if (!abierto) return;
    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [abierto, handleEscape]);

  if (!abierto || !montado) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/85"
      role="dialog"
      aria-modal="true"
      aria-label={`Foto de ${titulo}`}
      onClick={onCerrar}
    >
      {/* Barra superior */}
      <div
        className="flex shrink-0 items-center justify-end gap-1 px-4 py-3"
        onClick={(e) => e.stopPropagation()}
      >
        <a
          href={url}
          download
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white"
          title="Descargar"
          onClick={(e) => e.stopPropagation()}
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4" />
          </svg>
        </a>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white"
          title="Abrir en pestaña nueva"
          onClick={(e) => e.stopPropagation()}
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
        <button
          type="button"
          onClick={onCerrar}
          className="ml-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white"
          title="Cerrar"
          aria-label="Cerrar vista previa"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Imagen centrada */}
      <div className="flex flex-1 items-center justify-center px-4 pb-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={titulo}
          className="max-h-[78vh] max-w-[85vw] object-contain select-none"
          draggable={false}
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>,
    document.body,
  );
}
