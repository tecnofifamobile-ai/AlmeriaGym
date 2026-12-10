import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import JSZip from "jszip";
import { DOMParser } from "@xmldom/xmldom";
import {
  compararControles,
  minutosHorario,
  precioSituacion,
  nombreGrupoControl,
  aclaracionTarifaControl,
  antecedentesActualizados,
  referenciaPagoValida,
  type InstantaneaControl,
  type SituacionControl,
} from "../src/lib/modificaciones/control";
import { escribirCelda } from "../src/lib/excel/asistencia-workbook";
import { generarExcelModificaciones } from "../src/lib/excel/modificaciones-workbook";
import { importesCombinadoCobros } from "../src/lib/modificaciones/pagos";

const persona: SituacionControl = {
  id: "alumno",
  nombre: "Apellido, Nombre",
  telefono: "600000000",
  grupos: "Escuela",
  minutos: 120,
  precio: 30,
  horario: "Lunes 16:00–18:00",
  activo: true,
  prueba: false,
};
const foto = (
  filas: SituacionControl[],
  anotaciones: InstantaneaControl["anotaciones"] = [],
): InstantaneaControl => ({
  version: 1,
  grupo: {
    id: "grupo",
    nombre: "Grupo de Escuela",
    sede: "Stella Maris",
    profesor: "Profesora",
    dias: "Lunes y Miércoles",
  },
  fecha: "2026-10-27",
  mes: "2026-10",
  filas,
  avisos: [],
  anotaciones,
});

test("se conserva la referencia del último envío, con pago anterior y cuota actual sin falsas modificaciones por periodo", async () => {
  const base = foto([persona, { ...persona, id: "sin-cambio" }]);
  const actual: InstantaneaControl = {
    ...foto([
      { ...persona, horario: "Martes 17–18" },
      { ...persona, id: "sin-cambio" },
    ]),
    mes: "2026-11",
    pagoAnterior: {
      version: 1,
      controlId: "base",
      periodo: "Combinado septiembre/octubre",
      importes: { alumno: 45, "sin-cambio": 45 },
    },
  };
  assert.equal(referenciaPagoValida(actual, "base"), true);
  assert.equal(referenciaPagoValida(actual, "otra-base"), false);
  assert.equal(referenciaPagoValida(base), false);
  const cambios = compararControles(base, actual);
  assert.equal(cambios.length, 1);
  assert.equal(cambios[0].anterior?.importePago, 45);
  assert.equal(cambios[0].actual?.precio, 30);
  assert.equal(
    base.filas[0].precio,
    30,
    "la tarifa normalizada de la referencia no se reescribe",
  );
  assert.equal(
    compararControles(base, { ...actual, mes: "2026-12" }).length,
    1,
    "cambiar de mes no avanza el último control enviado",
  );
  assert.equal(
    compararControles(actual, { ...actual, pagoAnterior: undefined }).length,
    0,
    "confirmar el envío sí avanza la referencia",
  );
  const archivo = await generarExcelModificaciones(
    readFileSync(
      "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
    ),
    base,
    actual,
  );
  const zip = await JSZip.loadAsync(archivo);
  const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  assert.match(hoja, /<c r="M8"[^>]*><v>45<\/v>/);
  assert.match(hoja, /<c r="S8"[^>]*><v>30<\/v>/);
  assert.ok(hoja.includes("SITUACIÓN ANTERIOR"));
  assert.ok(!hoja.includes("MES ANTERIOR"));
});

