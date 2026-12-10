import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import JSZip from "jszip";
import { excluirFestivos } from "../src/lib/calendario/festivos";
import { generarExcelAsistencias, type ConfiguracionExcelAsistencia } from "../src/lib/excel/asistencia-workbook";

const fechas = ["2026-10-09", "2026-10-12", "2026-10-13"];
const configuracion: ConfiguracionExcelAsistencia = {
  actividad: "Gimnasia Acrobática", sede: "Stella Maris", mes: "Octubre 2026",
  dias: "Lunes y Viernes", profesor: "Entrenador", grupo: "Escuela",
  pestanas: ["Escuela", "Club"].map(nombre => ({
    nombre, minutosSemanales: 240, fechas,
    filas: [{ nombre: "Gimnasta de referencia", telefono: "", presentes: fechas, observaciones: "" }],
  })),
};

test("excluye festivos de todos los grupos sin modificar los registros históricos", () => {
  const originales = [
    { grupo_id: "escuela", fecha: "2026-10-12", estado: "presente" },
    { grupo_id: "club", fecha: "2026-10-12", estado: "justificado" },
    { grupo_id: "club", fecha: "2026-10-13", estado: "presente" },
  ];
  const copia = structuredClone(originales);
  assert.deepEqual(excluirFestivos(originales, new Set(["2026-10-12"])), [originales[2]]);
  assert.deepEqual(originales, copia);
  assert.deepEqual(excluirFestivos(originales, new Set()), originales);
});

test("el Excel omite la columna festiva en cada pestaña y conserva fechas, marcas y dibujos", async () => {
  const plantilla = fs.readFileSync("docs/plantillas/PLANTILLA_ASISTENCIA POR SUBGRUPOS.xlsx");
  const zip = await JSZip.loadAsync(await generarExcelAsistencias(plantilla, { ...configuracion, fechasFestivas: ["2026-10-12"] }));
  for (const numero of [1, 2]) {
    const hoja = await zip.file(`xl/worksheets/sheet${numero}.xml`)!.async("string");
    assert.ok(hoja.includes("09/10") && hoja.includes("13/10"));
    assert.ok(!hoja.includes("12/10"));
    assert.equal((hoja.match(/<t[^>]*>X<\/t>/g) ?? []).length, 2);
    assert.ok(zip.file(`xl/drawings/drawing${numero}.xml`));
  }
  assert.deepEqual(configuracion.pestanas[0].fechas, fechas);
});

test("un mes con todas las sesiones festivas exporta sin fechas ni marcas residuales", async () => {
  const plantilla = fs.readFileSync("docs/plantillas/PLANTILLA_ASISTENCIA POR SUBGRUPOS.xlsx");
  const zip = await JSZip.loadAsync(await generarExcelAsistencias(plantilla, { ...configuracion, fechasFestivas: fechas }));
  const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  assert.ok(!/09\/10|12\/10|13\/10/.test(hoja));
  assert.equal((hoja.match(/<t[^>]*>X<\/t>/g) ?? []).length, 0);
  assert.ok(hoja.includes("Gimnasta de referencia"));
});
