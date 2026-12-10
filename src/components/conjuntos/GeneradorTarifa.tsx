"use client";

import { SegmentedControl } from "@/components/ui/SegmentedControl";

import { useState, useEffect, useRef, useCallback } from "react";
import { PortalCapa } from "@/components/ui/PortalCapa";

// ─── Types ────────────────────────────────────────────────────────────────────

export type TipoRequisito =
  | "estatico"   // posición de equilibrio sostenida ≥ 3 s
  | "pino_libre" // apoyo invertido del ágil sin ayuda
  | "dinamico"   // elemento con fase de vuelo
  | "captura"    // recepción/captura del ágil
  | "piramide";  // pirámide (grupos)

export interface Elemento {
  id: string;
  numero: number;
  tipoRequisito: TipoRequisito | null;
  posBase: string;   // código de posición del portor/base
  posTop: string;    // código de posición del ágil/top
  rotacion: string;  // giro en dinámicos
  valor: number;
  penalizacion: number;
}

export type Ejercicio = "Equilibrio" | "Dinámico" | "Combinado";

type BorradorElemento = Omit<Elemento, "id" | "numero">;

const BORRADOR_VACIO: BorradorElemento = {
  tipoRequisito: null,
  posBase: "",
  posTop: "",
  rotacion: "",
  valor: 0,
  penalizacion: 0,
};

const EJERCICIOS: Ejercicio[] = ["Equilibrio", "Dinámico", "Combinado"];

// ─── Catálogos de posiciones ──────────────────────────────────────────────────

const POSICIONES_BASE = [
  { id: "ST",  label: "De pie (ST)" },
  { id: "KN",  label: "Arrodillado (KN)" },
  { id: "SI",  label: "Sentado (SI)" },
  { id: "SQ",  label: "Cuclillas (SQ)" },
  { id: "BR",  label: "Puente (BR)" },
  { id: "LY",  label: "Tumbado (LY)" },
  { id: "SP",  label: "Spagat (SP)" },
  { id: "1H",  label: "Una mano (1H)" },
  { id: "HS",  label: "Apoyo manos (HS)" },
];

const POSICIONES_TOP = [
  { id: "ST",  label: "De pie (ST)" },
  { id: "HS",  label: "Pino / Apoyo inv. (HS)" },
  { id: "HD",  label: "Apoyo cabeza (HD)" },
  { id: "PK",  label: "Carpa (PK)" },
  { id: "TC",  label: "Encogido (TC)" },
  { id: "SP",  label: "Spagat (SP)" },
  { id: "L",   label: "Extendido (L)" },
  { id: "AR",  label: "Arabesque (AR)" },
  { id: "1L",  label: "Equilibrio 1 pie (1L)" },
];

const ROTACIONES = [
  { id: "",    label: "Sin giro" },
  { id: "1/2", label: "½ giro (180°)" },
  { id: "1/1", label: "1 giro (360°)" },
  { id: "3/2", label: "1½ giro (540°)" },
  { id: "2/1", label: "Doble (720°)" },
  { id: "5/2", label: "2½ giro (900°)" },
  { id: "3/1", label: "Triple (1080°)" },
];

// ─── DV máximo por categoría / ejercicio (FIG) ───────────────────────────────

const DV_LIMITES: Record<string, Partial<Record<Ejercicio, number>>> = {
  pre_junior: { Equilibrio: 90, "Dinámico": 80, Combinado: 110 },
  junior:     { Equilibrio: 120, "Dinámico": 110, Combinado: 180 },
};

// ─── Requisitos mínimos ───────────────────────────────────────────────────────

interface Req {
  id: string;
  descripcion: string;
  min: number;
  contar: (els: Elemento[]) => number;
  visible: (ejercicio: Ejercicio, esGrupo: boolean) => boolean;
}

