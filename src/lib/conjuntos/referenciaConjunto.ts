/** Referencia pública estable; el número lo asigna una identidad UNIQUE de Postgres. */
import type { Modalidad, Genero } from "../dominio";

export function codigoModalidad(
  modalidad: Modalidad | null,
  generos: Array<Genero | undefined> = [],
): string {
  const codigo = modalidad?.codigo.toUpperCase();
  if (modalidad?.es_mixta || codigo === "MX" || codigo === "MXP") return "MXP";
  if (codigo && ["MP", "WP", "MG", "WG"].includes(codigo)) return codigo;
  const genero =
    modalidad?.genero_requerido ??
    (generos.length > 0 && generos.every((g) => g === "M")
      ? "M"
      : generos.length > 0 && generos.every((g) => g === "F")
        ? "F"
        : null);
  if (modalidad?.num_gimnastas === 2) {
    if (genero) return genero === "M" ? "MP" : "WP";
    if (generos.includes("M") && generos.includes("F")) return "MXP";
  } else if (modalidad && modalidad.num_gimnastas >= 3 && genero) {
    return genero === "M" ? "MG" : "WG";
  }
  return codigo || "C";
}

export function referenciaConjunto(numero: number, prefijo = "C"): string {
  if (!Number.isSafeInteger(numero) || numero < 1) {
    throw new Error("El conjunto no tiene una referencia válida.");
  }
  return `${prefijo}-${String(numero).padStart(3, "0")}`;
}

export function tituloIntegrantes(
  miembros: Array<{ nombre: string; apellidos: string }>,
): string {
  const nombres = miembros.map((m) =>
    miembros.filter((otro) => otro.nombre === m.nombre).length > 1
      ? `${m.nombre} ${m.apellidos.trim().charAt(0)}.`
      : m.nombre,
  );
  return nombres.length < 2
    ? nombres[0] || "Sin integrantes"
    : `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;
}
