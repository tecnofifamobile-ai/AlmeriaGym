"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "@/hooks/useScrollLock";

const suscribirMontaje = () => () => undefined;
const obtenerMontajeCliente = () => true;
const obtenerMontajeServidor = () => false;

export function PortalCapa({ children }: { children: React.ReactNode }) {
  const montado = useSyncExternalStore(
    suscribirMontaje,
    obtenerMontajeCliente,
    obtenerMontajeServidor,
  );

  useScrollLock();

  if (!montado) return null;
  return createPortal(children, document.body);
}