test("los importes anteriores comparten Cobros: combinado, incorporaciones y pruebas sin cobro", () => {
  const horarios = {
    Martes: { hora_inicio: "16:00", hora_fin: "17:00" },
    Jueves: { hora_inicio: "16:00", hora_fin: "17:00" },
  };
  const grupos = [
    {
      id: "escuela",
      estado: "activo",
      dias: ["Martes", "Jueves"],
      horarios,
      gimnastas: ["normal", "comienza", "prueba"].map((id) => ({
        id,
        grupo_id: "escuela",
        gimnasta_id: id,
        horarios,
        hora_inicio: null,
        hora_fin: null,
        gimnasta: {
          id,
          activo: true,
          en_prueba: false,
          fecha_inactivacion: null,
        },
      })),
    },
  ];
  const pagos = importesCombinadoCobros(
    grupos,
    [],
    new Set(["escuela"]),
    new Set(["prueba"]),
    [
      { gimnasta_id: "normal", fecha: "2026-09-17" },
      { gimnasta_id: "prueba", fecha: "2026-09-17" },
    ],
  );
  assert.equal(pagos.normal, 45);
  assert.equal(pagos.comienza, 30);
  assert.equal(pagos.prueba, 0);
});

test("la cabecera muestra el mes elegido, sin corte, y conserva la fecha interna y los meses históricos", async () => {
  const plantilla = readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
  );
  for (const [mes, etiqueta] of [
    ["2026-11", "Noviembre 2026"],
    ["2026-12", "Diciembre 2026"],
    ["2027-01", "Enero 2027"],
    ["2026-10", "Octubre 2026"],
  ]) {
    const actual = { ...foto([persona]), fecha: "2026-10-30", mes };
    const archivo = await generarExcelModificaciones(
      plantilla,
      foto([]),
      actual,
    );
    const zip = await JSZip.loadAsync(archivo);
    const dibujo = await zip.file("xl/drawings/drawing1.xml")!.async("string");
    const campoMes = dibujo
      .match(
        /<xdr:(?:twoCellAnchor|oneCellAnchor)\b[^>]*>[\s\S]*?<\/xdr:(?:twoCellAnchor|oneCellAnchor)>/g,
      )
      ?.find((ancla) =>
        /<xdr:from>[\s\S]*?<xdr:col>5<\/xdr:col>[\s\S]*?<xdr:row>1<\/xdr:row>[\s\S]*?<\/xdr:from>/.test(
          ancla,
        ),
      );
    assert.ok(campoMes);
    assert.ok(campoMes.includes(etiqueta));
    assert.ok(!campoMes.includes("corte"));
    assert.ok(!campoMes.includes(actual.fecha));
    assert.equal(actual.fecha, "2026-10-30");
    assert.equal(actual.mes, mes);
    if (process.env.CONTROL_EXCEL_SAMPLE && mes === "2026-11") {
      mkdirSync(".local/verificacion", { recursive: true });
      writeFileSync(".local/verificacion/control-mes-noviembre.xlsx", archivo);
    }
  }
});

