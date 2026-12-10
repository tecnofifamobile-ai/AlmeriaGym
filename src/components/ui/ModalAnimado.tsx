"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "@/hooks/useScrollLock";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  children: React.ReactNode;
  etiqueta?: string;
  tamano?: "sm" | "md" | "lg";
}

const MAX_ANCHO = {
  sm: "max-w-md",
  md: "max-w-xl md:max-w-2xl",
  lg: "max-w-2xl md:max-w-3xl",
} as const;

const suscribirMontaje = () => () => undefined;
const obtenerMontajeCliente = () => true;
const obtenerMontajeServidor = () => false;

export function ModalAnimado({
  abierto,
  onCerrar,
  children,
  etiqueta = "Diálogo",
  tamano = "md",
}: Props) {
  const montado = useSyncExternalStore(
    suscribirMontaje,
    obtenerMontajeCliente,
    obtenerMontajeServidor,
  );
  const dialogoRef = useRef<HTMLDivElement>(null);
  useScrollLock(abierto);

  const handleEscape = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    },
    [onCerrar],
  );

  useEffect(() => {
    if (!abierto) return;
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [abierto, handleEscape]);

  useEffect(() => {
    if (!abierto || !montado) return;
    const focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => dialogoRef.current?.focus({ preventScroll: true }));
    return () => {
      window.cancelAnimationFrame(frame);
      if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
    };
  }, [abierto, montado]);

  if (!abierto || !montado) return null;

  return createPortal(
    <div
      className="modal-backdrop animate-modal-overlay fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={etiqueta}
      onClick={onCerrar}
    >
      <div
        ref={dialogoRef}
        tabIndex={-1}
        className={`modal-dialog animate-modal-dialog min-h-0 w-full overflow-y-auto overscroll-contain rounded-[24px] bg-white shadow-[0_32px_100px_rgba(7,26,51,0.38)] outline-none sm:rounded-[28px] ${MAX_ANCHO[tamano]}`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          const dialogo = dialogoRef.current;
          if (!dialogo) return;
          const controles = [...dialogo.querySelectorAll<HTMLElement>(
            'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
          )].filter((control) => control.getClientRects().length > 0);
          const primero = controles[0];
          const ultimo = controles.at(-1);
          if (!primero || !ultimo) { e.preventDefault(); dialogo.focus(); return; }
          if (e.shiftKey && (document.activeElement === primero || document.activeElement === dialogo)) {
            e.preventDefault(); ultimo.focus();
          } else if (!e.shiftKey && (document.activeElement === ultimo || document.activeElement === dialogo)) {
            e.preventDefault(); primero.focus();
          }
        }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
