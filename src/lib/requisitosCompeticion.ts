/**
 * Requisitos de competición por categoría.
 *
 * Vía Absoluto (FIG): Juvenil, Pre-Júnior, Júnior y Sénior.
 * Vía Base (RFEG): Base Júnior y Base Sénior (Programa Técnico nacional,
 * complementado por normativa FIG según el propio documento RFEG).
 *
 * Para cada ejercicio se distinguen:
 *   1. Elementos mínimos: lo que el conjunto está OBLIGADO a realizar.
 *   2. Requisitos: restricciones y condiciones adicionales que deben cumplirse.
 *
 * Los datos se separan en variante de Pareja y de Grupo (trío/cuarteto), ya que
 * los requisitos difieren.
 *
 * Fuentes:
 * - Sénior y Júnior (13-19): Código de Puntuación ACRO FIG 2025-2028
 *   (Art. 16 duración; Art. 19-20 equilibrio; Art. 23 dinámico; Art. 26
 *   combinado; Art. 17/27 individuales). Júnior aplica las mismas SR con tope
 *   de dificultad (Reglas Youth & Junior, Art. 8).
 * - Pre-Júnior (Youth 12-18): Reglas Youth & Junior FIG 2025-2028, Art. 4-5
 *   (mismas SR del CoP con tope de dificultad y 3 individuales obligatorios).
 * - Juvenil (Pre-Youth 11-16): Reglas FIG Pre-Jóvenes 11-16, Apéndice 3,
 *   Art. 1-7 (elementos obligatorios/opcionales; música máx. 2 min).
 *
 * Los rangos de edad MOSTRADOS son los de la RFEG (tabla `categorias`).
 * `rangoFIG` se usa solo para avisar de la elegibilidad internacional.
 */

export interface RangoFIG {
  min: number;
  max: number | null; // null = sin tope superior
}

export interface ElementoLista {
  texto: string;
  subpuntos?: string[];
}

export interface RequisitosVariante {
  /** Elementos mínimos obligatorios. */
  minimos: ElementoLista[];
  /** Requisitos y restricciones adicionales. */
  requisitos: ElementoLista[];
}

export interface RequisitosEjercicio {
  ejercicio: "Equilibrio" | "Dinámico" | "Combinado";
  fase: "Clasificación" | "Final" | "Competición";
  /** Duración máxima de la música ("2:30", "2:00") o null si es variable. */
  duracionMax: string | null;
  pareja: RequisitosVariante;
  grupo: RequisitosVariante;
}

export interface RequisitosCategoria {
  /** Vía de competición: nacional Base (RFEG) o Absoluto (FIG). */
  via: "base" | "absoluto";
  /** Nombre del grupo de edad en la normativa de referencia. */
  nombreFIG: string;
  /** Rango de edad de competición (RFEG en Base; FIG en Absoluto). */
  rangoFIG: RangoFIG;
  ejercicios: RequisitosEjercicio[];
  /** Regla de elementos individuales. */
  individuales: string;
  /** Tope de dificultad (cada elemento es una viñeta). */
  dificultad: string[];
  /** Nota adicional opcional; puede ser texto o lista de viñetas. */
  nota?: string | string[];
  fuente: string;
}

// --- Requisitos comunes del Código de Puntuación (Sénior, Júnior, Pre-Júnior) ---

const EQUILIBRIO_COP: RequisitosEjercicio = {
  ejercicio: "Equilibrio",
  fase: "Clasificación",
  duracionMax: "2:30",
  pareja: {
    minimos: [
      {
        texto: "5 elementos de equilibrio",
        subpuntos: ["Con valor de dificultad (DV) mínimo de 1 cada uno"],
      },
      { texto: "El ágil realiza al menos 1 pino (apoyo invertido) sin ayuda" },
    ],
    requisitos: [
      { texto: "Máximo 3 elementos de dificultad en serie o sucesión inmediata" },
      { texto: "El portor no puede repetir un mismo mount/movimiento idéntico" },
      { texto: "El ágil recibe dificultad por la misma posición máx. 2 veces" },
    ],
  },
  grupo: {
    minimos: [
      {
        texto: "2 pirámides separadas (construcciones independientes)",
        subpuntos: ["Cada una de una categoría distinta de las Tablas de Dificultad"],
      },
      { texto: "3 posiciones estáticas" },
      {
        texto: "El ágil realiza al menos 1 pino sin ayuda en 1 pirámide",
        subpuntos: ["No puede ser el medio actuando como ágil"],
      },
    ],
    requisitos: [
      { texto: "Máximo 4 pirámides separadas en todo el ejercicio" },
      { texto: "Prohibida la columna de 3 alturas (tríos) o 4 alturas (cuartetos)" },
      { texto: "Máx. 4 posiciones estáticas por pirámide (3 en categoría 2)" },
    ],
  },
};