test("las bajas recuperadas no desaparecen aunque la ficha y la referencia reconstruida no las contengan", async () => {
  const base = foto([]);
  const actual = foto([]);
  actual.idsClub = [];
  actual.antecedentes = [
    {
      id: "evidencia-1",
      situacion: { ...persona, id: "borrada", minutos: 600, precio: 95 },
      fuente: "Control anterior verificado",
      constatadaHasta: "2026-10-20",
      fechaBaja: null,
    },
  ];
  const cambios = compararControles(base, actual);
  assert.equal(cambios.length, 1);
  assert.equal(cambios[0].tipo, "Baja");
  assert.equal(cambios[0].anterior?.precio, 95);
  assert.equal(cambios[0].actual, null);
  assert.equal(base.filas.length, 0, "la referencia original no se reescribe");
  assert.equal(
    compararControles(actual, actual).length,
    0,
    "no reaparece al aplicar el control",
  );
  assert.equal(
    compararControles(base, { ...actual, fecha: "2026-10-19" }).length,
    0,
    "no se inventa una baja anterior a la evidencia",
  );
  assert.equal(
    compararControles(
      foto([{ ...persona, id: "borrada", precio: 54 }]),
      actual,
    )[0].anterior?.precio,
    54,
    "prevalece la referencia guardada",
  );
  const prueba = {
    ...actual,
    antecedentes: actual.antecedentes.map((a) => ({
      ...a,
      situacion: { ...a.situacion, prueba: true, precio: 0 },
    })),
  };
  assert.equal(
    compararControles(base, prueba).length,
    0,
    "una prueba documental no se convierte en cuota pagada",
  );
  const plantilla = readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
  );
  const archivo = await generarExcelModificaciones(plantilla, base, actual);
  const zip = await JSZip.loadAsync(archivo);
  const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  assert.match(hoja, /<c r="M8"[^>]*><v>95<\/v>/);
  assert.ok(!hoja.includes("OBSERVACIONES"));
  assert.ok(!hoja.includes("Control anterior verificado"));
  assert.equal(actual.antecedentes[0].fuente, "Control anterior verificado");
  assert.ok(
    !hoja.includes("Ahora: Salida del club"),
    "evita repetir la nota de baja",
  );
  const dibujo = await zip.file("xl/drawings/drawing1.xml")!.async("string");
  assert.equal(
    [
      ...dibujo.matchAll(
        /<xdr:from>[\s\S]*?<xdr:col>(1[4-9])<\/xdr:col>[\s\S]*?<xdr:row>7<\/xdr:row>/g,
      ),
    ].length,
    6,
  );
  if (process.env.CONTROL_EXCEL_SAMPLE) {
    mkdirSync(".local/verificacion", { recursive: true });
    writeFileSync(".local/verificacion/control-baja-recuperada.xlsx", archivo);
  }
});

test("una salida automática queda en la tabla financiera sin observaciones redundantes", async () => {
  const base = foto([persona]);
  const actual = foto(
    [{ ...persona, activo: false }],
    [
      {
        tipo: "baja",
        alumnoId: persona.id,
        nombre: persona.nombre,
        fecha: "2026-10-20",
        texto: "Salida del club",
      },
    ],
  );
  const archivo = await generarExcelModificaciones(
    readFileSync(
      "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
    ),
    base,
    actual,
  );
  const hoja = await (
    await JSZip.loadAsync(archivo)
  )
    .file("xl/worksheets/sheet1.xml")!
    .async("string");
  assert.ok(!hoja.includes("Salida del club"));
  assert.ok(!hoja.includes("OBSERVACIONES"));
  assert.match(hoja, /<c r="M8"[^>]*><v>30<\/v>/);
});

test("una persona sin grupo acreditado no se imputa a una categoría por aparecer en un documento", () => {
  const sinGrupo = { ...persona, grupos: " " };
  assert.deepEqual(compararControles(foto([]), foto([sinGrupo])), []);
  assert.deepEqual(compararControles(foto([sinGrupo]), foto([])), []);
  const actual = foto([]);
  actual.idsClub = [];
  actual.antecedentes = [
    {
      id: "fuente-sin-grupo",
      situacion: sinGrupo,
      fuente: "Listado externo",
      constatadaHasta: "2026-10-20",
      fechaBaja: null,
    },
  ];
  assert.deepEqual(compararControles(foto([]), actual), []);
});

test("compartir teléfono no fusiona identidades ni sustituye la ficha de la plataforma", () => {
  const segunda = {
    ...persona,
    id: "otra-persona",
    nombre: "Otro apellido, Otro nombre",
  };
  const cambios = compararControles(foto([persona]), foto([persona, segunda]));
  assert.equal(cambios.length, 1);
  assert.equal(cambios[0].id, segunda.id);
  assert.equal(cambios[0].tipo, "Alta");
  assert.equal(cambios[0].actual?.nombre, segunda.nombre);
  assert.equal(
    compararControles(foto([persona, segunda]), foto([persona, segunda]))
      .length,
    0,
  );
});

