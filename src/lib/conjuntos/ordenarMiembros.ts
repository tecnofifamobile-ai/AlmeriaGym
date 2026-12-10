import type { RolAcro } from "@/types/gimnasta";

/** Parejas: Portor → Ágil. Tríos (y grupos): Portor → Medio → Ágil. */
const ORDEN_ROL_ACRO: Record<RolAcro, number> = {
  portor: 0,
  medio: 1,
  agil: 2,
};

export function indiceOrdenRol(rol: RolAcro | null | undefined): number {
  if (!rol) return 99;
  return ORDEN_ROL_ACRO[rol];
}

export function compararMiembrosPorRol(
  a: { rol: RolAcro | null | undefined; posicion?: number | null },
  b: { rol: RolAcro | null | undefined; posicion?: number | null },
): number {
  const porRol = indiceOrdenRol(a.rol) - indiceOrdenRol(b.rol);
  if (porRol !== 0) return porRol;
  return (a.posicion ?? 0) - (b.posicion ?? 0);
}

export function ordenarMiembrosPorRol<T extends { rol: RolAcro | null | undefined; posicion?: number | null }>(
  miembros: T[],
): T[] {
  return [...miembros].sort(compararMiembrosPorRol);
}
