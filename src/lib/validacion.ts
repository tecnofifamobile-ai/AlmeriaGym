import type { Categoria, Genero, Modalidad, RolAcro } from "@/lib/dominio";

export interface GimnastaEnConjunto {
  id: string;
  nombre: string;
  fecha_nacimiento: string; // ISO
  genero: Genero;
  rol: RolAcro | null;
}

export interface ResultadoValidacion {
  valido: boolean;
  errores: string[];
}

/**
 * Valida un conjunto contra la normativa RFEG.
 * Implementa exactamente la lógica del documento maestro (sección 2.4).
 */
export function validarConjunto(
  gimnastas: GimnastaEnConjunto[],
  categoria: Categoria,
  modalidad: Modalidad,
  anioCompeticion: number,
): ResultadoValidacion {
  const errores: string[] = [];

  // 1. Número de gimnastas
  if (gimnastas.length !== modalidad.num_gimnastas) {
    errores.push(
      `Esta modalidad requiere ${modalidad.num_gimnastas} gimnastas (hay ${gimnastas.length}).`,
    );
  }

  // 2. Género requerido (Absoluto, modalidades no mixtas)
  if (modalidad.genero_requerido) {
    const fuera = gimnastas.filter(
      (g) => g.genero !== modalidad.genero_requerido,
    );
    if (fuera.length > 0) {
      errores.push(
        `Todos los gimnastas deben ser ${
          modalidad.genero_requerido === "M" ? "masculinos" : "femeninos"
        }.`,
      );
    }
  }

  // 2b. Pareja mixta: 1 H + 1 F, y rol fijo (H portor, M ágil)
  if (modalidad.es_mixta) {
    const hombres = gimnastas.filter((g) => g.genero === "M");
    const mujeres = gimnastas.filter((g) => g.genero === "F");
    if (!(hombres.length === 1 && mujeres.length === 1)) {
      errores.push("La pareja mixta debe ser 1 hombre + 1 mujer.");
    } else {
      if (hombres[0].rol !== "portor")
        errores.push("En pareja mixta, el hombre debe ser el portor.");
      if (mujeres[0].rol !== "agil")
        errores.push("En pareja mixta, la mujer debe ser la ágil.");
    }
  }

  // 3. Pareja (cualquier vía): exactamente 1 portor + 1 ágil
  if (modalidad.num_gimnastas === 2 && !modalidad.es_mixta) {
    const portores = gimnastas.filter((g) => g.rol === "portor").length;
    const agiles = gimnastas.filter((g) => g.rol === "agil").length;
    if (!(portores === 1 && agiles === 1)) {
      errores.push("La pareja debe tener 1 portor y 1 ágil.");
    }
  }

  // 4. Edad — derivada del año de competición de la temporada
  for (const g of gimnastas) {
    const edad = anioCompeticion - new Date(g.fecha_nacimiento).getFullYear();
    const okMin = edad >= categoria.edad_min;
    const okMax = categoria.edad_max == null || edad <= categoria.edad_max;
    if (!okMin || !okMax) {
      const rango =
        categoria.edad_max == null
          ? `${categoria.edad_min}+`
          : `${categoria.edad_min}-${categoria.edad_max}`;
      errores.push(
        `${g.nombre} tiene ${edad} años en ${anioCompeticion} (fuera de ${categoria.nombre}: ${rango}).`,
      );
    }
  }

  return { valido: errores.length === 0, errores };
}

/**
 * Calcula qué categorías de la vía admiten al grupo completo.
 * Implementa exactamente la lógica del documento maestro (sección 2.5).
 */
export function categoriasElegibles(
  gimnastas: GimnastaEnConjunto[],
  categoriasDeLaVia: Categoria[],
  anioCompeticion: number,
): Categoria[] {
  if (gimnastas.length === 0) return [];
  const edades = gimnastas.map(
    (g) => anioCompeticion - new Date(g.fecha_nacimiento).getFullYear(),
  );
  const edadMin = Math.min(...edades); // el más joven
  const edadMax = Math.max(...edades); // el más mayor
  return categoriasDeLaVia.filter(
    (c) =>
      c.edad_min <= edadMin && (c.edad_max == null || edadMax <= c.edad_max),
  );
}

/** Calcula la edad deportiva en el año de competición de la temporada. */
export function calcularEdad(
  fechaNacimiento: string,
  anioCompeticion: number,
): number {
  return anioCompeticion - new Date(fechaNacimiento).getFullYear();
}