const REQUISITOS_MINIMOS: Req[] = [
  // Equilibrio — Pareja
  {
    id: "eq_p_elem",
    descripcion: "Elementos de equilibrio",
    min: 5,
    contar: (els) => els.filter((e) => e.tipoRequisito === "estatico" || e.tipoRequisito === "pino_libre").length,
    visible: (ej, g) => ej === "Equilibrio" && !g,
  },
  {
    id: "eq_p_pino",
    descripcion: "Pino libre del ágil",
    min: 1,
    contar: (els) => els.filter((e) => e.tipoRequisito === "pino_libre").length,
    visible: (ej, g) => ej === "Equilibrio" && !g,
  },
  // Equilibrio — Grupo
  {
    id: "eq_g_piramides",
    descripcion: "Pirámides separadas",
    min: 2,
    contar: (els) => els.filter((e) => e.tipoRequisito === "piramide").length,
    visible: (ej, g) => ej === "Equilibrio" && g,
  },
  {
    id: "eq_g_pino",
    descripcion: "Pino libre del ágil en pirámide",
    min: 1,
    contar: (els) => els.filter((e) => e.tipoRequisito === "pino_libre").length,
    visible: (ej, g) => ej === "Equilibrio" && g,
  },
  // Dinámico
  {
    id: "din_vuelo",
    descripcion: "Elementos con fase de vuelo",
    min: 6,
    contar: (els) => els.filter((e) => e.tipoRequisito === "dinamico").length,
    visible: (ej) => ej === "Dinámico",
  },
  {
    id: "din_capturas",
    descripcion: "Capturas",
    min: 2,
    contar: (els) => els.filter((e) => e.tipoRequisito === "captura").length,
    visible: (ej) => ej === "Dinámico",
  },
  // Combinado
  {
    id: "comb_estaticos",
    descripcion: "Posiciones estáticas",
    min: 3,
    contar: (els) => els.filter((e) => e.tipoRequisito === "estatico" || e.tipoRequisito === "pino_libre").length,
    visible: (ej) => ej === "Combinado",
  },
  {
    id: "comb_dinamicos",
    descripcion: "Elementos dinámicos",
    min: 3,
    contar: (els) => els.filter((e) => e.tipoRequisito === "dinamico").length,
    visible: (ej) => ej === "Combinado",
  },
  {
    id: "comb_captura",
    descripcion: "Captura",
    min: 1,
    contar: (els) => els.filter((e) => e.tipoRequisito === "captura").length,
    visible: (ej) => ej === "Combinado",
  },
  {
    id: "comb_pino",
    descripcion: "Pino libre del ágil",
    min: 1,
    contar: (els) => els.filter((e) => e.tipoRequisito === "pino_libre").length,
    visible: (ej) => ej === "Combinado",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function crearSlots(): Elemento[] {
  return Array.from({ length: 9 }, (_, i) => ({
    id: `slot-${i + 1}`,
    numero: i + 1,
    tipoRequisito: null,
    posBase: "",
    posTop: "",
    rotacion: "",
    valor: 0,
    penalizacion: 0,
  }));
}

function estaVacio(el: Elemento): boolean {
  return !el.tipoRequisito && !el.posBase && !el.posTop && el.valor === 0;
}

function etiquetaElemento(el: Elemento): string {
  const tipo = el.tipoRequisito ?? "";
  const labels: Record<string, string> = {
    estatico: "Estático",
    pino_libre: "Pino libre",
    dinamico: "Dinámico",
    captura: "Captura",
    piramide: "Pirámide",
  };
  const partes: string[] = [];
  if (tipo) partes.push(labels[tipo] ?? tipo);
  if (el.posBase) partes.push(`Base ${el.posBase}`);
  if (el.posTop) partes.push(`Top ${el.posTop}`);
  if (el.rotacion) partes.push(el.rotacion);
  return partes.join(" · ") || "Elemento";
}

const TIPO_COLOR: Record<TipoRequisito, { bg: string; text: string; dot: string }> = {
  estatico:   { bg: "bg-indigo-50",  text: "text-indigo-700",  dot: "bg-indigo-400" },
  pino_libre: { bg: "bg-violet-50",  text: "text-violet-700",  dot: "bg-violet-400" },
  dinamico:   { bg: "bg-orange-50",  text: "text-orange-700",  dot: "bg-orange-400" },
  captura:    { bg: "bg-cyan-50",    text: "text-cyan-700",    dot: "bg-cyan-400" },
  piramide:   { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400" },
};

const INPUT_CLS =
  "w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-300 transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 bg-white";

// ─── SVG Icons por tipo ───────────────────────────────────────────────────────

function IconEstatico({ cls }: { cls?: string }) {
  return (
    <svg viewBox="0 0 40 48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={cls}>
      {/* Base: figura de pie, brazos arriba */}
      <circle cx="20" cy="40" r="4" strokeWidth="2" />
      <line x1="20" y1="36" x2="20" y2="26" strokeWidth="2" />
      <line x1="20" y1="30" x2="12" y2="22" strokeWidth="2" />
      <line x1="20" y1="30" x2="28" y2="22" strokeWidth="2" />
      {/* Top: figura encima */}
      <circle cx="20" cy="8" r="4" strokeWidth="2" />
      <line x1="20" y1="12" x2="20" y2="22" strokeWidth="2" />
      <line x1="20" y1="16" x2="14" y2="20" strokeWidth="2" />
      <line x1="20" y1="16" x2="26" y2="20" strokeWidth="2" />
    </svg>
  );
}

function IconDinamico({ cls }: { cls?: string }) {
  return (
    <svg viewBox="0 0 48 40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={cls}>
      {/* Portor */}
      <circle cx="8" cy="32" r="3.5" strokeWidth="2" />
      <line x1="8" y1="28" x2="8" y2="20" strokeWidth="2" />
      <line x1="8" y1="24" x2="3" y2="18" strokeWidth="2" />
      <line x1="8" y1="24" x2="13" y2="18" strokeWidth="2" />
      {/* Trayectoria */}
      <path d="M 13 18 Q 24 2 35 18" strokeWidth="1.5" strokeDasharray="3 2" />
      {/* Ágil en vuelo */}
      <circle cx="24" cy="8" r="3.5" strokeWidth="2" />
      <line x1="24" y1="11" x2="24" y2="18" strokeWidth="2" />
      <line x1="18" y1="14" x2="30" y2="14" strokeWidth="2" />
      {/* Receptor */}
      <circle cx="40" cy="32" r="3.5" strokeWidth="2" />
      <line x1="40" y1="28" x2="40" y2="20" strokeWidth="2" />
      <line x1="40" y1="24" x2="35" y2="18" strokeWidth="2" />
      <line x1="40" y1="24" x2="45" y2="18" strokeWidth="2" />
    </svg>
  );
}

function IconPinoLibre({ cls }: { cls?: string }) {
  return (
    <svg viewBox="0 0 40 48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={cls}>
      {/* Figura invertida */}
      <circle cx="20" cy="8" r="4" strokeWidth="2" />
      <line x1="20" y1="12" x2="20" y2="26" strokeWidth="2" />
      <line x1="20" y1="18" x2="13" y2="22" strokeWidth="2" />
      <line x1="20" y1="18" x2="27" y2="22" strokeWidth="2" />
      {/* Piernas arriba */}
      <line x1="20" y1="26" x2="14" y2="36" strokeWidth="2" />
      <line x1="20" y1="26" x2="26" y2="36" strokeWidth="2" />
      {/* Manos en el suelo */}
      <line x1="13" y1="22" x2="10" y2="28" strokeWidth="2" />
      <line x1="27" y1="22" x2="30" y2="28" strokeWidth="2" />
      <line x1="8" y1="29" x2="14" y2="29" strokeWidth="1.5" />
      <line x1="28" y1="29" x2="34" y2="29" strokeWidth="1.5" />
    </svg>
  );
}

function IconCaptura({ cls }: { cls?: string }) {
  return (
    <svg viewBox="0 0 48 44" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={cls}>
      {/* Ágil cayendo */}
      <circle cx="24" cy="8" r="3.5" strokeWidth="2" />
      <line x1="24" y1="11" x2="24" y2="21" strokeWidth="2" />
      <line x1="18" y1="15" x2="30" y2="15" strokeWidth="2" />
      {/* Flecha bajando */}
      <line x1="24" y1="21" x2="24" y2="29" strokeWidth="1.5" strokeDasharray="2 2" />
      <polyline points="21,27 24,31 27,27" strokeWidth="1.5" />
      {/* Receptor de pie */}
      <circle cx="24" cy="38" r="3.5" strokeWidth="2" />
      <line x1="24" y1="34" x2="24" y2="24" strokeWidth="2" />
      <line x1="16" y1="30" x2="32" y2="30" strokeWidth="2" />
    </svg>
  );
}

function IconPiramide({ cls }: { cls?: string }) {
  return (
    <svg viewBox="0 0 56 44" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={cls}>
      {/* Top */}
      <circle cx="28" cy="8" r="3.5" strokeWidth="2" />
      {/* Medios */}
      <circle cx="14" cy="24" r="3.5" strokeWidth="2" />
      <circle cx="42" cy="24" r="3.5" strokeWidth="2" />
      {/* Bases */}
      <circle cx="8"  cy="38" r="3.5" strokeWidth="2" />
      <circle cx="28" cy="38" r="3.5" strokeWidth="2" />
      <circle cx="48" cy="38" r="3.5" strokeWidth="2" />
      {/* Líneas de conexión */}
      <line x1="14" y1="20" x2="26" y2="11" strokeWidth="1.5" />
      <line x1="42" y1="20" x2="30" y2="11" strokeWidth="1.5" />
      <line x1="8"  y1="34" x2="12" y2="27" strokeWidth="1.5" />
      <line x1="28" y1="34" x2="16" y2="27" strokeWidth="1.5" />
      <line x1="28" y1="34" x2="40" y2="27" strokeWidth="1.5" />
      <line x1="48" y1="34" x2="44" y2="27" strokeWidth="1.5" />
    </svg>
  );
}

// ─── Schematic preview en el modal ───────────────────────────────────────────

function ElementoSchematic({ borrador }: { borrador: BorradorElemento }) {
  const { tipoRequisito, posBase, posTop, rotacion } = borrador;

  if (!tipoRequisito) {
    return (
      <div className="flex h-full items-center justify-center text-slate-300">
        <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      </div>
    );
  }

  const iconProps = { cls: "w-20 h-20 text-slate-700" };

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      {tipoRequisito === "estatico"   && <IconEstatico   {...iconProps} />}
      {tipoRequisito === "pino_libre" && <IconPinoLibre  {...iconProps} />}
      {tipoRequisito === "dinamico"   && <IconDinamico   {...iconProps} />}
      {tipoRequisito === "captura"    && <IconCaptura    {...iconProps} />}
      {tipoRequisito === "piramide"   && <IconPiramide   {...iconProps} />}
      <div className="text-center text-xs text-slate-500 space-y-0.5">
        {posBase && <p>Base: <span className="font-semibold text-slate-700">{posBase}</span></p>}
        {posTop  && <p>Ágil: <span className="font-semibold text-slate-700">{posTop}</span></p>}
        {rotacion && <p>Giro: <span className="font-semibold text-slate-700">{rotacion}</span></p>}
      </div>
    </div>
  );
}

// ─── SlotCard ─────────────────────────────────────────────────────────────────

interface SlotCardProps {
  elemento: Elemento;
  onEditar: () => void;
  onBorrar: () => void;
}

function SlotCard({ elemento, onEditar, onBorrar }: SlotCardProps) {
  const vacio = estaVacio(elemento);
  const num = String(elemento.numero).padStart(2, "0");

  if (vacio) {
    return (
      <button
        type="button"
        onClick={onEditar}
        className="group flex min-h-[130px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 bg-white transition hover:border-slate-400 hover:bg-slate-50"
      >
        <span className="text-xs font-semibold tracking-[0.03em] text-slate-300 transition group-hover:text-slate-400">
          {num}
        </span>
        <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-slate-300 transition group-hover:border-slate-500 group-hover:text-slate-500">
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
        </span>
        <span className="text-xs text-slate-400 transition group-hover:text-slate-600">Añadir</span>
      </button>
    );
  }

  const colors = elemento.tipoRequisito ? TIPO_COLOR[elemento.tipoRequisito] : null;

  return (
    <div className="surface-card group relative flex min-h-[150px] flex-col justify-between p-4 transition-colors hover:border-emerald-200">
      <div className="absolute right-2 top-2 flex gap-1">
        <button type="button" onClick={(e) => { e.stopPropagation(); onEditar(); }} aria-label="Editar elemento"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onBorrar(); }} aria-label="Borrar elemento"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-500">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <span className="text-xs font-semibold tracking-[0.03em] text-slate-300">{num}</span>

      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-2xl font-semibold tabular-nums leading-none text-slate-950">{elemento.valor}</span>
        <span className="text-xs font-medium text-slate-600">DV</span>
      </div>

      {colors && elemento.tipoRequisito && (
        <span className={`mt-1.5 inline-flex w-fit items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold ${colors.bg} ${colors.text}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${colors.dot}`} />
          {etiquetaElemento(elemento).split(" · ")[0]}
        </span>
      )}

      <div className="mt-1 flex flex-wrap gap-1">
        {elemento.posBase && (
          <span className="rounded bg-slate-100 px-1 py-0.5 text-xs font-semibold text-slate-500">↓{elemento.posBase}</span>
        )}
        {elemento.posTop && (
          <span className="rounded bg-indigo-50 px-1 py-0.5 text-xs font-semibold text-indigo-600">↑{elemento.posTop}</span>
        )}
        {elemento.rotacion && (
          <span className="rounded bg-orange-50 px-1 py-0.5 text-xs font-semibold text-orange-600">↻{elemento.rotacion}</span>
        )}
      </div>

      {elemento.penalizacion > 0 && (
        <span className="mt-1.5 inline-flex w-fit items-center gap-0.5 rounded bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-500">
          -{elemento.penalizacion.toFixed(1)}
        </span>
      )}
    </div>
  );
}