test("corregir una cuota recuperada invalida el borrador aunque el identificador de la evidencia sea el mismo", () => {
  const evidencia = {
    id: "misma-evidencia",
    situacion: { ...persona, minutos: 0, precio: null },
    fuente: "Archivo de la plataforma",
    constatadaHasta: "2026-10-20",
    fechaBaja: null,
  };
  const anterior = { ...foto([]), antecedentes: [evidencia] };
  const vigente = {
    ...foto([]),
    antecedentes: [
      { ...evidencia, situacion: { ...persona, minutos: 240, precio: 54 } },
    ],
  };
  assert.equal(antecedentesActualizados(anterior, vigente), false);
  assert.equal(antecedentesActualizados(vigente, vigente), true);
  assert.equal(antecedentesActualizados(foto([]), vigente), false);
});

test("Escuela y Club comparten la exclusión de todas las observaciones automáticas", async () => {
  const anterior = { ...persona, minutos: 240, precio: 54 };
  const plantilla = readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
  );
  for (const categoria of ["Grupo de Escuela", "Grupo de Club"]) {
    const base = foto([anterior, { ...persona, id: "tramo" }]);
    const actual = foto(
      [
        { ...persona, precioMes: 54 },
        { ...persona, id: "nueva" },
        { ...persona, id: "tramo", horario: "Lunes 17:00–19:00" },
      ],
      [
        {
          tipo: "baja",
          alumnoId: "borrada",
          nombre: "Baja, Ejemplo",
          fecha: "2026-10-20",
          texto: "Salida del club",
        },
        {
          alumnoId: persona.id,
          nombre: persona.nombre,
          fecha: "2026-10-20",
          texto: "Evento antiguo sin clasificar",
        },
      ],
    );
    actual.grupo.nombre = categoria;
    actual.avisos = ["Aviso técnico para revisión interna"];
    actual.antecedentes = [
      {
        id: "evidencia",
        situacion: { ...persona, id: "borrada" },
        fuente: "Documento recuperado",
        constatadaHasta: "2026-10-20",
        fechaBaja: null,
        nota: "Procedencia y detalles de auditoría",
      },
    ];
    const zip = await JSZip.loadAsync(
      await generarExcelModificaciones(plantilla, base, actual),
    );
    const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    const libro = await zip.file("xl/workbook.xml")!.async("string");
    assert.equal(compararControles(base, actual).length, 4);
    for (const texto of [
      "OBSERVACIONES",
      "Antes:",
      "Incorporación al control",
      "regla del día 10",
      "Documento recuperado",
      "Salida del club",
      "Aviso técnico",
      "Evento antiguo",
      "Lunes 17:00–19:00",
    ])
      assert.ok(!hoja.includes(texto), `${categoria}: ${texto}`);
    assert.match(hoja, /<dimension ref="A1:T11"/);
    assert.ok(libro.includes("$A$1:$T$11"));
    assert.ok(libro.includes(`<sheet name="${categoria}"`));
    assert.ok(libro.includes(`&apos;${categoria}&apos;!$A$1:$T$11`));
    assert.ok(libro.includes(`&apos;${categoria}&apos;!$1:$4`));
    const propiedades = await zip.file("docProps/app.xml")!.async("string");
    assert.ok(propiedades.includes(`<vt:lpstr>${categoria}</vt:lpstr>`));
    assert.ok(hoja.includes("2 hh/ss"));
    assert.ok(hoja.includes("4 hh/ss"));
    assert.ok(!hoja.includes("h/sem"));
    assert.match(hoja, /<c r="I5"[^>]*>[\s\S]*?SITUACIÓN ANTERIOR/);
    assert.match(hoja, /<c r="O5"[^>]*>[\s\S]*?SITUACIÓN ACTUAL/);
    assert.equal(actual.avisos.length, 1, "el aviso interno no se borra");
    assert.equal(
      actual.antecedentes.length,
      1,
      "se conserva la evidencia de la baja",
    );
  }
});

