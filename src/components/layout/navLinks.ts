import type { AppIconName } from "@/components/ui/AppIcon";
import type { Route } from "next";
import type {Permiso} from '@/lib/autorizacion/permisos';

export interface EnlaceNavegacion {
  href: Route;
  label: string;
  icon: AppIconName;
  mobilePrimary?: boolean;
  permiso?: Permiso;
}

export const ENLACES_NAV: readonly EnlaceNavegacion[] = [
  { href: "/dashboard", label: "Inicio", icon: "home", mobilePrimary: true },
  { href: "/gimnastas", label: "Gimnastas", icon: "users", mobilePrimary: true, permiso:'gimnastas.ver' },
  { href: "/grupos", label: "Grupos", icon: "groups", mobilePrimary: true, permiso:'grupos.ver' },
  { href: "/conjuntos", label: "Conjuntos", icon: "layers", mobilePrimary: true, permiso:'conjuntos.ver' },
  { href: "/asistencia", label: "Asistencia", icon: "clipboard", mobilePrimary: true, permiso:'asistencia.ver' },
  { href: "/competiciones", label: "Competiciones", icon: "trophy", permiso:'competiciones.ver' },
  { href: "/usuarios", label: "Gestión de usuarios", icon: "users", permiso:'usuarios.ver' },
] as const;
