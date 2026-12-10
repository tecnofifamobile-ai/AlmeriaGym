import assert from "node:assert/strict";
import test from "node:test";
import {
  edadCronologica,
  horariosExpediente,
  limitesMes,
  origenExpediente,
  resumenAsistencia,
} from "../src/lib/expediente";
import type { AsistenciaExpediente } from "../src/types/expediente";
import { conservarCamposHistoricos } from "../src/lib/gimnastas/conservarCamposHistoricos";
import type { Gimnasta } from "../src/types/gimnasta";
import { observacionSchema } from "../src/validators/observacion";

test("Las observaciones distinguen crear, corregir y anular sin perder el control de versión", () => {
  const base = { gimnasta: "00000000-0000-4000-8000-000000000001", contenido: "Seguimiento", firma: "Entrenador" };
  const existente = { observacion: "00000000-0000-4000-8000-000000000002", version: 2 };
  assert.equal(observacionSchema.safeParse({ ...base, operacion: "crear" }).success, true);
  assert.equal(observacionSchema.safeParse({ ...base, operacion: "crear", ...existente }).success, false);
  assert.equal(observacionSchema.safeParse({ ...base, operacion: "corregir" }).success, false);
  assert.equal(observacionSchema.safeParse({ ...base, operacion: "corregir", ...existente }).success, true);
  assert.equal(observacionSchema.safeParse({ ...base, operacion: "anular", ...existente }).success, false);
  assert.equal(observacionSchema.safeParse({ ...base, operacion: "anular", ...existente, motivo: "   " }).success, false);
  assert.equal(observacionSchema.safeParse({ ...base, operacion: "anular", ...existente, motivo: "Duplicada" }).success, true);
  assert.equal(observacionSchema.safeParse({ ...base, operacion: "corregir", ...existente, motivo: "No es una anulación" }).success, false);
  assert.equal(observacionSchema.safeParse({ ...base, contenido: "   ", operacion: "crear" }).success, false);
});

test("El retorno conserva filtros internos y rechaza destinos externos o rutas normalizadas peligrosas", () => {
  assert.equal(
    origenExpediente("/gimnastas?busqueda=Mar%C3%ADa&activo=false"),
    "/gimnastas?busqueda=Mar%C3%ADa&activo=false",
  );
  for (const valor of [
    "//evil.com",
    "https://evil.com",
    "/\\evil.com",
    "/gimnastas/../../login",
    "/login",
    ["/grupos"],
  ])
    assert.equal(origenExpediente(valor), "/gimnastas");
});
test("La edad cumple años el día de nacimiento, no por año deportivo", () => {
  assert.equal(edadCronologica("2011-10-25", "2026-10-24"), 14);
  assert.equal(edadCronologica("2011-10-25", "2026-10-25"), 15);
});
test("El horario diario individual prevalece y no incorpora días ajenos; después tramo y grupo", () => {
  const grupo = {
    Lunes: { hora_inicio: "16:00", hora_fin: "18:00" },
    Miércoles: { hora_inicio: "17:00", hora_fin: "19:00" },
  };
  assert.deepEqual(
    horariosExpediente(
      ["Lunes", "Miércoles"],
      grupo,
      { Miércoles: { hora_inicio: "18:00", hora_fin: "19:30" } },
      "15:00",
      "16:00",
    ),
    [{ dia: "Miércoles", inicio: "18:00", fin: "19:30" }],
  );
  assert.equal(
    horariosExpediente(["Lunes"], grupo, {}, "15:00:00", "16:00:00")[0].inicio,
    "15:00",
  );
  assert.equal(
    horariosExpediente(["Lunes"], grupo, {}, null, null)[0].inicio,
    "16:00",
  );
});
test("Asistencia: sesión por grupo y fecha, sin ausencias inventadas ni festivos", () => {
  const fila = (
    id: string,
    grupo: string,
    estado: string,
    festivo: string | null = null,
  ): AsistenciaExpediente => ({
    id,
    grupo_id: grupo,
    fecha: "2026-10-12",
    estado,
    festivo,
    grupo,
    observaciones: null,
  });
  assert.deepEqual(
    resumenAsistencia([
      fila("1", "A", "presente"),
      fila("1", "A", "presente"),
      fila("2", "B", "justificado"),
      fila("3", "C", "ausente", "Festivo"),
    ]),
    { total: 2, presentes: 1, ausentes: 0, justificados: 1 },
  );
  assert.deepEqual(resumenAsistencia([]), {
    total: 0,
    presentes: 0,
    ausentes: 0,
    justificados: 0,
  });
});
test("Periodos limitados a meses reales, incluidos bisiestos", () => {
  assert.equal(limitesMes("2028-02", "2026-10-24").hasta, "2028-02-29");
  assert.equal(limitesMes("2026-13", "2026-10-24").mes, "2026-10");
});

test("La edición conserva documento y segundo teléfono ausentes; un campo enviado mantiene su intención", () => {
  const actual = { telefono_secundario: "600000000", dni_nie_pasaporte: "DOCUMENTO-HISTÓRICO", fecha_caducidad_documento: "2030-01-01" } as Gimnasta;
  const form = new FormData();
  assert.deepEqual(conservarCamposHistoricos(form, actual), actual);
  form.set("telefono_secundario", "");
  const cambio = { telefono_secundario: null, ...conservarCamposHistoricos(form, actual) };
  assert.equal(cambio.telefono_secundario, null);
  assert.equal(cambio.dni_nie_pasaporte, actual.dni_nie_pasaporte);
});