// ─── Modal de edición ─────────────────────────────────────────────────────────

const TIPOS_CONFIG: {
  id: TipoRequisito;
  label: string;
  sub: string;
  Icon: (props: { cls?: string }) => React.JSX.Element;
  color: string;
  activeColor: string;
}[] = [
  { id: "estatico",   label: "Estático",   sub: "Posición ≥3s",    Icon: IconEstatico,   color: "hover:border-indigo-300 hover:bg-indigo-50",  activeColor: "border-indigo-400 bg-indigo-50" },
  { id: "pino_libre", label: "Pino libre", sub: "Ágil sin ayuda",  Icon: IconPinoLibre,  color: "hover:border-violet-300 hover:bg-violet-50",  activeColor: "border-violet-400 bg-violet-50" },
  { id: "dinamico",   label: "Dinámico",   sub: "Con fase vuelo",  Icon: IconDinamico,   color: "hover:border-orange-300 hover:bg-orange-50",  activeColor: "border-orange-400 bg-orange-50" },
  { id: "captura",    label: "Captura",    sub: "Recepción ágil",  Icon: IconCaptura,    color: "hover:border-cyan-300 hover:bg-cyan-50",      activeColor: "border-cyan-400 bg-cyan-50" },
  { id: "piramide",   label: "Pirámide",   sub: "Solo grupos",     Icon: IconPiramide,   color: "hover:border-emerald-300 hover:bg-emerald-50", activeColor: "border-emerald-400 bg-emerald-50" },
];

