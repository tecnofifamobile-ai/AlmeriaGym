import assert from "node:assert/strict";
import test from "node:test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import {
  componerExpedienteGrupo,
  nombreArchivoGrupoPdf,
} from "../src/lib/grupos/expedienteGrupo";
import { generarPdfGrupo } from "../src/lib/pdf/expediente-grupo";
import {
  gruposEjemplo,
  matriculasEjemplo,
  matriculaEjemplo,
  emisionGrupoEjemplo,
} from "./fixtures/expediente-grupo";

const opciones = { contactos: false, conservadas: false };
test("el grupo cuenta personas distintas, respeta solapamientos y no suma las matrículas duplicadas", () => {
  const datos = componerExpedienteGrupo(
    gruposEjemplo,
    matriculasEjemplo,
    "escuela",
    emisionGrupoEjemplo,
    opciones,
  )!;
  assert.equal(datos.total, 8);
  assert.equal(datos.pruebas, 2);
  assert.equal(
    datos.unidades.reduce((n, u) => n + u.personas.length, 0),
    9,
  );
  assert.equal(datos.pico, 5);
  assert.deepEqual(
    datos.tramos
      .filter((t) => t.dia === "Lunes")
      .map((t) => [t.inicio, t.fin, t.personas, t.pruebas]),
    [
      ["16:00", "17:00", 2, 1],
      ["17:00", "18:00", 4, 1],
    ],
  );
  assert.ok(
    datos.unidades.every((u) => u.personas.every((p) => !p.contactos.length)),
  );
  const conContactos = componerExpedienteGrupo(
    gruposEjemplo,
    matriculasEjemplo,
    "escuela",
    emisionGrupoEjemplo,
    { ...opciones, contactos: true },
  )!;
  assert.deepEqual(conContactos.unidades[0].personas[0].contactos, [
    "600000001",
    "600000002",
  ]);
  const duplicadas = [
    ...matriculasEjemplo,
    { ...matriculasEjemplo[0], id: "duplicada" },
    { ...matriculasEjemplo[0], id: "otro-grupo", grupo_id: "mj" },
  ];
  const sinDuplicar = componerExpedienteGrupo(
    gruposEjemplo,
    duplicadas,
    "escuela",
    emisionGrupoEjemplo,
    opciones,
  )!;
  assert.equal(sinDuplicar.total, 8);
  assert.equal(sinDuplicar.tramos.find((t) => t.dia === "Martes")?.personas, 5);
  assert.equal(
    sinDuplicar.unidades
      .find((u) => u.nombre === "Escuela L - X")
      ?.personas.find((p) => p.id === "a")?.minutos,
    240,
  );
  assert.equal(
    nombreArchivoGrupoPdf('Escuela "M / J"'),
    "Expediente-grupo-Escuela-M-J.pdf",
  );
});