const DINAMICO_COP: RequisitosEjercicio = {
  ejercicio: "Dinámico",
  fase: "Clasificación",
  duracionMax: "2:00",
  pareja: {
    minimos: [
      {
        texto: "6 elementos con fase de vuelo",
        subpuntos: ["Con valor de dificultad (DV) mínimo de 1 cada uno"],
      },
      {
        texto: "2 capturas",
        subpuntos: ["Realizadas a cualquier parte del cuerpo del portor"],
      },
    ],
    requisitos: [
      { texto: "Máx. 3 capturas horizontales evaluables para dificultad" },
      { texto: "Máx. 4 recepciones en el suelo (desmontajes + dinámicos) evaluables" },
      { texto: "Prohibidos saltos con 1 1/4 de rotación o más" },
    ],
  },
  grupo: {
    minimos: [
      {
        texto: "6 elementos de grupo con fase de vuelo",
        subpuntos: ["Con valor de dificultad (DV) mínimo de 1 cada uno"],
      },
      {
        texto: "2 capturas",
        subpuntos: ["Realizadas a cualquier parte del cuerpo del portor"],
      },
    ],
    requisitos: [
      { texto: "Máx. 3 capturas horizontales evaluables para dificultad" },
      { texto: "Máx. 4 recepciones en el suelo evaluables" },
      {
        texto: "Restricciones adicionales para cuartetos",
        subpuntos: [
          "Solo 2 elementos de lanzamiento por los 3 compañeros actuando juntos",
          "Solo 1 captura por los 3 compañeros actuando juntos",
        ],
      },
    ],
  },
};

const COMBINADO_COP: RequisitosEjercicio = {
  ejercicio: "Combinado",
  fase: "Final",
  duracionMax: "2:30",
  pareja: {
    minimos: [
      {
        texto: "3 posiciones estáticas y 3 elementos dinámicos",
        subpuntos: ["Con valor de dificultad (DV) mínimo de 1 cada uno"],
      },
      {
        texto: "1 captura",
        subpuntos: ["Realizada a cualquier parte del cuerpo del portor"],
      },
      { texto: "El ágil realiza al menos 1 pino sin ayuda" },
    ],
    requisitos: [
      { texto: "La dificultad estática no puede superar el doble de la dinámica, ni viceversa" },
    ],
  },
  grupo: {
    minimos: [
      {
        texto: "3 posiciones estáticas y 3 elementos dinámicos",
        subpuntos: ["Con valor de dificultad (DV) mínimo de 1 cada uno"],
      },
      {
        texto: "1 captura",
        subpuntos: ["Realizada a cualquier parte del cuerpo del portor"],
      },
      {
        texto: "El ágil realiza al menos 1 pino sin ayuda",
        subpuntos: ["No puede ser el medio actuando como ágil"],
      },
    ],
    requisitos: [
      { texto: "La dificultad estática no puede superar el doble de la dinámica, ni viceversa" },
    ],
  },
};

// --- Adaptaciones RFEG Base Júnior / Sénior (Programa Técnico nacional, art. 4) ---

function sustituirTextoPino(items: ElementoLista[]): ElementoLista[] {
  return items.map((item) => {
    if (!item.texto.toLowerCase().includes("pino")) return item;
    return {
      ...item,
      texto:
        "El ágil realiza al menos 1 apoyo invertido de manos o de hombros sin ayuda",
    };
  });
}

