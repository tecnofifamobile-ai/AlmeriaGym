"use client";

import { validarArchivoCartel } from "@/lib/cartelCompeticion";
import {
  CARTEL_ANCHO_SALIDA,
  CARTEL_ASPECT_RATIO,
} from "@/lib/cartelRecorte";
import { SelectorImagenRecortable } from "@/components/ui/SelectorImagenRecortable";

interface Props {
  valor: File | null;
  vistaPrevia: string | null;
  onChange: (archivo: File | null, vistaPrevia: string | null) => void;
  requerido?: boolean;
  permitirQuitar?: boolean;
  etiquetaSubida?: string;
}

const OPCIONES_CARTEL = {
  anchoSalida: CARTEL_ANCHO_SALIDA,
  aspectRatio: CARTEL_ASPECT_RATIO,
  sufijo: "cartel",
} as const;

export function SelectorCartelCompeticion({
  valor,
  vistaPrevia,
  onChange,
  requerido = false,
  permitirQuitar = true,
  etiquetaSubida = "Subir imagen del cartel",
}: Props) {
  return (
    <SelectorImagenRecortable
      valor={valor}
      vistaPrevia={vistaPrevia}
      onChange={onChange}
      validarArchivo={validarArchivoCartel}
      opcionesSalida={OPCIONES_CARTEL}
      aspectRatio={CARTEL_ASPECT_RATIO}
      cropShape="rect"
      requerido={requerido}
      permitirQuitar={permitirQuitar}
      etiquetaSubida={etiquetaSubida}
      textoFormato="JPG, PNG, WebP o HEIC · máx. 8 MB · recorte vertical 3:4"
      tituloModal="Recortar cartel"
      instruccionesModal="Encuadra la imagen en el recuadro. Flechas para mover · Shift+flechas paso fino · rueda para zoom. La miniatura «Resultado» muestra el cartel final."
    />
  );
}


