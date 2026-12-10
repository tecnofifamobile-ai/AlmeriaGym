"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Cropper, { type Area, type MediaSize, type Point } from "react-easy-crop";

import { ModalAnimado } from "@/components/ui/ModalAnimado";
import {
  PASO_TECLADO_RECORTE,
  PASO_TECLADO_RECORTE_FINO,
  calcularTamanoRecorteEnContenedor,
  crearArchivoImagenRecortada,
  crearVistaPreviaImagenRecortada,
  moverRecorteConTeclado,
  obtenerAreaRecorteEstable,
  restringirPosicionRecorte,
  type AreaRecortePixeles,
  type OpcionesSalidaRecorte,
} from "@/lib/cartelRecorte";

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_SENSIBILIDAD_RUEDA = 0.0012;
const ZOOM_MAX_PASO_RUEDA = 0.025;

function acotarZoom(valor: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, valor));
}

function deltaZoomRueda(e: Pick<WheelEvent, "deltaY" | "deltaMode">): number {
  let delta = e.deltaY;
  if (e.deltaMode === 1) delta *= 16;
  else if (e.deltaMode === 2) delta *= 400;
  const incremento = -delta * ZOOM_SENSIBILIDAD_RUEDA;
  const signo = Math.sign(incremento) || 1;
  return signo * Math.min(Math.abs(incremento), ZOOM_MAX_PASO_RUEDA);
}

export interface SelectorImagenRecortableProps {
  valor: File | null;
  vistaPrevia: string | null;
  onChange: (archivo: File | null, vistaPrevia: string | null) => void;
  validarArchivo: (archivo: File) => string | null;
  opcionesSalida: OpcionesSalidaRecorte;
  aspectRatio: number;
  cropShape?: "rect" | "round";
  requerido?: boolean;
  permitirQuitar?: boolean;
  etiquetaSubida?: string;
  textoFormato?: string;
  tituloModal?: string;
  instruccionesModal?: string;
  etiquetaResultado?: string;
  classNamePreviewResultado?: string;
  classNameContenedorResultado?: string;
  vistaPreviaLateral?: ReactNode;
}