function adaptarEquilibrioBase(ej: RequisitosEjercicio): RequisitosEjercicio {
  const ampliar = (variante: RequisitosVariante): RequisitosVariante => ({
    minimos: sustituirTextoPino(variante.minimos),
    requisitos: [
      ...variante.requisitos,
      {
        texto: "Hasta 5 desmontajes evaluables para dificultad (normativa RFEG Base)",
      },
      {
        texto: "Bonus de 0,30 puntos posible",
        subpuntos: [
          "Mounts con DV superior a 9 puntos",
          "Elementos de la categoría handstands en manos altas",
          "Marcar BONUS en la hoja de tarifa rodeando el recuadro del elemento",
        ],
      },
    ],
  });

  return {
    ...ej,
    fase: "Competición",
    pareja: ampliar(ej.pareja),
    grupo: ampliar(ej.grupo),
  };
}

function adaptarDinamicoBase(ej: RequisitosEjercicio): RequisitosEjercicio {
  const ampliar = (variante: RequisitosVariante): RequisitosVariante => ({
    ...variante,
    requisitos: [
      ...variante.requisitos.map((r) =>
        r.texto.includes("Máx. 4 recepciones")
          ? {
              ...r,
              texto:
                "Hasta 5 recepciones en el suelo (desmontajes + dinámicos) evaluables",
            }
          : r,
      ),
      {
        texto: "Bonus de 0,30 puntos posible",
        subpuntos: [
          "Elementos con 6/4 o más de rotación transversal (mortales)",
          "360º o más en mínimo 4/4 de rotación transversal (piruetas)",
          "Marcar BONUS en la hoja de tarifa rodeando el recuadro del elemento",
        ],
      },
    ],
  });

  return {
    ...ej,
    fase: "Competición",
    pareja: ampliar(ej.pareja),
    grupo: ampliar(ej.grupo),
  };
}

const INDIVIDUALES_BASE_JUNIOR_SENIOR =
  "No se requiere realizar ningún elemento individual de manera obligatoria. Opcionalmente, cada gimnasta puede realizar hasta 3 elementos individuales por ejercicio (los estáticos se mantienen 2 s), simultáneos o en cascada, para obtener crédito de dificultad.";

const NOTA_BASE_JUNIOR_SENIOR = [
  "Competición con dos ejercicios: Equilibrio y Dinámico.",
  "La clasificación es la suma de las notas de ambos ejercicios.",
  "No se aplica penalización por diferencia de talla ni medición de gimnastas.",
  "Por cada requisito no cumplido se penaliza con 1,0 punto.",
  "El mérito técnico y artístico se valora según el Código FIG vigente.",
];

