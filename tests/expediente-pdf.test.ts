import assert from "node:assert/strict";
import test from "node:test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { expedienteEjemplo, fechaEjemplo } from "./fixtures/ficha-alumno";
import {
  seleccionarFichaPdf,
  nombreArchivoFicha,
} from "../src/lib/pdf/ficha-alumno";
import { generarPdfExpediente } from "../src/lib/pdf/expediente";

test("el contrato PDF no arrastra campos internos, URLs privadas ni notas sin selección expresa", () => {
  const datos = seleccionarFichaPdf(expedienteEjemplo, fechaEjemplo);
  assert.equal(datos.notas, null);
  const serializado = JSON.stringify(datos);
  for (const campo of [
    "urlFoto",
    "usuarioId",
    "autor_id",
    "revisiones",
    "created_at",
    "id",
    "notas generales",
  ])
    assert.ok(!Object.hasOwn(datos.alumno, campo));
  assert.ok(!serializado.includes("Versión antigua privada"));
  assert.ok(!serializado.includes(expedienteEjemplo.alumno.notas!));
  const internas = seleccionarFichaPdf(expedienteEjemplo, fechaEjemplo, true, [
    ...expedienteEjemplo.observaciones,
    {
      ...expedienteEjemplo.observaciones[0],
      anulada: true,
      contenido: "No exportar anulación",
    },
  ]);
  assert.equal(internas.notas?.observaciones.length, 2);
  assert.equal(
    internas.notas?.observaciones[1].actualizada,
    "2026-10-18T16:30:00Z",
  );
  assert.ok(!JSON.stringify(internas).includes("No exportar anulación"));
  assert.ok(!JSON.stringify(internas).includes("Versión antigua privada"));
  assert.match(
    nombreArchivoFicha("María\r\n", 'Álvarez / "Apellido"'),
    /^Ficha-Maria-Alvarez-Apellido\.pdf$/,
  );
});

test("la ficha genera A4 con fuentes incrustadas y continúa notas extensas sin perder páginas", async () => {
  const [regular, negrita, escudo] = await Promise.all([
    readFile("docs/plantillas/expediente/fuentes/NotoSans-Regular.ttf"),
    readFile("docs/plantillas/expediente/fuentes/NotoSans-Bold.ttf"),
    readFile("public/logo-cd-stella-maris.png"),
  ]);
  const base = seleccionarFichaPdf(expedienteEjemplo, fechaEjemplo);
  base.alumno.nombre = "Ángela María";
  const simple = await generarPdfExpediente(base, { regular, negrita, escudo });
  const pdf = await PDFDocument.load(simple);
  assert.equal(pdf.getPageCount(), 1);
  assert.equal(pdf.getPage(0).getWidth(), 595.28);
  assert.equal(pdf.getPage(0).getHeight(), 841.89);
  const larga = seleccionarFichaPdf(expedienteEjemplo, fechaEjemplo, true);
  larga.notas!.observaciones[0].contenido =
    "Trabajo técnico y coordinación. ".repeat(800) + " FIN DEL SEGUIMIENTO";
  const bytes = await generarPdfExpediente(larga, { regular, negrita, escudo });
  assert.ok((await PDFDocument.load(bytes)).getPageCount() > 3);
  if (process.env.FICHA_PDF_MUESTRA) {
    await mkdir(".local/verificacion/pdf-expediente", { recursive: true });
    await writeFile(
      ".local/verificacion/pdf-expediente/nota-extensa.pdf",
      bytes,
    );
    await writeFile(
      ".local/verificacion/pdf-expediente/ficha-basica.pdf",
      simple,
    );
  }
});