interface ModalEditarProps {
  numero: number;
  borrador: BorradorElemento;
  onChange: <K extends keyof BorradorElemento>(campo: K, valor: BorradorElemento[K]) => void;
  onGuardar: () => void;
  onCerrar: () => void;
}

function ModalEditar({ numero, borrador, onChange, onGuardar, onCerrar }: ModalEditarProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    document.addEventListener("keydown", fn);
    return () => document.removeEventListener("keydown", fn);
  }, [onCerrar]);

  const esDinamico = borrador.tipoRequisito === "dinamico" || borrador.tipoRequisito === "captura";
  const puedeGuardar = !!borrador.tipoRequisito;

  return (
    <PortalCapa>
    <div
      ref={overlayRef}
      className="modal-backdrop fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-3 sm:p-5"
      onClick={(e) => { if (e.target === overlayRef.current) onCerrar(); }}
      role="dialog"
      aria-modal="true"
      aria-label={`Editar elemento ${numero}`}
    >
      <div className="glass-panel my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto overscroll-contain rounded-[24px] p-5 ring-1 ring-slate-900/5 sm:max-h-[calc(100dvh-2.5rem)] sm:rounded-[28px] sm:p-6">
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-600">
              Elemento {String(numero).padStart(2, "0")}
            </p>
            <h2 className="mt-0.5 text-xl font-semibold text-slate-950">
              {borrador.tipoRequisito ? etiquetaElemento({ ...borrador, id: "", numero }) : "Selecciona el tipo"}
            </h2>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="-mr-1 -mt-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_140px]">
          {/* Columna izquierda: selección + campos */}
          <div className="space-y-4">
            {/* Selector de tipo visual */}
            <div>
              <p className="mb-2 text-xs font-medium text-slate-600">Tipo de elemento</p>
              <div className="grid grid-cols-2 gap-1.5 min-[430px]:grid-cols-3 sm:grid-cols-5">
                {TIPOS_CONFIG.map((t) => {
                  const activo = borrador.tipoRequisito === t.id;
                  return (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => onChange("tipoRequisito", t.id)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-2 transition ${
                        activo ? t.activeColor : `border-slate-200 bg-white ${t.color}`
                      }`}
                    >
                      <t.Icon cls="h-8 w-8" />
                      <span className="text-xs font-semibold leading-tight text-slate-700">{t.label}</span>
                      <span className="text-xs leading-tight text-slate-500">{t.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Posición Base + Top */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Posición Base (portor)
                </label>
                <select
                  value={borrador.posBase}
                  onChange={(e) => onChange("posBase", e.target.value)}
                  className={INPUT_CLS}
                >
                  <option value="">— Seleccionar —</option>
                  {POSICIONES_BASE.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Posición Ágil (top)
                </label>
                <select
                  value={borrador.posTop}
                  onChange={(e) => onChange("posTop", e.target.value)}
                  className={INPUT_CLS}
                >
                  <option value="">— Seleccionar —</option>
                  {POSICIONES_TOP.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Giro (solo dinámicos/capturas) */}
            {esDinamico && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Giro / Rotación
                </label>
                <select
                  value={borrador.rotacion}
                  onChange={(e) => onChange("rotacion", e.target.value)}
                  className={INPUT_CLS}
                >
                  {ROTACIONES.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Valor DV */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Valor (DV)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={borrador.valor === 0 ? "" : borrador.valor}
                onChange={(e) => onChange("valor", parseFloat(e.target.value) || 0)}
                placeholder="Consultar Tablas de Dificultad"
                className={INPUT_CLS}
              />
            </div>
          </div>

          {/* Columna derecha: schematic */}
          <div className="flex flex-col gap-3">
            <p className="text-xs font-medium text-slate-600">Vista previa</p>
            <div className="flex flex-1 items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-4">
              <ElementoSchematic borrador={borrador} />
            </div>
          </div>
        </div>

        {/* Acciones */}
        <div className="mt-5 flex gap-2.5">
          <button type="button" onClick={onCerrar}
            className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 active:scale-95">
            Cancelar
          </button>
          <button
            type="button"
            onClick={onGuardar}
            disabled={!puedeGuardar}
            className="flex-1 rounded-xl bg-slate-950 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
            Guardar elemento
          </button>
        </div>
      </div>
    </div>
    </PortalCapa>
  );
}

// ─── Panel de resumen ─────────────────────────────────────────────────────────

interface ResumenPanelProps {
  elementos: Elemento[];
  ejercicio: Ejercicio;
  categoriaId: string;
  esGrupo: boolean;
}

function ResumenPanel({ elementos, ejercicio, categoriaId, esGrupo }: ResumenPanelProps) {
  const completados = elementos.filter((e) => !estaVacio(e));
  const dvTotal    = completados.reduce((s, e) => s + e.valor, 0);
  const penTotal   = completados.reduce((s, e) => s + e.penalizacion, 0);
  const limite     = DV_LIMITES[categoriaId]?.[ejercicio] ?? null;
  const dvEfectivo = limite !== null ? Math.min(dvTotal, limite) : dvTotal;
  const excede     = limite !== null && dvTotal > limite;
  const dScore     = Math.max(0, dvEfectivo - penTotal);
  const porcentaje = limite ? Math.min(100, (dvTotal / limite) * 100) : 0;

  const reqsActivos = REQUISITOS_MINIMOS.filter((r) => r.visible(ejercicio, esGrupo));
  const faltan = reqsActivos.filter((r) => {
    const actual = r.contar(completados);
    return actual < r.min;
  });

  return (
    <div className="space-y-3 lg:sticky lg:top-6">
      {/* Tarjeta principal */}
      <div className="surface-card p-5">
        <p className="text-xs font-medium text-slate-600">Resumen</p>

        <div className="mt-4 space-y-4">
          {/* Elementos mínimos requeridos */}
          {reqsActivos.length > 0 && (
            <div>
              <p className="text-xs text-slate-400">Elementos mínimos</p>
              <ul className="mt-2 space-y-1.5">
                {reqsActivos.map((r) => {
                  const actual = r.contar(completados);
                  const cumplido = actual >= r.min;
                  const faltanN = Math.max(0, r.min - actual);
                  return (
                    <li key={r.id} className="flex items-center gap-2 text-xs">
                      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold ${
                        cumplido
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-600"
                      }`}>
                        {cumplido ? "✓" : faltanN}
                      </span>
                      <span className={cumplido ? "text-slate-500" : "font-medium text-slate-900"}>
                        {r.descripcion}
                        {!cumplido && (
                          <span className="ml-1 font-normal text-red-500">
                            ({actual}/{r.min})
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="h-px bg-slate-100" />

          {/* DV Total */}
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-400">DV Total</p>
              {excede && (
                <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">
                  Límite: {limite}
                </span>
              )}
            </div>
            <p className={`mt-0.5 text-3xl font-semibold tabular-nums ${excede ? "text-red-500" : "text-slate-950"}`}>
              {dvTotal}
            </p>
            {excede && (
              <p className="mt-0.5 text-xs text-slate-500">
                Efectivo: {dvEfectivo} · +{dvTotal - limite!} penalizable
              </p>
            )}
          </div>

          {penTotal > 0 && (
            <>
              <div className="h-px bg-slate-100" />
              <div>
                <p className="text-xs text-slate-400">Penalizaciones</p>
                <p className="mt-0.5 text-2xl font-semibold tabular-nums text-red-500">-{penTotal.toFixed(1)}</p>
              </div>
            </>
          )}

          <div className="h-px bg-slate-100" />

          {/* D-Score */}
          <div className="rounded-xl bg-slate-950 p-3.5">
            <p className="text-xs font-medium text-slate-600">D-Score estimado</p>
            <p className="mt-1 text-4xl font-semibold tabular-nums text-white">{dScore.toFixed(1)}</p>
          </div>
        </div>
      </div>

      {/* Barra DV + anotaciones */}
      {limite && (
        <div className="surface-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-600">DV utilizado</p>
            <p className="text-xs font-semibold text-slate-950">
              {dvTotal}<span className="font-normal text-slate-400"> / {limite}</span>
            </p>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                excede ? "bg-red-400" : porcentaje > 85 ? "bg-amber-400" : "bg-emerald-400"
              }`}
              style={{ width: `${porcentaje}%` }}
            />
          </div>
          {excede && (
            <p className="mt-1.5 text-xs font-semibold text-red-500">
              +{dvTotal - limite} sobre límite — penalización -1.0
            </p>
          )}

          {/* Anotaciones de requisitos que faltan */}
          {faltan.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
              <p className="text-xs font-medium text-slate-600">Pendiente</p>
              {faltan.map((r) => {
                const actual = r.contar(completados);
                const faltanN = r.min - actual;
                return (
                  <div key={r.id} className="flex items-start gap-1.5">
                    <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-red-100 text-[9px] font-semibold text-red-600">
                      {faltanN}
                    </span>
                    <span className="text-xs text-slate-600">
                      {faltanN > 1 ? `Faltan ${faltanN}` : "Falta 1"} {r.descripcion.toLowerCase()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Anotaciones cuando no hay barra (categorías sin límite FIG) */}
      {!limite && faltan.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <p className="text-xs font-semibold tracking-[0.03em] text-amber-700">Pendiente</p>
          <div className="mt-2 space-y-1.5">
            {faltan.map((r) => {
              const actual = r.contar(completados);
              const faltanN = r.min - actual;
              return (
                <div key={r.id} className="flex items-start gap-1.5">
                  <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-amber-200 text-[9px] font-semibold text-amber-800">
                    {faltanN}
                  </span>
                  <span className="text-xs text-amber-800">
                    {faltanN > 1 ? `Faltan ${faltanN}` : "Falta 1"} {r.descripcion.toLowerCase()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────

export interface GeneradorTarifaProps {
  conjuntoId: string;
  nombreConjunto: string;
  categoriaId: string;
  categoriaLabel: string;
  modalidadNombre: string;
  esGrupo?: boolean;
}

export function GeneradorTarifa({
  // conjuntoId se usará cuando se implemente la persistencia
  conjuntoId: _conjuntoId, // eslint-disable-line @typescript-eslint/no-unused-vars
  nombreConjunto,
  categoriaId,
  categoriaLabel,
  modalidadNombre,
  esGrupo = false,
}: GeneradorTarifaProps) {
  const [ejercicio, setEjercicio] = useState<Ejercicio>("Equilibrio");
  const [elementos, setElementos] = useState<Elemento[]>(crearSlots);
  const [modalIndice, setModalIndice] = useState<number | null>(null);
  const [borrador, setBorrador] = useState<BorradorElemento>(BORRADOR_VACIO);

  const cambiarEjercicio = useCallback(
    (nuevo: Ejercicio) => {
      if (nuevo === ejercicio) return;
      const hayDatos = elementos.some((e) => !estaVacio(e));
      if (hayDatos && !window.confirm(`¿Cambiar a ${nuevo}? Se perderán los elementos actuales.`)) return;
      setEjercicio(nuevo);
      setElementos(crearSlots());
    },
    [ejercicio, elementos],
  );

  const abrirModal = useCallback(
    (indice: number) => {
      const el = elementos[indice];
      setBorrador(
        estaVacio(el)
          ? BORRADOR_VACIO
          : { tipoRequisito: el.tipoRequisito, posBase: el.posBase, posTop: el.posTop, rotacion: el.rotacion, valor: el.valor, penalizacion: el.penalizacion },
      );
      setModalIndice(indice);
    },
    [elementos],
  );

  const cerrarModal = useCallback(() => { setModalIndice(null); setBorrador(BORRADOR_VACIO); }, []);

  const guardarElemento = useCallback(() => {
    if (modalIndice === null) return;
    setElementos((prev) =>
      prev.map((el) => (el.numero === modalIndice + 1 ? { ...el, ...borrador } : el)),
    );
    cerrarModal();
  }, [modalIndice, borrador, cerrarModal]);

  const borrarElemento = useCallback((indice: number) => {
    setElementos((prev) =>
      prev.map((el) => (el.numero === indice + 1 ? { ...el, ...BORRADOR_VACIO } : el)),
    );
  }, []);

  const onChange = useCallback(
    <K extends keyof BorradorElemento>(campo: K, valor: BorradorElemento[K]) => {
      setBorrador((prev) => ({ ...prev, [campo]: valor }));
    },
    [],
  );

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-600">
            {modalidadNombre} · {categoriaLabel}
          </p>
          <h1 className="page-title">{nombreConjunto}</h1>
        </div>
        <button
          type="button"
          onClick={() => alert("Exportación a Excel oficial — próximamente")}
          className="primary-action"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Exportar a Excel oficial
        </button>
      </div>

      {/* Selector de ejercicio */}
      <SegmentedControl value={ejercicio} onChange={cambiarEjercicio} ariaLabel="Ejercicio de la tarifa" options={EJERCICIOS.map(value => ({value, label: value}))} />

      {/* Layout principal */}
      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        <div className="grid grid-cols-1 gap-3 min-[460px]:grid-cols-2 xl:grid-cols-3">
          {elementos.map((el, i) => (
            <SlotCard key={el.id} elemento={el} onEditar={() => abrirModal(i)} onBorrar={() => borrarElemento(i)} />
          ))}
        </div>
        <ResumenPanel elementos={elementos} ejercicio={ejercicio} categoriaId={categoriaId} esGrupo={esGrupo} />
      </div>

      {modalIndice !== null && (
        <ModalEditar
          numero={modalIndice + 1}
          borrador={borrador}
          onChange={onChange}
          onGuardar={guardarElemento}
          onCerrar={cerrarModal}
        />
      )}
    </div>
  );
}
