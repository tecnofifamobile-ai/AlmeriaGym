"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { logoutAction } from "@/app/login/actions";
import { LogoClub } from "@/components/brand/LogoClub";
import { AppNav } from "@/components/layout/AppNav";
import { ENLACES_NAV } from "@/components/layout/navLinks";
import { NavPendingBar } from "@/components/layout/NavPendingBar";
import { AppIcon } from "@/components/ui/AppIcon";
import { useScrollLock } from "@/hooks/useScrollLock";
import {useAcceso,Puede} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';

export function AppHeader() {
  const acceso=useAcceso();
  const [masAbierto, setMasAbierto] = useState(false);
  useScrollLock(masAbierto);

  useEffect(() => {
    if (!masAbierto) return;
    const cerrarConEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMasAbierto(false);
    };
    const vistaMovil = window.matchMedia("(max-width: 767px)");
    const cerrarAlAmpliar = (event: MediaQueryListEvent) => {
      if (!event.matches) setMasAbierto(false);
    };
    vistaMovil.addEventListener("change", cerrarAlAmpliar);
    document.addEventListener("keydown", cerrarConEscape);
    return () => {
      vistaMovil.removeEventListener("change", cerrarAlAmpliar);
      document.removeEventListener("keydown", cerrarConEscape);
    };
  }, [masAbierto]);

  return (
    <>
      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-20 flex-col overflow-hidden border-r border-slate-200 bg-slate-50 text-[#071a33] md:flex lg:w-60">
        <Link href="/dashboard" className="sidebar-brand mx-3 mb-5 mt-4 flex h-16 shrink-0 items-center justify-center gap-3 rounded-2xl px-3 lg:mx-4 lg:justify-start lg:px-2">
          <LogoClub size="md" className="h-11 w-11" />
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-xs font-medium tracking-[0.03em] text-slate-600">CD Stella Maris</p>
            <p className="truncate text-lg font-bold tracking-[-0.03em]">AcroStella</p>
          </div>
        </Link>

        <p className="mb-2 hidden px-8 text-xs font-medium tracking-[0.03em] text-slate-600 lg:block">Navegación</p>
        <AppNav />

        <div className="mt-auto shrink-0 space-y-1.5 border-t border-slate-200 p-3 lg:p-4">
          <Puede permiso="configuracion.ver"><Link href="/configuracion" title="Configuración" className="flex min-h-12 items-center justify-center gap-3 rounded-2xl px-3 text-[15px] font-medium text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-950 lg:justify-start lg:px-4">
            <AppIcon name="settings" className="h-5 w-5" />
            <span className="hidden lg:block">Configuración</span>
          </Link></Puede>
          <form action={logoutAction}>
            <button type="submit" title="Cerrar sesión" className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-2xl px-3 text-[15px] font-medium text-slate-500 transition hover:bg-red-50 hover:text-red-700 lg:justify-start lg:px-4">
              <AppIcon name="logout" className="h-5 w-5" />
              <span className="hidden lg:block">Cerrar sesión</span>
            </button>
          </form>
        </div>
      </aside>

      <header className="app-mobile-header sticky top-0 z-50 border-b border-slate-200/80 bg-white md:hidden">
        <div className="flex h-16 items-center justify-between px-4">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
            <LogoClub size="sm" className="h-9 w-9" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium tracking-[0.03em] text-slate-600">CD Stella Maris</p>
              <p className="truncate text-base font-bold leading-tight tracking-tight text-[#071a33]">AcroStella</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMasAbierto((abierto) => !abierto)}
            aria-expanded={masAbierto}
            aria-controls="menu-movil-mas"
            className={`secondary-action flex min-h-11 items-center gap-2 px-3 text-[15px] font-medium ${masAbierto ? "text-emerald-700" : "text-slate-700"}`}
          >
            <AppIcon name={masAbierto ? "menu" : "more"} className="h-5 w-5" />
            Más
          </button>
        </div>
        <NavPendingBar />
      </header>

      {masAbierto ? (
        <div id="menu-movil-mas" className="mobile-more-panel fixed inset-0 z-40 bg-slate-950/30 md:hidden" onClick={() => setMasAbierto(false)}>
          <div className="mobile-more-sheet animate-panel-in ml-auto h-full w-[min(88vw,360px)] overflow-y-auto overscroll-contain border-l border-slate-200 p-5 pb-24" onClick={(event) => event.stopPropagation()}>
            <div className="mb-5">
              <p className="text-xs font-semibold tracking-[0.03em] text-emerald-700">Más herramientas</p>
              <p className="mt-1 text-sm text-slate-500">Gestión del club</p>
            </div>
            <nav className="space-y-2" aria-label="Más secciones">
              {ENLACES_NAV.filter((item) => !item.mobilePrimary && (!item.permiso || puede(acceso,item.permiso))).map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setMasAbierto(false)} className="settings-link flex min-h-12 items-center gap-3 rounded-2xl border px-4 font-semibold text-slate-700">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#071a33]"><AppIcon name={item.icon} className="h-5 w-5" /></span>
                  {item.label}
                  <AppIcon name="chevron-right" className="ml-auto h-4 w-4 text-slate-500" />
                </Link>
              ))}
              <Puede permiso="configuracion.ver"><Link href="/configuracion" onClick={() => setMasAbierto(false)} className="settings-link flex min-h-12 items-center gap-3 rounded-2xl border px-4 font-semibold text-slate-700">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#071a33]"><AppIcon name="settings" className="h-5 w-5" /></span>
                Configuración
                <AppIcon name="chevron-right" className="ml-auto h-4 w-4 text-slate-500" />
              </Link></Puede>
            </nav>
            <form action={logoutAction} className="mt-6 border-t border-slate-200 pt-5">
              <button type="submit" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-red-50 font-semibold text-red-700">
                <AppIcon name="logout" className="h-5 w-5" /> Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
