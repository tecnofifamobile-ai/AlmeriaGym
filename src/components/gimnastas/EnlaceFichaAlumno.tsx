"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { origenExpediente } from "@/lib/expediente";
import {useAcceso} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';

export function EnlaceFichaAlumno({
  id,
  children,
  className = "",
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const acceso=useAcceso();
  const params = useSearchParams();
  const desdeFicha = /^\/gimnastas\/[^/]+/.test(pathname) && pathname !== "/gimnastas/nuevo";
  const origen = origenExpediente(
    desdeFicha ? params.get("origen") : `${pathname}${params.size ? `?${params}` : ""}`,
  );
  if(!puede(acceso,'expedientes.ver')) return <span className={className}>{children}</span>;
  return (
    <Link
      href={`/gimnastas/${id}?origen=${encodeURIComponent(origen)}` as Route}
      prefetch={false}
      className={`rounded-sm underline-offset-4 hover:text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600 ${className}`}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (desdeFicha) return;
        try {
          sessionStorage.setItem(
            "expediente-retorno",
            JSON.stringify({ ruta: origen, scroll: window.scrollY }),
          );
        } catch {
          /* Storage opcional. */
        }
      }}
    >
      {children}
    </Link>
  );
}

export function VolverExpediente({ origen }: { origen: string }) {
  return (
    <Link
      href={origen as Route}
      scroll={false}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700"
    >
      ← Volver
    </Link>
  );
}

// Se monta en el listado para recuperar su posición después de consultar una ficha.
export function RestaurarScrollExpediente() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/gimnastas/") && pathname !== "/gimnastas/nuevo")
      return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const valor = sessionStorage.getItem("expediente-retorno");
      if (!valor) return;
      const dato = JSON.parse(valor) as { ruta: string; scroll: number };
      if (
        dato.ruta !== `${window.location.pathname}${window.location.search}` ||
        !Number.isFinite(dato.scroll)
      )
        return;
      let intentos = 0;
      const restaurar = () => {
        window.scrollTo({ top: Math.max(0, dato.scroll), behavior: "instant" });
        if (Math.abs(window.scrollY - dato.scroll) < 2 || ++intentos >= 20)
          sessionStorage.removeItem("expediente-retorno");
        else timer = setTimeout(restaurar, 100);
      };
      timer = setTimeout(restaurar, 100);
    } catch {
      /* El retorno funciona también sin almacenamiento. */
    }
    return () => clearTimeout(timer);
  }, [pathname]);
  return null;
}
