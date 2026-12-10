"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ENLACES_NAV } from "@/components/layout/navLinks";
import { AppIcon } from "@/components/ui/AppIcon";
import { NavGlassIndicator } from "@/components/layout/NavGlassIndicator";
import {useAcceso} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';

export function AppNav() {
  const pathname = usePathname();
  const acceso=useAcceso();

  return (
    <nav className="relative isolate flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-3 lg:px-4" aria-label="Navegación principal">
      <NavGlassIndicator pathname={pathname} />
      {ENLACES_NAV.filter(item=>!item.permiso || puede(acceso,item.permiso)).map((item) => {
        const activo = item.href === "/dashboard"
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.label}
            aria-current={activo ? "page" : undefined}
            className={`relative flex min-h-12 shrink-0 items-center justify-center gap-3 overflow-hidden rounded-2xl px-3 text-[15px] font-medium transition-colors lg:justify-start lg:px-4 ${
              activo ? "text-emerald-800 font-semibold" : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-950"
            }`}
          >
            <AppIcon name={item.icon} className="relative z-10 h-5 w-5 shrink-0" strokeWidth={2.1} />
            <span className="relative z-10 hidden truncate lg:block">{item.label}</span>
            {activo ? <span className="absolute right-2 hidden h-1.5 w-1.5 rounded-full bg-emerald-600 lg:block" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
