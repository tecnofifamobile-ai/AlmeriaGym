"use client";

import { useEffect } from "react";

let bloqueos = 0;
let restaurar: (() => void) | undefined;

// iOS permite desplazar el documento con overflow:hidden. Fijarlo conserva
// la posición y evita que aparezca el fondo vacío al arrastrar un diálogo.
export function useScrollLock(activo = true) {
  useEffect(() => {
    if (!activo) return;
    if (bloqueos === 0) {
      const body = document.body;
      const html = document.documentElement;
      const x = window.scrollX;
      const y = window.scrollY;
      const propiedades = ["position", "top", "left", "right", "width", "overflow", "paddingRight"] as const;
      const anteriores = propiedades.map(propiedad => body.style[propiedad]);
      const overflow = html.style.overflow;
      const anchoBarra = window.innerWidth - html.clientWidth;
      const padding = parseFloat(getComputedStyle(body).paddingRight) || 0;
      Object.assign(body.style, {
        position: "fixed", top: `-${y}px`, left: `-${x}px`, right: "0",
        width: "100%", overflow: "hidden", paddingRight: `${padding + anchoBarra}px`,
      });
      html.style.overflow = "hidden";
      restaurar = () => {
        propiedades.forEach((propiedad, indice) => { body.style[propiedad] = anteriores[indice]; });
        html.style.overflow = overflow;
        window.scrollTo({ left: x, top: y, behavior: "instant" });
      };
    }
    bloqueos++;
    return () => {
      bloqueos--;
      if (bloqueos === 0) {
        restaurar?.();
        restaurar = undefined;
      }
    };
  }, [activo]);
}
