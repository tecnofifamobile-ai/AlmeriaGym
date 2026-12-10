export type DireccionOrden = "asc" | "desc";

export function parseDireccionOrden(valor?: string | null): DireccionOrden {
  return valor === "desc" ? "desc" : "asc";
}

export function siguienteDireccion(
  campoActual: string,
  campo: string,
  dirActual: DireccionOrden,
): DireccionOrden {
  if (campoActual === campo) return dirActual === "asc" ? "desc" : "asc";
  return "asc";
}

export function compararTexto(a: string, b: string, dir: DireccionOrden): number {
  const r = a.localeCompare(b, "es", { sensitivity: "base" });
  return dir === "asc" ? r : -r;
}

export function compararNumero(a: number, b: number, dir: DireccionOrden): number {
  const r = a - b;
  return dir === "asc" ? r : -r;
}
