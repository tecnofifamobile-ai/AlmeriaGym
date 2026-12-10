"use client";

import { GimnastaAvatar } from "@/components/gimnastas/GimnastaAvatar";
import { SelectorImagenRecortable } from "@/components/ui/SelectorImagenRecortable";
import { validarArchivoFoto } from "@/lib/fotoGimnasta";
import {
  FOTO_AVATAR_ANCHO_SALIDA,
  FOTO_AVATAR_ASPECT_RATIO,
} from "@/lib/cartelRecorte";

interface Props {
  valor: File | null;
  vistaPrevia: string | null;
  onChange: (archivo: File | null, vistaPrevia: string | null) => void;
  nombre: string;
  apellidos: string;
  urlFotoFull?: string | null;
  permitirQuitar?: boolean;
}

const OPCIONES_AVATAR = {
  anchoSalida: FOTO_AVATAR_ANCHO_SALIDA,
  aspectRatio: FOTO_AVATAR_ASPECT_RATIO,
  sufijo: "avatar",
  sinAmpliar: true,
} as const;

export function SelectorFotoGimnasta({
  valor,
  vistaPrevia,
  onChange,
  nombre,
  apellidos,
  urlFotoFull,
  permitirQuitar = true,
}: Props) {
  return (
    <SelectorImagenRecortable
      valor={valor}
      vistaPrevia={vistaPrevia}
      onChange={onChange}
      validarArchivo={validarArchivoFoto}
      opcionesSalida={OPCIONES_AVATAR}
      aspectRatio={FOTO_AVATAR_ASPECT_RATIO}
      cropShape="round"
      permitirQuitar={permitirQuitar}
      etiquetaSubida="Subir foto"
      textoFormato="JPG, PNG, WebP o HEIC · máx. 5 MB · recorte circular"
      tituloModal="Recortar foto de perfil"
      instruccionesModal="Encuadra el rostro en el círculo. Flechas para mover · Shift+flechas paso fino · rueda para zoom. «Resultado» muestra la foto final."
      etiquetaResultado="Resultado"
      classNamePreviewResultado="h-full w-full object-cover"
      classNameContenedorResultado="aspect-square h-28 w-28 overflow-hidden rounded-full border border-slate-200 bg-slate-100 shadow-sm"
      vistaPreviaLateral={
        <GimnastaAvatar
          nombre={nombre || "?"}
          apellidos={apellidos || "?"}
          urlFoto={vistaPrevia}
          urlFotoFull={
            vistaPrevia?.startsWith("blob:") ? vistaPrevia : (urlFotoFull ?? vistaPrevia)
          }
          size="xl"
          preview={false}
        />
      }
    />
  );
}