test("horario individual, cambio de personas con igual cantidad, inactivos y grupos cerrados no falsean la ocupación", () => {
  const grupo = {
    ...gruposEjemplo[1],
    dias: ["Lunes"],
    horarios: { Lunes: { hora_inicio: "16:00", hora_fin: "18:00" } },
  };
  const a = matriculaEjemplo("a", "lx", "Ada", "16:00", "17:00");
  const b = matriculaEjemplo("b", "lx", "Bruno", "17:00", "18:00");
  const c = matriculaEjemplo("c", "lx", "Celia");
  c.horarios = { Martes: { hora_inicio: "18:00", hora_fin: "19:00" } };
  const malo = matriculaEjemplo(
    "malo",
    "lx",
    "Horario pendiente",
    "18:00",
    "17:00",
  );
  const inactivo = matriculaEjemplo("inactivo", "lx", "Conservado");
  inactivo.gimnasta!.activo = false;
  const entrada = [a, b, c, malo, inactivo];
  const antes = structuredClone(entrada);
  const datos = componerExpedienteGrupo(
    [gruposEjemplo[0], grupo],
    entrada,
    "escuela",
    emisionGrupoEjemplo,
    { ...opciones, conservadas: true },
  )!;
  const heredado = matriculaEjemplo("heredado", "lx", "Heredado");
  heredado.hora_inicio = null;
  heredado.hora_fin = null;
  const sinDiasDeclarados = componerExpedienteGrupo(
    [gruposEjemplo[0], { ...grupo, dias: [] }],
    [heredado],
    "lx",
    emisionGrupoEjemplo,
    opciones,
  )!;
  assert.equal(sinDiasDeclarados.tramos[0].personas, 1);
  assert.equal(sinDiasDeclarados.unidades[0].personas[0].minutos, 120);
  assert.equal(datos.total, 4);
  const hijoArchivado = {
    ...grupo,
    id: "subgrupo-antiguo",
    padre_id: "lx",
    estado: "archivado",
  };
  const conHistoricos = componerExpedienteGrupo(
    [gruposEjemplo[0], grupo, hijoArchivado],
    entrada,
    "escuela",
    emisionGrupoEjemplo,
    opciones,
  )!;
  assert.equal(
    conHistoricos.unidades.length,
    1,
    "un hijo archivado no convierte al grupo de entrenamiento vigente en contenedor",
  );
  assert.equal(
    conHistoricos.tramos.find((t) => t.dia === "Lunes")?.personas,
    1,
  );
  assert.equal(datos.sinHorario, 1);
  assert.equal(datos.conservadas[0].personas.length, 1);
  assert.deepEqual(
    datos.tramos
      .filter((t) => t.dia === "Lunes")
      .map((t) => [t.inicio, t.fin, t.personas]),
    [
      ["16:00", "17:00", 1],
      ["17:00", "18:00", 1],
    ],
  );
  assert.equal(datos.tramos.find((t) => t.dia === "Martes")?.personas, 1);
  assert.deepEqual(
    entrada,
    antes,
    "preparar el documento no aplica cambios a las matrículas",
  );
  const cerrado = { ...grupo, estado: "archivado" };
  const historico = componerExpedienteGrupo(
    [gruposEjemplo[0], cerrado],
    entrada,
    "lx",
    emisionGrupoEjemplo,
    opciones,
  )!;
  assert.equal(historico.total, 0);
  assert.equal(historico.tramos.length, 0);
  assert.equal(historico.conservadas[0].personas.length, 5);
  const categoriaCerrada = { ...gruposEjemplo[0], estado: "archivado" };
  const archivoCompleto = componerExpedienteGrupo(
    [categoriaCerrada, cerrado],
    entrada,
    "escuela",
    emisionGrupoEjemplo,
    opciones,
  )!;
  assert.equal(archivoCompleto.total, 0);
  assert.equal(archivoCompleto.conservadas[0].personas.length, 5);
  const contenedor = componerExpedienteGrupo(
    gruposEjemplo,
    [matriculaEjemplo("sin-grupo", "escuela", "Pendiente")],
    "escuela",
    emisionGrupoEjemplo,
    opciones,
  )!;
  assert.equal(contenedor.total, 1);
  assert.equal(contenedor.sinGrupo.length, 1);
  assert.equal(contenedor.tramos.length, 0);
});

test("el PDF de grupo usa A4 vertical y continúa el directorio de integrantes", async () => {
  const datos = componerExpedienteGrupo(
    gruposEjemplo,
    matriculasEjemplo,
    "escuela",
    emisionGrupoEjemplo,
    opciones,
  )!;
  datos.unidades[0].personas = Array.from({ length: 60 }, (_, i) => ({
    ...datos.unidades[0].personas[0],
    id: String(i),
    nombre: `Apellido compuesto de ejemplo ${i}, Nombre`,
  }));
  const [regular, negrita, escudo] = await Promise.all([
    readFile("docs/plantillas/expediente/fuentes/NotoSans-Regular.ttf"),
    readFile("docs/plantillas/expediente/fuentes/NotoSans-Bold.ttf"),
    readFile("public/logo-cd-stella-maris.png"),
  ]);
  const bytes = await generarPdfGrupo(datos, {
    regular,
    negrita,
    escudo,
    ejemplo: true,
  });
  const pdf = await PDFDocument.load(bytes);
  assert.ok(pdf.getPageCount() >= 4);
  assert.equal(pdf.getPage(0).getWidth(), 595.28);
  assert.equal(pdf.getPage(0).getHeight(), 841.89);
  if (process.env.GRUPO_PDF_MUESTRA) {
    await mkdir(".local/verificacion/pdf-grupo", { recursive: true });
    await writeFile(".local/verificacion/pdf-grupo/listado-extenso.pdf", bytes);
  }
});
