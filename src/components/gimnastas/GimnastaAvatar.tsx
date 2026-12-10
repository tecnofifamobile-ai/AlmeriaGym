"use client";

import { useState } from "react";

import { FotoPreviewLightbox } from "./FotoPreviewLightbox";

type TamanoAvatar = "sm" | "md" | "lg" | "xl";

const TAMANOS: Record<TamanoAvatar, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
  xl: "h-28 w-28 text-lg",
};

function iniciales(nombre: string, apellidos: string): string {
  return `${nombre.charAt(0)}${apellidos.charAt(0)}`.toUpperCase();
}

interface Props {
  nombre: string;
  apellidos: string;
  urlFoto?: string | null;
  urlFotoFull?: string | null;
  size?: TamanoAvatar;
  className?: string;
  preview?: boolean;
}

export function GimnastaAvatar({
  nombre,
  apellidos,
  urlFoto,
  urlFotoFull,
  size = "sm",
  className = "",
  preview = true,
}: Props) {
  const [lightboxAbierto, setLightboxAbierto] = useState(false);
  const clases = `${TAMANOS[size]} shrink-0 rounded-full ${className}`;
  const titulo = `${nombre} ${apellidos}`;
  const urlLightbox = urlFotoFull ?? urlFoto;
  const urlVisible = size === "xl" && urlFoto ? urlLightbox : urlFoto;

  if (urlVisible) {
    const puedePrevisualizar = preview;

    return (
      <>
        <button
          type="button"
          onClick={(e) => {
            if (!puedePrevisualizar) return;
            e.stopPropagation();
            e.preventDefault();
            setLightboxAbierto(true);
          }}
          className={`${clases} !min-h-0 aspect-square block overflow-hidden p-0 ${
            puedePrevisualizar
              ? "cursor-zoom-in transition hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
              : "cursor-default"
          }`}
          aria-label={puedePrevisualizar ? `Ver foto de ${titulo}` : undefined}
          tabIndex={puedePrevisualizar ? 0 : -1}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={urlVisible}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        {puedePrevisualizar && urlLightbox && (
          <FotoPreviewLightbox
            url={urlLightbox}
            titulo={titulo}
            abierto={lightboxAbierto}
            onCerrar={() => setLightboxAbierto(false)}
          />
        )}
      </>
    );
  }

  return (
    <span
      className={`${clases} flex items-center justify-center bg-slate-200 font-semibold text-slate-600`}
      aria-hidden
    >
      {iniciales(nombre, apellidos)}
    </span>
  );
}