/** Mapa por `categoria_id`. Absoluto (FIG) y Base (RFEG). */
export const REQUISITOS_POR_CATEGORIA: Record<string, RequisitosCategoria> = {
  base_junior: {
    via: "base",
    nombreFIG: "Base Júnior",
    rangoFIG: { min: 10, max: 19 },
    ejercicios: [
      adaptarEquilibrioBase(EQUILIBRIO_COP),
      adaptarDinamicoBase(DINAMICO_COP),
    ],
    individuales: INDIVIDUALES_BASE_JUNIOR_SENIOR,
    dificultad: [
      "Equilibrio: máx. 120",
      "Dinámico: máx. 110",
      "Margen permitido: +20 valores (penalización 1,0 al superarlo)",
      "Complementa la normativa FIG según el Programa Técnico RFEG Base",
    ],
    nota: NOTA_BASE_JUNIOR_SENIOR,
    fuente:
      "Programa Técnico Nacional Base y Clubes RFEG 2026 (art. 4) + Código de Puntuación FIG 2025-2028.",
  },
  base_senior: {
    via: "base",
    nombreFIG: "Base Sénior",
    rangoFIG: { min: 12, max: null },
    ejercicios: [
      adaptarEquilibrioBase(EQUILIBRIO_COP),
      adaptarDinamicoBase(DINAMICO_COP),
    ],
    individuales: INDIVIDUALES_BASE_JUNIOR_SENIOR,
    dificultad: ["Abierta, sin tope (Código FIG vigente)"],
    nota: NOTA_BASE_JUNIOR_SENIOR,
    fuente:
      "Programa Técnico Nacional Base y Clubes RFEG 2026 (art. 4) + Código de Puntuación FIG 2025-2028.",
  },
  senior: {
    via: "absoluto",
    nombreFIG: "Senior",
    rangoFIG: { min: 15, max: null },
    ejercicios: [EQUILIBRIO_COP, DINAMICO_COP, COMBINADO_COP],
    individuales:
      "Máximo 3 elementos individuales por gimnasta y ejercicio (los estáticos se mantienen 2 s). No son obligatorios: se realizan para obtener crédito de dificultad, simultáneos o en cascada.",
    dificultad: ["Abierta, sin tope"],
    fuente: "Código de Puntuación FIG 2025-2028 (Art. 16, 19, 20, 23, 26, 27).",
  },
  junior: {
    via: "absoluto",
    nombreFIG: "Junior",
    rangoFIG: { min: 13, max: 19 },
    ejercicios: [EQUILIBRIO_COP, DINAMICO_COP, COMBINADO_COP],
    individuales:
      "Máximo 3 elementos individuales por gimnasta y ejercicio (estáticos mantenidos 2 s), simultáneos o en cascada.",
    dificultad: [
      "Equilibrio: máx. 120",
      "Dinámico: máx. 110",
      "Combinado: máx. 180",
      "Margen permitido: +20 valores (penalización 1.0 al superarlo)",
    ],
    fuente:
      "Reglas Youth & Junior FIG 2025-2028 (Art. 7-8) + Código de Puntuación (Art. 16, 19, 20, 23, 26).",
  },
  pre_junior: {
    via: "absoluto",
    nombreFIG: "Youth",
    rangoFIG: { min: 12, max: 18 },
    ejercicios: [EQUILIBRIO_COP, DINAMICO_COP, COMBINADO_COP],
    individuales:
      "Obligatorio: cada gimnasta realiza 3 elementos individuales en cada ejercicio (Equilibrio, Dinámico y Combinado), simultáneos o en cascada.",
    dificultad: [
      "Equilibrio: máx. 90",
      "Dinámico: máx. 80",
      "Combinado: máx. 110",
      "Margen permitido: +20 valores (penalización 1.0 al superarlo)",
    ],
    fuente:
      "Reglas Youth & Junior FIG 2025-2028 (Art. 4-5) + Código de Puntuación (Art. 19, 20, 23, 26).",
  },
  juvenil: {
    via: "absoluto",
    nombreFIG: "Pre-Youth",
    rangoFIG: { min: 11, max: 16 },
    ejercicios: [
      {
        ejercicio: "Equilibrio",
        fase: "Clasificación",
        duracionMax: "2:00",
        pareja: {
          minimos: [
            {
              texto: "4 elementos obligatorios de pareja",
              subpuntos: ["Uno de cada fila (I, II, III y IV) de la Tabla de Elementos Obligatorios"],
            },
            {
              texto: "2 elementos opcionales de pareja",
              subpuntos: [
                "Mantenimientos estáticos de 3 s",
                "Con valor de dificultad (DV) mínimo de 1",
                "No pueden elegirse de la Tabla de Obligatorios",
              ],
            },
            {
              texto: "3 elementos individuales por gimnasta",
              subpuntos: ["A elegir entre flexibilidad, equilibrio o agilidad"],
            },
          ],
          requisitos: [
            { texto: "Rango de dificultad de pareja en equilibrio: 1 a 9 valores" },
            { texto: "Individuales seleccionados de las TOD: máx. 10 valores cada uno" },
          ],
        },
        grupo: {
          minimos: [
            {
              texto: "2 pirámides obligatorias",
              subpuntos: [
                "Una de cada fila distinta de la Tabla de Elementos Obligatorios",
                "Como construcciones separadas (no unidas)",
              ],
            },
            {
              texto: "1 pirámide opcional",
              subpuntos: [
                "Valor de dificultad (DV) de 4 a 16",
                "Como construcción independiente",
                "No puede salir de la misma box que la obligatoria",
              ],
            },
            {
              texto: "3 elementos individuales por gimnasta",
              subpuntos: ["A elegir entre flexibilidad, equilibrio o agilidad"],
            },
          ],
          requisitos: [
            { texto: "Prohibida la columna de 3 alturas" },
            {
              texto: "Rango de dificultad en equilibrio",
              subpuntos: ["Tríos: 3 a 16 valores", "Cuartetos: 4 a 16 valores"],
            },
          ],
        },
      },
      {
        ejercicio: "Dinámico",
        fase: "Clasificación",
        duracionMax: "2:00",
        pareja: {
          minimos: [
            {
              texto: "4 elementos obligatorios de pareja",
              subpuntos: ["Uno de cada fila (I, II, III y IV) de la Tabla de Elementos Obligatorios"],
            },
            {
              texto: "2 elementos opcionales de pareja",
              subpuntos: ["Con valor de dificultad (DV) mínimo de 1"],
            },
            {
              texto: "3 elementos individuales por gimnasta",
              subpuntos: ["Elegidos de la tabla de tumbling"],
            },
          ],
          requisitos: [
            {
              texto: "Máx. 3 desmontajes en el ejercicio",
              subpuntos: ["Máx. 2 de ellos elegidos de los Elementos Obligatorios"],
            },
            { texto: "Rango de dificultad de pareja en dinámico: 1 a 14 valores" },
            { texto: "Las recepciones de dinámicos y desmontajes deben ser asistidas" },
          ],
        },
        grupo: {
          minimos: [
            {
              texto: "4 elementos obligatorios de grupo",
              subpuntos: ["Uno de cada fila (I, II, III y IV) de la Tabla de Elementos Obligatorios"],
            },
            {
              texto: "2 elementos opcionales de grupo",
              subpuntos: ["Con valor de dificultad (DV) mínimo de 1"],
            },
            {
              texto: "3 elementos individuales por gimnasta",
              subpuntos: ["Elegidos de la tabla de tumbling"],
            },
          ],
          requisitos: [
            {
              texto: "Tope de dificultad en opcionales",
              subpuntos: ["Tríos: máx. 14 valores", "Cuartetos: máx. 10 valores"],
            },
            { texto: "Tríos: máx. 3 capturas horizontales en el ejercicio" },
            {
              texto: "Cuartetos: 2 capturas horizontales",
              subpuntos: ["1 obligatoria (de la Tabla de Obligatorios)", "1 opcional (del Apéndice 4 o TOD)"],
            },
          ],
        },
      },
    ],
    individuales:
      "Obligatorio: cada gimnasta realiza 3 elementos individuales por ejercicio (simultáneos o en cascada; los seleccionados de las TOD no superan 10 valores).",
    dificultad: [
      "Equilibrio parejas: 1 a 9 valores",
      "Equilibrio tríos: 3 a 16 valores",
      "Equilibrio cuartetos: 4 a 16 valores",
      "Dinámico parejas: 1 a 14 valores",
      "Dinámico tríos (opcionales): máx. 14 valores",
      "Dinámico cuartetos (opcionales): máx. 10 valores",
    ],
    nota: "No hay ejercicio Combinado. En la final se repite un ejercicio (Equilibrio o Dinámico) predeterminado por categoría, que rota cada dos años. Música máx. 2 minutos.",
    fuente:
      "Reglas FIG Pre-Jóvenes 11-16 (Apéndice 3), Art. 1-7.",
  },
};