export function SelectorImagenRecortable({
  valor,
  vistaPrevia,
  onChange,
  validarArchivo,
  opcionesSalida,
  aspectRatio,
  cropShape = "rect",
  requerido = false,
  permitirQuitar = true,
  etiquetaSubida = "Subir imagen",
  textoFormato = "JPG, PNG o WebP",
  tituloModal = "Recortar imagen",
  instruccionesModal = "Encuadra la imagen en el recuadro. Flechas para mover · Shift+flechas paso fino · rueda para zoom.",
  etiquetaResultado = "Resultado",
  classNamePreviewResultado = "h-full w-full object-cover",
  classNameContenedorResultado = "aspect-[3/4] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm",
  vistaPreviaLateral,
}: SelectorImagenRecortableProps) {
  const [modalRecorte, setModalRecorte] = useState(false);
  const [imagenOrigen, setImagenOrigen] = useState<string | null>(null);
  const [nombreOrigen, setNombreOrigen] = useState("");
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [areaPixeles, setAreaPixeles] = useState<AreaRecortePixeles | null>(null);
  const [previewRecorte, setPreviewRecorte] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);

  const areaPixelesRef = useRef<AreaRecortePixeles | null>(null);
  const previewRecorteRef = useRef<string | null>(null);
  const cropperRef = useRef<HTMLDivElement | null>(null);
  const mediaSizeRef = useRef<MediaSize | null>(null);
  const tamanoRecorteRef = useRef<{ width: number; height: number } | null>(null);
  const zonaRecorteRef = useRef<HTMLDivElement>(null);
  const zonaZoomRef = useRef<HTMLDivElement>(null);
  const zonasRuedaRef = useRef<HTMLElement[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const ajustarZoomConRueda = useCallback((e: WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setZoom((prev) => acotarZoom(+(prev + deltaZoomRueda(e)).toFixed(3)));
  }, []);

  useEffect(() => {
    if (!modalRecorte) return;

    const id = requestAnimationFrame(() => {
      const zonas = [zonaRecorteRef.current, zonaZoomRef.current].filter(Boolean) as HTMLElement[];
      zonasRuedaRef.current = zonas;
      for (const zona of zonas) {
        zona.addEventListener("wheel", ajustarZoomConRueda, { passive: false });
      }
    });

    return () => {
      cancelAnimationFrame(id);
      for (const zona of zonasRuedaRef.current) {
        zona.removeEventListener("wheel", ajustarZoomConRueda);
      }
      zonasRuedaRef.current = [];
    };
  }, [modalRecorte, ajustarZoomConRueda]);

  const cerrarRecorte = useCallback(() => {
    setModalRecorte(false);
    setImagenOrigen(null);
    setNombreOrigen("");
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setAreaPixeles(null);
    areaPixelesRef.current = null;
    mediaSizeRef.current = null;
    tamanoRecorteRef.current = null;
    cropperRef.current = null;
    if (previewRecorteRef.current) {
      URL.revokeObjectURL(previewRecorteRef.current);
      previewRecorteRef.current = null;
    }
    setPreviewRecorte(null);
    setError(null);
    setProcesando(false);
    setArrastrando(false);
  }, []);

  const actualizarAreaRecorte = useCallback((_: Area, pixels: Area) => {
    areaPixelesRef.current = pixels;
    setAreaPixeles(pixels);
  }, []);

  const recalcularTamanoRecorte = useCallback(() => {
    const media = mediaSizeRef.current;
    const contenedor = zonaRecorteRef.current;
    if (!media || !contenedor) return;
    const { width, height } = contenedor.getBoundingClientRect();
    tamanoRecorteRef.current = calcularTamanoRecorteEnContenedor(
      media.width,
      media.height,
      width,
      height,
      aspectRatio,
    );
  }, [aspectRatio]);

  const enfocarRecorte = useCallback(() => {
    cropperRef.current?.focus({ preventScroll: true });
  }, []);

  const handleMediaLoaded = useCallback(
    (media: MediaSize) => {
      mediaSizeRef.current = media;
      recalcularTamanoRecorte();
      requestAnimationFrame(enfocarRecorte);
    },
    [recalcularTamanoRecorte, enfocarRecorte],
  );

  useEffect(() => {
    if (!modalRecorte) return;
    recalcularTamanoRecorte();
    const contenedor = zonaRecorteRef.current;
    if (!contenedor || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => recalcularTamanoRecorte());
    observer.observe(contenedor);
    return () => observer.disconnect();
  }, [modalRecorte, recalcularTamanoRecorte, imagenOrigen]);

  useEffect(() => {
    if (!modalRecorte) return;

    function onKeyDown(e: KeyboardEvent) {
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      if ((e.target as HTMLElement).closest('input[type="range"]')) return;

      e.preventDefault();
      e.stopPropagation();
      enfocarRecorte();

      const media = mediaSizeRef.current;
      const tamanoRecorte = tamanoRecorteRef.current;
      if (!media || !tamanoRecorte) return;

      const paso = e.shiftKey ? PASO_TECLADO_RECORTE_FINO : PASO_TECLADO_RECORTE;
      setCrop((prev) =>
        restringirPosicionRecorte(
          moverRecorteConTeclado(prev, e.key, paso),
          media,
          tamanoRecorte,
          zoom,
        ),
      );
    }

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [modalRecorte, zoom, enfocarRecorte]);

  useEffect(() => {
    if (!modalRecorte || !imagenOrigen || !areaPixeles) {
      if (previewRecorteRef.current) {
        URL.revokeObjectURL(previewRecorteRef.current);
        previewRecorteRef.current = null;
      }
      setPreviewRecorte(null);
      return;
    }

    let cancelado = false;
    const id = window.setTimeout(async () => {
      try {
        const url = await crearVistaPreviaImagenRecortada(
          imagenOrigen,
          areaPixeles,
          opcionesSalida,
        );
        if (cancelado) {
          URL.revokeObjectURL(url);
          return;
        }
        if (previewRecorteRef.current) URL.revokeObjectURL(previewRecorteRef.current);
        previewRecorteRef.current = url;
        setPreviewRecorte(url);
      } catch {
        if (!cancelado) setPreviewRecorte(null);
      }
    }, 120);

    return () => {
      cancelado = true;
      window.clearTimeout(id);
    };
  }, [modalRecorte, imagenOrigen, areaPixeles, crop, zoom, opcionesSalida]);

  useEffect(() => {
    return () => {
      if (imagenOrigen?.startsWith("blob:")) URL.revokeObjectURL(imagenOrigen);
    };
  }, [imagenOrigen]);

  async function abrirRecorte(archivoBase: File) {
    let archivo = archivoBase;



    const errorValidacion = validarArchivo(archivo);
    if (errorValidacion) {
      setError(errorValidacion);
      return;
    }

    setError(null);
    setNombreOrigen(archivo.name);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setImagenOrigen(URL.createObjectURL(archivo));
    setModalRecorte(true);
  }

  function handleArchivoSeleccionado(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    abrirRecorte(archivo);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setArrastrando(false);
    const archivo = e.dataTransfer.files?.[0];
    if (!archivo) return;
    abrirRecorte(archivo);
  }

  async function confirmarRecorte() {
    if (!imagenOrigen) return;
    setProcesando(true);
    setError(null);

    try {
      const areaFinal = await obtenerAreaRecorteEstable(() => areaPixelesRef.current);
      const recortado = await crearArchivoImagenRecortada(
        imagenOrigen,
        areaFinal,
        nombreOrigen,
        opcionesSalida,
      );
      const preview = URL.createObjectURL(recortado);
      onChange(recortado, preview);
      cerrarRecorte();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al recortar la imagen.");
      setProcesando(false);
    }
  }

  function quitarImagen() {
    onChange(null, null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  const tamanoPreviewResultado =
    cropShape === "round" ? "h-28 w-28 rounded-full" : "w-28";

  const alturaZonaSubida = cropShape === "round" ? "h-28" : "min-h-28";

  const puedeQuitar = permitirQuitar && (valor || vistaPrevia);

  const claseBotonQuitar =
    "cursor-pointer rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2";

  return (
    <>
      <div className="relative">
        {puedeQuitar && (
          <button type="button" onClick={quitarImagen} className={`absolute right-0 top-0 z-10 ${claseBotonQuitar}`}>
            Quitar imagen
          </button>
        )}
        <div className="flex items-stretch gap-3">
          {vistaPreviaLateral ??
            (vistaPrevia && (
              <div
                className={
                  cropShape === "round"
                    ? "h-28 w-28 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-50 shadow-sm"
                    : "aspect-[3/4] w-28 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm"
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={vistaPrevia}
                  alt="Vista previa"
                  className={classNamePreviewResultado}
                />
              </div>
            ))}
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setArrastrando(false);
              }
            }}
            onDrop={handleDrop}
            className={`flex ${alturaZonaSubida} flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition ${
              arrastrando
                ? "border-slate-950 bg-slate-100"
                : "border-slate-200 bg-slate-50 hover:border-slate-400 hover:bg-slate-100"
            }`}
          >
            <span className="text-xs font-semibold text-slate-700">
              {procesando ? "Procesando..." : valor ? valor.name : vistaPrevia ? "Cambiar imagen" : etiquetaSubida}
            </span>
            <span className="mt-1 text-xs text-slate-400">
              {textoFormato} · arrastra aquí o pulsa para elegir
            </span>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
              required={requerido && !valor && !vistaPrevia}
              onChange={handleArchivoSeleccionado}
              className="sr-only"
            />
          </div>
        </div>
        {error && !modalRecorte && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </div>

      <ModalAnimado abierto={modalRecorte} onCerrar={cerrarRecorte} etiqueta={tituloModal} tamano="lg">
        <div className="max-h-[90dvh] overflow-y-auto p-5">
          <h3 className="text-lg font-semibold text-slate-950">{tituloModal}</h3>
          <p className="mt-1 text-sm text-slate-500">{instruccionesModal}</p>

          <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_7.5rem] sm:items-start">
            <div
              ref={zonaRecorteRef}
              className="relative h-72 overflow-hidden rounded-xl bg-slate-900 sm:h-80"
              onPointerDown={enfocarRecorte}
            >
              {imagenOrigen && (
                <Cropper
                  image={imagenOrigen}
                  crop={crop}
                  zoom={zoom}
                  aspect={aspectRatio}
                  cropShape={cropShape}
                  objectFit="contain"
                  showGrid={cropShape === "rect"}
                  keyboardStep={PASO_TECLADO_RECORTE}
                  zoomWithScroll={false}
                  setCropperRef={(ref) => {
                    cropperRef.current = ref.current;
                  }}
                  onMediaLoaded={handleMediaLoaded}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropAreaChange={actualizarAreaRecorte}
                  onCropComplete={actualizarAreaRecorte}
                  cropperProps={{ "aria-label": "Área de recorte" }}
                />
              )}
            </div>

            <div className={`mx-auto sm:mx-0 ${tamanoPreviewResultado}`}>
              <p className="mb-1.5 text-center text-xs font-medium text-slate-600 sm:text-left">
                {etiquetaResultado}
              </p>
              <div className={classNameContenedorResultado}>
                {previewRecorte ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewRecorte}
                    alt="Vista previa del recorte"
                    className={classNamePreviewResultado}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-2 text-center text-xs text-slate-400">
                    Ajustando…
                  </div>
                )}
              </div>
            </div>
          </div>

          <div ref={zonaZoomRef} className="mt-4">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Zoom
            </label>
            <input
              type="range"
              min={ZOOM_MIN}
              max={ZOOM_MAX}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(acotarZoom(Number(e.target.value)))}
              className="w-full accent-slate-950"
            />
          </div>

          {error && (
            <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={cerrarRecorte}
              disabled={procesando}
              className="secondary-action disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmarRecorte}
              disabled={procesando || !areaPixeles}
              className="primary-action disabled:opacity-50"
            >
              {procesando ? "Recortando…" : "Aplicar recorte"}
            </button>
          </div>
        </div>
      </ModalAnimado>
    </>
  );
}











