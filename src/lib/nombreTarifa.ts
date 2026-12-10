/**
 * Genera el nombre de archivo para una tarifa según la convención:
 * CATEGORIA_MODALIDAD_CAMPEONATO_PRUEBA_ENTRENADOR.ext
 *
 * Ejemplo: PRE-JUNIOR_WG_CAMPEONATO_DE_ESPANA_EQUILIBRIO_ANNA_GRIGORYEVA.xlsx
 */

/** Normaliza códigos (categoría, modalidad): mayúsculas, sin acentos, espacios → guión. */
function normalizarCodigo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim()
    .replace(/\s+/g, "-");
}

/**
 * Sanitiza texto libre (campeonato, entrenador):
 * mayúsculas, sin acentos, sin caracteres inválidos, espacios → guión_bajo.
 * Resultado válido como clave de Storage (sin espacios ni caracteres especiales).
 */
function sanitizarSegmento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[\\/:*?"<>|]/g, "")
    .trim()
    .replace(/\s+/g, "_");
}

export interface PartesNombreTarifa {
  categoriaNombre: string;
  modalidadCodigo: string;
  campeonato: string;
  prueba: string;
  entrenador: string;
  extension: string;
}

export function construirNombreTarifa(partes: PartesNombreTarifa): string {
  const categoria = normalizarCodigo(partes.categoriaNombre);
  const modalidad = normalizarCodigo(partes.modalidadCodigo);
  const campeonato = sanitizarSegmento(partes.campeonato);
  const prueba = partes.prueba.toUpperCase();
  const entrenador = sanitizarSegmento(partes.entrenador);
  const ext = partes.extension.replace(/^\./, "").toLowerCase();

  return `${categoria}_${modalidad}_${campeonato}_${prueba}_${entrenador}.${ext}`;
}

/** Vista previa sin extensión (misma base para Excel y PDF). */
export function construirBaseNombreTarifa(
  partes: Omit<PartesNombreTarifa, "extension">,
): string {
  return construirNombreTarifa({ ...partes, extension: "xlsx" }).replace(/\.xlsx$/, "");
}