test("las notas manuales nuevas se exportan sin repetir las aplicadas ni generar filas vacías", async () => {
  const previa = {
    tipo: "manual" as const,
    alumnoId: persona.id,
    nombre: persona.nombre,
    fecha: "2026-10-01",
    texto: "Acuerdo anterior",
  };
  const nueva = {
    ...previa,
    fecha: "2026-10-20",
    texto: "Descuento autorizado por dirección",
  };
  const vacia = { ...nueva, texto: "  " };
  const base = foto([persona], [previa]);
  const actual = foto([persona], [previa, nueva, vacia]);
  const zip = await JSZip.loadAsync(
    await generarExcelModificaciones(
      readFileSync(
        "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
      ),
      base,
      actual,
    ),
  );
  const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  assert.match(hoja, /OBSERVACIONES/);
  assert.match(hoja, /Descuento autorizado por dirección/);
  assert.ok(!hoja.includes("Acuerdo anterior"));
  assert.match(hoja, /<dimension ref="A1:T11"/);
});

test("los traslados figuran en el destino y la retirada de origen no se convierte en baja del club", async () => {
  const origen = { ...persona, grupos: "Escuela L - X" };
  const destino = {
    ...persona,
    grupos: "Tecnificación",
    minutos: 240,
    precio: 54,
  };
  const retirada = { ...foto([]), idsClub: [persona.id] };
  const alta = foto([destino]);
  assert.equal(
    compararControles(foto([origen]), retirada)[0].tipo,
    "Retirada del grupo",
  );
  assert.equal(compararControles(foto([]), alta)[0].tipo, "Alta");
  const cambioInterno = compararControles(
    foto([origen]),
    foto([{ ...origen, grupos: "Escuela V" }]),
  )[0];
  assert.equal(cambioInterno.tipo, "Cambio");
  assert.equal(cambioInterno.anterior?.grupos, "Escuela L - X");
  assert.equal(cambioInterno.actual?.grupos, "Escuela V");
  const plantilla = readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
  );
  for (const [base, actual, grupo, columna] of [
    [foto([origen]), retirada, "Escuela L - X", "I"],
    [foto([]), alta, "Tecnificación", "O"],
  ] as const) {
    const zip = await JSZip.loadAsync(
      await generarExcelModificaciones(plantilla, base, actual),
    );
    const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    assert.match(
      hoja,
      new RegExp(`<c r="${columna}8"[^>]*>[\\s\\S]*?${grupo}`),
    );
    assert.ok(!hoja.includes("OBSERVACIONES"));
  }
});

test("sin observaciones el Excel termina en la última modificación, incluso vacío", async () => {
  const plantilla = readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
  );
  for (const cantidad of [0, 2]) {
    const anteriores = Array.from({ length: cantidad }, (_, i) => ({
      ...persona,
      id: `ficha${i}`,
    }));
    const actuales = anteriores.map((p) => ({ ...p, precio: 0, prueba: true }));
    const zip = await JSZip.loadAsync(
      await generarExcelModificaciones(
        plantilla,
        foto(anteriores),
        foto(actuales),
      ),
    );
    const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    const libro = await zip.file("xl/workbook.xml")!.async("string");
    assert.ok(!hoja.includes("OBSERVACIONES"));
    assert.match(hoja, new RegExp(`<dimension ref="A1:T${7 + cantidad}"`));
    assert.ok(!hoja.includes(`<row r="${8 + cantidad}"`));
    assert.ok(libro.includes(`$A$1:$T$${7 + cantidad}`));
    assert.equal(
      [...hoja.matchAll(/<mergeCell ref="C(\d+):F\d+"/g)].filter(
        (m) => Number(m[1]) >= 8,
      ).length,
      cantidad,
    );
  }
});

