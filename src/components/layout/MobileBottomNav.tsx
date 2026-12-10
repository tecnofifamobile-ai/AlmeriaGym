"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ENLACES_NAV } from "@/components/layout/navLinks";
import { AppIcon } from "@/components/ui/AppIcon";
import { NavGlassIndicator } from "@/components/layout/NavGlassIndicator";
import {useAcceso} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';

export function MobileBottomNav() {
  const pathname = usePathname();
  const acceso=useAcceso();
  const items = ENLACES_NAV.filter((item) => item.mobilePrimary && (!item.permiso || puede(acceso,item.permiso)));

  return (
    <nav className="mobile-bottom-nav md:hidden" style={{gridTemplateColumns:`repeat(${items.length},minmax(0,1fr))`}} aria-label="Navegación móvil principal">
      <NavGlassIndicator pathname={pathname} mobile />
      {items.map((item) => {
        const activo = item.href === "/dashboard"
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} aria-current={activo ? "page" : undefined} className={`mobile-bottom-link ${activo ? "is-active" : ""}`}>
            <span className="mobile-bottom-icon"><AppIcon name={item.icon} className="h-5 w-5" strokeWidth={2.15} /></span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
