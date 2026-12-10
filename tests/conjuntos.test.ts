import assert from "node:assert/strict";
import test from "node:test";
import type { ConjuntoDetallado } from "../src/lib/dominio";
import {
  codigoModalidad,
  referenciaConjunto,
  tituloIntegrantes,
} from "../src/lib/conjuntos/referenciaConjunto";
import {
  filtrarConjuntos,
  ordenarConjuntos,
} from "../src/lib/conjuntos/filtrarConjuntos";

function conjunto(numero: number): ConjuntoDetallado {
  return {
    id: `conjunto-${numero}`,
    numero,
    nombre: referenciaConjunto(numero, "WP"),
    temporada_id: "2026-27",
    via: "base",
    categoria_id: "cadete",
    modalidad_id: "pareja",
    valido: true,
    errores_validacion: [],
    created_at: "",
    updated_at: "",
    categoria: {
      id: "cadete",
      nombre: "Base Cadete",
      via: "base",
      edad_min: 8,
      edad_max: 16,
      orden: 1,
    },
    modalidad: null,
    miembros: [],
  };
}

test("ordenar referencias sigue el número al superar tres cifras", () => {
  const conjuntos = [conjunto(1000), conjunto(999), conjunto(1)];
  for (const campo of ["nombre", "categoria"] as const) {
    assert.deepEqual(
      ordenarConjuntos(conjuntos, campo, "asc").map((c) => c.numero),
      [1, 999, 1000],
    );
    assert.deepEqual(
      ordenarConjuntos(conjuntos, campo, "desc").map((c) => c.numero),
      [1000, 999, 1],
    );
  }
});

test("buscar por código diferencia dos conjuntos de la misma categoría", () => {
  const conjuntos = [conjunto(1), conjunto(2)];
  assert.deepEqual(
    filtrarConjuntos(conjuntos, { busqueda: "wp-002" }).map((c) => c.id),
    ["conjunto-2"],
  );
  assert.equal(filtrarConjuntos(conjuntos, { busqueda: "Cadete" }).length, 2);
});

test("filtrar y ordenar no renumera ni modifica las referencias guardadas", () => {
  const conjuntos = [conjunto(8), conjunto(2)];
  const anteriores = structuredClone(conjuntos);
  const resultado = ordenarConjuntos(
    filtrarConjuntos(conjuntos, { busqueda: "WP-008" }),
    "categoria",
    "asc",
  );
  assert.equal(resultado[0].nombre, "WP-008");
  assert.deepEqual(conjuntos, anteriores);
});

test("la referencia describe modalidad y composición y el título diferencia nombres repetidos", () => {
  const modalidad = {
    id: "pareja",
    nombre: "Pareja",
    via: "base" as const,
    codigo: "P",
    num_gimnastas: 2,
    genero_requerido: null,
    es_mixta: false,
    orden: 1,
  };
  assert.equal(codigoModalidad(modalidad, ["F", "F"]), "WP");
  assert.equal(codigoModalidad(modalidad, ["M", "M"]), "MP");
  assert.equal(codigoModalidad(modalidad, ["M", "F"]), "MXP");
  assert.equal(
    codigoModalidad({ ...modalidad, num_gimnastas: 3, codigo: "T" }, [
      "F",
      "F",
      "F",
    ]),
    "WG",
  );
  assert.equal(
    codigoModalidad({ ...modalidad, num_gimnastas: 4, codigo: "C" }, [
      "M",
      "M",
      "M",
      "M",
    ]),
    "MG",
  );
  assert.equal(
    tituloIntegrantes([
      { nombre: "Martina", apellidos: "Martos Fuentes" },
      { nombre: "Martina", apellidos: "Sánchez Pascual" },
    ]),
    "Martina M. y Martina S.",
  );
});