test("constar en la tabla principal del cobro anterior prevalece sobre fechas técnicas antiguas", () => {
  const filas = Array.from({ length: 5 }, (_, i) => ({
    ...persona,
    id: `ya-incluida-${i}`,
  }));
  const base = foto(filas);
  base.fecha = "2026-09-16";
  const actual = foto(filas);
  actual.altasHistoricas = filas.map((f) => ({
    id: f.id,
    fechaRegistro: "2026-10-20",
    primeraAsistencia: "2026-10-20",
  }));
  const cambios = compararControles(base, actual);
  assert.equal(cambios.length, 0);
  assert.equal(compararControles(actual, actual).length, 0);
});

test("las pruebas sin cobro no cuentan como cuota anterior ni generan un alta hasta pagar", () => {
  const prueba = { ...persona, prueba: true, precio: 0 };
  assert.deepEqual(compararControles(foto([prueba]), foto([prueba])), []);
  assert.deepEqual(compararControles(foto([]), foto([prueba])), []);
  const cambios = compararControles(foto([prueba]), foto([persona]));
  assert.equal(cambios[0].tipo, "Alta");
  assert.equal(cambios[0].anterior, null);
  assert.equal(cambios[0].actual?.precio, 30);
});

test("el cambio posterior al día 10 explica la cuota vigente y la siguiente sin cambiar el importe", () => {
  const datos = { ...persona, minutos: 360, precio: 54 };
  const nota = aclaracionTarifaControl(datos, "2026-10");
  assert.match(nota!, /El cobro de octubre de 2026 conserva 54/);
  assert.match(nota!, /70 €\/mes desde noviembre de 2026/);
  assert.equal(datos.precio, 54);
  assert.equal(
    aclaracionTarifaControl({ ...datos, precio: 70 }, "2026-10"),
    null,
  );
});

test("las nuevas cuotas son mensualidades completas y el cobro ya hecho se informa aparte", async () => {
  const tarifas = [
    [2, 30],
    [3, 42],
    [4, 54],
    [6, 70],
    [8, 80],
    [9, 90],
    [10, 95],
    [11, 105],
    [12, 110],
    [13, 120],
    [14, 125],
    [15, 135],
    [16, 145],
    [17, 155],
    [18, 165],
    [20, 180],
  ];
  for (const [horas, euros] of tarifas)
    assert.equal(precioSituacion(horas * 60), euros);
  const actual = { ...persona, precioMes: 54 };
  const nota = aclaracionTarifaControl(actual, "2026-10");
  assert.match(nota!, /nueva cuota de 30 €\/mes desde noviembre/);
  assert.match(nota!, /octubre de 2026 conserva 54/);
  const plantilla = readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
  );
  const datos = await generarExcelModificaciones(
    plantilla,
    foto([
      {
        ...persona,
        minutos: 240,
        precio: 54,
        horario: "Martes y jueves 16:00–18:00",
      },
    ]),
    foto([actual]),
  );
  const zip = await JSZip.loadAsync(datos);
  const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  assert.match(hoja, /<c r="M8"[^>]*><v>54<\/v>/);
  assert.match(hoja, /<c r="S8"[^>]*><v>30<\/v>/);
  assert.ok(!hoja.includes("alta histórica"));
  if (process.env.CONTROL_EXCEL_SAMPLE) {
    mkdirSync(".local/verificacion", { recursive: true });
    writeFileSync(".local/verificacion/control-cuotas-nuevas.xlsx", datos);
  }
});

