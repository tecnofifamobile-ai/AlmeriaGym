"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function NavPendingBar() {
  const pathname = usePathname();
  const params = useSearchParams();
  const rutaActual = `${pathname}${params.size ? `?${params}` : ""}`;
  const [navegacion, setNavegacion] = useState<{ desde: string } | null>(null);
  // Una navegación por parámetros también termina la carga. Limpiar el estado
  // evita que reaparezca al volver con los botones del navegador.
  if (navegacion && navegacion.desde !== rutaActual) setNavegacion(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = e.target instanceof Element ? e.target.closest("a") : null;
      if (!anchor?.href) return;
      const url = new URL(anchor.href, window.location.origin);
      if (url.origin !== window.location.origin) return;
      if (anchor.hasAttribute("download") || anchor.target === "_blank") return;
      if (url.pathname === pathname && url.search === window.location.search) return;
      setNavegacion({ desde: rutaActual });
    }

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [pathname, rutaActual]);

  if (!navegacion || navegacion.desde !== rutaActual) return null;

  return (
    <div
      className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-slate-200"
      role="progressbar"
      aria-label="Cargando página"
    >
      <div className="h-full w-1/3 animate-[nav-progress_1s_ease-in-out_infinite] bg-slate-950" />
    </div>
  );
}
