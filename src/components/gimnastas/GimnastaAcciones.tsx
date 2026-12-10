"use client";
import {Puede,useAcceso} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';


import Link from "next/link";
import type { Route } from "next";
import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { origenExpediente } from "@/lib/expediente";
import styles from "./GimnastaAcciones.module.css";
import { FloatingActionMenu } from "@/components/ui/FloatingActionMenu";

import { desactivarGimnastaAction, eliminarGimnastaAction } from "@/app/(app)/gimnastas/actions";

interface Props {
  id: string;
  nombre: string;
  apellidos: string;
  activo: boolean;
  compacto?: boolean;
}

export function GimnastaAcciones({ id, nombre, apellidos, activo, compacto = false }: Props) {
  const acceso=useAcceso();
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams();
  const origen = encodeURIComponent(origenExpediente(`${pathname}${query.size ? `?${query}` : ""}`));
  const [pending, startTransition] = useTransition();
  const nombreCompleto = `${nombre} ${apellidos}`;

  function handleDesactivar() {
    if (!confirm(`¿Desactivar a ${nombreCompleto}?`)) return;
    startTransition(async () => {
      const res = await desactivarGimnastaAction(id);
      if (res.error) alert(res.error);
    });
  }

  function handleEliminar() {
    if (
      !confirm(
        `¿Eliminar definitivamente a ${nombreCompleto}? También se eliminarán sus anotaciones y revisiones del expediente. Esta acción no se puede deshacer.`,
      )
    )
      return;
    startTransition(async () => {
      const res = await eliminarGimnastaAction(id);
      if (res.error) alert(res.error);
    });
  }

  // La regla local mantiene iguales el enlace y los botones incluso cuando
  // el dispositivo aplica el minimo global para controles tactiles.
  const btn = styles.action;
  const hrefFicha = `/gimnastas/${id}?origen=${origen}` as Route;
  const precargarFicha = () => router.prefetch(hrefFicha);

  if (compacto) {
    const icono = (path: string) => (
      <svg className="h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d={path} />
      </svg>
    );
    return (
      <FloatingActionMenu
        label={`Acciones de ${nombreCompleto}`}
        disabled={pending}
        onOpen={precargarFicha}
        items={[
          { id: "ficha", label: "Ver expediente", href: hrefFicha, disabled:!puede(acceso,'expedientes.ver'),
            icon: icono("M12 8h.01M11 12h1v4h1M21 12a9 9 0 11-18 0 9 9 0 0118 0") },
          { id: "archivar", label: "Archivar", tone: "archive", disabled: !activo || pending || !puede(acceso,'gimnastas.archivar'), onSelect: handleDesactivar,
            icon: icono("M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-1 4h-4") },
          { id: "eliminar", label: "Eliminar", tone: "danger", disabled: pending || !puede(acceso,'gimnastas.eliminar'), onSelect: handleEliminar,
            icon: icono("M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1 1h-4a1 1 0 00-1 1v3M4 7h16") },
        ]}
      />
    );
  }

  return (
    <div className={`flex shrink-0 items-center ${compacto ? "gap-1" : "gap-1.5"}`}>
      <Puede permiso="expedientes.ver"><Link
        href={hrefFicha}
        prefetch={false}
        onMouseEnter={precargarFicha}
        onFocus={precargarFicha}
        onTouchStart={precargarFicha}
        title="Ver expediente"
        aria-label="Ver expediente del gimnasta"
        className={`secondary-action flex ${btn} ${styles.edit} cursor-pointer items-center justify-center rounded-full border border-slate-300 text-slate-600 transition`}
      >
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8h.01M11 12h1v4h1M21 12a9 9 0 11-18 0 9 9 0 0118 0" />
        </svg>
      </Link></Puede>
      {activo && (
        <Puede permiso="gimnastas.archivar"><button
          type="button"
          onClick={handleDesactivar}
          disabled={pending}
          title="Desactivar"
          aria-label="Desactivar gimnasta"
          className={`secondary-action flex ${btn} ${styles.archive} cursor-pointer items-center justify-center rounded-full border border-slate-200 text-slate-500 transition disabled:opacity-50`}
        >
          <svg className="h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-1 4h-4" />
          </svg>
        </button></Puede>
      )}
      <Puede permiso="gimnastas.eliminar"><button
        type="button"
        onClick={handleEliminar}
        disabled={pending}
        title="Eliminar"
        aria-label="Eliminar gimnasta"
        className={`secondary-action flex ${btn} ${styles.delete} cursor-pointer items-center justify-center rounded-full border border-slate-200 text-slate-500 transition disabled:opacity-50`}
      >
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button></Puede>
    </div>
  );
}