test("control: conserva bajas, altas, cambios de horario sin cambio de precio y diferencias de tarifa", () => {
  const base = foto([
    persona,
    { ...persona, id: "baja" },
    { ...persona, id: "tarifa" },
  ]);
  const actual = foto([
    { ...persona, horario: "Martes 16:00–18:00" },
    { ...persona, id: "baja", activo: false },
    { ...persona, id: "tarifa", precio: 54 },
    { ...persona, id: "alta" },
  ]);
  const cambios = compararControles(base, actual);
  assert.equal(cambios.length, 4);
  assert.equal(cambios.find((c) => c.id === "baja")?.tipo, "Baja");
  assert.equal(cambios.find((c) => c.id === "alta")?.tipo, "Alta");
  assert.equal(compararControles(actual, actual).length, 0);
});
test("el control usa el cambio neto y el historial intermedio permanece en el expediente", () => {
  const base = foto([persona]);
  const actual = foto(
    [persona],
    [
      {
        alumnoId: persona.id,
        nombre: persona.nombre,
        fecha: "2026-10-01",
        texto: "Cambio anterior",
      },
    ],
  );
  assert.equal(compararControles(base, actual).length, 0);
  assert.equal(compararControles(actual, actual).length, 0);
  assert.ok(
    Number.isNaN(
      minutosHorario({ Lunes: { hora_inicio: "18:00", hora_fin: "16:00" } }),
    ),
  );
  assert.equal(precioSituacion(NaN), null);
  assert.equal(precioSituacion(240), 54);
});
test("plantilla de modificaciones: datos numéricos, bajas tachadas, cabecera/escudo intactos y crecimiento sin muestras antiguas", async () => {
  const plantilla = readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
  );
  const base = foto([
    { ...persona, id: "baja", nombre: "Alumno, Baja" },
    persona,
  ]);
  for (const cantidad of [1, 40]) {
    const actual = foto(
      Array.from({ length: cantidad }, (_, i) => ({
        ...persona,
        id: i ? `nuevo${i}` : persona.id,
        nombre: i ? `Ejemplo, Alta ${i}` : "Alumno, Horario",
        minutos: 240,
        precio: 54,
      })),
      [
        {
          alumnoId: persona.id,
          nombre: persona.nombre,
          fecha: "2026-10-01",
          tipo: "manual",
          texto: "Acuerdo de cobro autorizado. ".repeat(20),
        },
      ],
    );
    actual.bajasClub = ["baja"];
    const datos = await generarExcelModificaciones(plantilla, base, actual);
    const zip = await JSZip.loadAsync(datos);
    const original = await JSZip.loadAsync(plantilla);
    const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    const dibujo = await zip.file("xl/drawings/drawing1.xml")!.async("string");
    const libro = await zip.file("xl/workbook.xml")!.async("string");
    assert.deepEqual(
      await zip.file("xl/media/image1.png")!.async("uint8array"),
      await original.file("xl/media/image1.png")!.async("uint8array"),
    );
    assert.equal(
      hoja.match(/<sheetData>([\s\S]*?)<row r="8"/)?.[1],
      escribirCelda(
        escribirCelda(
          await original.file("xl/worksheets/sheet1.xml")!.async("string"),
          "I5",
          "SITUACIÓN ANTERIOR",
        ),
        "O5",
        "SITUACIÓN ACTUAL",
      ).match(/<sheetData>([\s\S]*?)<row r="8"/)?.[1],
    );
    const estilos =
      (await zip.file("xl/styles.xml")!.async("string"))
        .match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1]
        .match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) ?? [];
    for (const celda of hoja.matchAll(/<c r="C(\d+)" s="(\d+)"/g))
      if (Number(celda[1]) >= 8 && Number(celda[1]) < 8 + cantidad + 1)
        assert.match(
          estilos[Number(celda[2])],
          /<alignment[^>]*horizontal="left"[^>]*indent="1"/,
        );
    assert.match(hoja, /<c r="S\d+"[^>]*><v>54<\/v>/);
    assert.ok(!hoja.includes("690284432"));
    assert.match(libro, /&apos;Grupo de Escuela&apos;!\$A\$1:\$T\$\d+/);
    assert.match(libro, /&apos;Grupo de Escuela&apos;!\$1:\$4/);
    const ids = [...dibujo.matchAll(/<xdr:cNvPr\b[^>]*\bid="(\d+)"/g)].map(
      (m) => m[1],
    );
    assert.equal(new Set(ids).size, ids.length);
    for (const xml of [hoja, dibujo, libro]) {
      const errores: string[] = [];
      new DOMParser({
        onError: (level, msg) => {
          if (level !== "warning") errores.push(msg);
        },
      }).parseFromString(xml, "application/xml");
      assert.deepEqual(errores, []);
    }
    if (process.env.CONTROL_EXCEL_SAMPLE && cantidad === 1) {
      mkdirSync(".local/verificacion", { recursive: true });
      writeFileSync(
        ".local/verificacion/control-modificaciones-muestra.xlsx",
        datos,
      );
    }
  }
});

