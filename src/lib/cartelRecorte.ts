/** Proporción vertical de carteles en tarjetas y libreta (3:4). */
export const CARTEL_ASPECT_RATIO = 3 / 4;

/** Ancho de salida del cartel recortado (px). */
export const CARTEL_ANCHO_SALIDA = 900;

/** Foto de perfil de gimnasta (cuadrado, se muestra en círculo). */
export const FOTO_AVATAR_ASPECT_RATIO = 1;
export const FOTO_AVATAR_ANCHO_SALIDA = 1024;

export interface OpcionesSalidaRecorte {
  anchoSalida: number;
  aspectRatio: number;
  sufijo: string;
  sinAmpliar?: boolean;
}

export interface AreaRecortePixeles {
  x: number;
  y: number;
  width: number;
  height: number;
}

function cargarImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la imagen."));
    img.src = src;
  });
}

function normalizarAreaRecorte(
  pixelCrop: AreaRecortePixeles,
  anchoImagen: number,
  altoImagen: number,
): AreaRecortePixeles {
  const x = Math.max(0, Math.round(pixelCrop.x));
  const y = Math.max(0, Math.round(pixelCrop.y));
  const width = Math.min(Math.round(pixelCrop.width), anchoImagen - x);
  const height = Math.min(Math.round(pixelCrop.height), altoImagen - y);

  return { x, y, width, height };
}

/** Genera un archivo WebP recortado con las dimensiones indicadas. */
export async function crearArchivoImagenRecortada(
  imageSrc: string,
  pixelCrop: AreaRecortePixeles,
  nombreBase: string,
  { anchoSalida, aspectRatio, sufijo, sinAmpliar = false }: OpcionesSalidaRecorte,
): Promise<File> {
  const image = await cargarImagen(imageSrc);
  const area = normalizarAreaRecorte(
    pixelCrop,
    image.naturalWidth,
    image.naturalHeight,
  );

  if (area.width <= 0 || area.height <= 0) {
    throw new Error("El área de recorte no es válida.");
  }

  const canvas = document.createElement("canvas");
  const ancho = sinAmpliar ? Math.min(anchoSalida, area.width, Math.floor(area.height * aspectRatio)) : anchoSalida;
  const altura = Math.round(ancho / aspectRatio);
  canvas.width = ancho;
  canvas.height = altura;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar el recorte de la imagen.");
  if (sinAmpliar) ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    image,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("No se pudo generar la imagen recortada."));
          return;
        }
        const base = nombreBase.replace(/\.[^.]+$/, "") || sufijo;
        resolve(new File([blob], `${base}-${sufijo}.webp`, { type: "image/webp" }));
      },
      "image/webp",
      0.92,
    );
  });
}

/** Genera un archivo WebP recortado a la proporción estándar del cartel. */
export async function crearArchivoCartelRecortado(
  imageSrc: string,
  pixelCrop: AreaRecortePixeles,
  nombreBase: string,
): Promise<File> {
  return crearArchivoImagenRecortada(imageSrc, pixelCrop, nombreBase, {
    anchoSalida: CARTEL_ANCHO_SALIDA,
    aspectRatio: CARTEL_ASPECT_RATIO,
    sufijo: "cartel",
  });
}

export async function crearArchivoFotoAvatarRecortada(
  imageSrc: string,
  pixelCrop: AreaRecortePixeles,
  nombreBase: string,
): Promise<File> {
  return crearArchivoImagenRecortada(imageSrc, pixelCrop, nombreBase, {
    anchoSalida: FOTO_AVATAR_ANCHO_SALIDA,
    aspectRatio: FOTO_AVATAR_ASPECT_RATIO,
    sufijo: "avatar",
    sinAmpliar: true,
  });
}

/** Vista previa en memoria del recorte actual (misma lógica que la exportación). */
export async function crearVistaPreviaImagenRecortada(
  imageSrc: string,
  pixelCrop: AreaRecortePixeles,
  opciones: OpcionesSalidaRecorte,
): Promise<string> {
  const archivo = await crearArchivoImagenRecortada(
    imageSrc,
    pixelCrop,
    "preview",
    opciones,
  );
  return URL.createObjectURL(archivo);
}

/** @deprecated Usar crearVistaPreviaImagenRecortada */
export async function crearVistaPreviaRecorte(
  imageSrc: string,
  pixelCrop: AreaRecortePixeles,
): Promise<string> {
  return crearVistaPreviaImagenRecortada(imageSrc, pixelCrop, {
    anchoSalida: CARTEL_ANCHO_SALIDA,
    aspectRatio: CARTEL_ASPECT_RATIO,
    sufijo: "cartel",
  });
}

function esperarSiguienteFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/** Espera a que el cropper estabilice el área tras el último movimiento. */
export async function obtenerAreaRecorteEstable(
  obtenerArea: () => AreaRecortePixeles | null,
): Promise<AreaRecortePixeles> {
  await esperarSiguienteFrame();
  const area = obtenerArea();
  if (!area) throw new Error("Ajusta el recorte antes de continuar.");
  return area;
}

export interface PuntoRecorte {
  x: number;
  y: number;
}

export interface TamanoRecorte {
  width: number;
  height: number;
}

function acotarValor(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

/** Misma lógica de límites que react-easy-crop (restrictPosition). */
export function restringirPosicionRecorte(
  posicion: PuntoRecorte,
  media: TamanoRecorte,
  tamanoRecorte: TamanoRecorte,
  zoom: number,
): PuntoRecorte {
  const maxX = Math.abs((media.width * zoom) / 2 - tamanoRecorte.width / 2);
  const maxY = Math.abs((media.height * zoom) / 2 - tamanoRecorte.height / 2);
  return {
    x: acotarValor(posicion.x, -maxX, maxX),
    y: acotarValor(posicion.y, -maxY, maxY),
  };
}

export function calcularTamanoRecorteEnContenedor(
  mediaWidth: number,
  mediaHeight: number,
  containerWidth: number,
  containerHeight: number,
  aspect: number,
): TamanoRecorte {
  const fittingWidth = Math.min(mediaWidth, containerWidth);
  const fittingHeight = Math.min(mediaHeight, containerHeight);
  if (fittingWidth > fittingHeight * aspect) {
    return { width: fittingHeight * aspect, height: fittingHeight };
  }
  return { width: fittingWidth, height: fittingWidth / aspect };
}

export const PASO_TECLADO_RECORTE = 8;
export const PASO_TECLADO_RECORTE_FINO = 2;

export function moverRecorteConTeclado(
  posicion: PuntoRecorte,
  tecla: string,
  paso: number,
): PuntoRecorte {
  switch (tecla) {
    case "ArrowUp":
      return { ...posicion, y: posicion.y - paso };
    case "ArrowDown":
      return { ...posicion, y: posicion.y + paso };
    case "ArrowLeft":
      return { ...posicion, x: posicion.x - paso };
    case "ArrowRight":
      return { ...posicion, x: posicion.x + paso };
    default:
      return posicion;
  }
}