export interface ElegibilidadFIG {
  aplica: boolean;
  requisitos: RequisitosCategoria | null;
  /** Solo categorías Absoluto: elegibilidad internacional FIG. */
  elegibilidadFIG: {
    internacional: boolean;
    fueraDeRango: Array<{ nombre: string; edad: number }>;
  } | null;
}

/**
 * Obtiene los requisitos de competición y, en categorías Absoluto, comprueba
 * si el conjunto puede competir internacionalmente según el rango FIG.
 */
export function comprobarElegibilidadFIG(
  categoriaId: string,
  gimnastas: Array<{ nombre: string; apellidos: string; edad: number }>,
): ElegibilidadFIG {
  const requisitos = REQUISITOS_POR_CATEGORIA[categoriaId] ?? null;

  if (!requisitos) {
    return {
      aplica: false,
      requisitos: null,
      elegibilidadFIG: null,
    };
  }

  if (requisitos.via === "base") {
    return {
      aplica: true,
      requisitos,
      elegibilidadFIG: null,
    };
  }

  const { min, max } = requisitos.rangoFIG;
  const fueraDeRango = gimnastas
    .filter((g) => g.edad < min || (max != null && g.edad > max))
    .map((g) => ({ nombre: `${g.nombre} ${g.apellidos}`, edad: g.edad }));

  return {
    aplica: true,
    requisitos,
    elegibilidadFIG: {
      internacional: fueraDeRango.length === 0,
      fueraDeRango,
    },
  };
}

/** Formatea un rango FIG como "13-19" o "15+". */
export function formatearRangoFIG(rango: RangoFIG): string {
  return rango.max == null ? `${rango.min}+` : `${rango.min}-${rango.max}`;
}