test("una retirada de categoría conserva la ficha y los grupos usan las etiquetas acordadas", () => {
  const base = foto([persona]);
  const traslado = foto([]);
  traslado.idsClub = [persona.id];
  assert.equal(compararControles(base, traslado)[0].tipo, "Retirada del grupo");
  traslado.bajasClub = [persona.id];
  assert.equal(compararControles(base, traslado)[0].tipo, "Baja");
  assert.equal(nombreGrupoControl("Escuela L&X"), "Escuela L - X");
  assert.equal(nombreGrupoControl("Escuela M&J"), "Escuela M - J");
  assert.equal(nombreGrupoControl("Escuela V"), "Escuela V");
  assert.equal(nombreGrupoControl("Grupo de Tecnificación"), "Tecnificación");
});

test("altas con anterior rojo y X; bajas con actual rojo y X; ya incluidas sin alertas", async () => {
  const base = foto([
    { ...persona, id: "baja", nombre: "B, Baja" },
    { ...persona, id: "pendiente", nombre: "C, Pendiente" },
  ]);
  base.fecha = "2026-09-16";
  const actual = foto([
    { ...persona, id: "alta", nombre: "A, Alta" },
    { ...persona, id: "pendiente", nombre: "C, Pendiente" },
  ]);
  actual.bajasClub = ["baja"];
  actual.altasHistoricas = [
    {
      id: "pendiente",
      fechaRegistro: "2026-10-20",
      primeraAsistencia: "2026-10-20",
    },
  ];
  const plantilla = readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx",
  );
  const datos = await generarExcelModificaciones(plantilla, base, actual);
  const zip = await JSZip.loadAsync(datos);
  const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  const dibujo = await zip.file("xl/drawings/drawing1.xml")!.async("string");
  const estilos = (await zip.file("xl/styles.xml")!.async("string"))
    .match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)![1]
    .match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)!;
  const relleno = (celda: string) => {
    const indice = Number(
      hoja.match(new RegExp(`<c r="${celda}" s="(\\d+)"`))![1],
    );
    return estilos[indice].match(/\bfillId="(\d+)"/)![1];
  };
  for (const col of ["I", "J", "K", "L", "M", "N"])
    assert.equal(relleno(`${col}8`), "4");
  assert.notEqual(relleno("O8"), "4");
  for (const col of ["O", "P", "Q", "R", "S", "T"])
    assert.equal(relleno(`${col}9`), "4");
  assert.ok(!hoja.includes("C, Pendiente"));
  assert.ok(!hoja.includes("Situación anterior sin confirmar"));
  const cruces = [
    ...dibujo.matchAll(
      /<xdr:from><xdr:col>(\d+)<\/xdr:col>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/g,
    ),
  ]
    .map((m) => ({ col: Number(m[1]), row: Number(m[2]) }))
    .filter((a) => a.row >= 7);
  assert.equal(
    cruces.filter((a) => a.row === 7 && a.col >= 8 && a.col <= 13).length,
    6,
  );
  assert.equal(
    cruces.filter((a) => a.row === 8 && a.col >= 14 && a.col <= 19).length,
    6,
  );
  assert.equal(cruces.filter((a) => a.row === 9).length, 0);
  if (process.env.CONTROL_EXCEL_SAMPLE) {
    mkdirSync(".local/verificacion", { recursive: true });
    writeFileSync(".local/verificacion/control-altas-bajas.xlsx", datos);
  }
});
