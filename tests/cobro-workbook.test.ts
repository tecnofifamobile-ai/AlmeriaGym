import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { generarExcelCobros } from "../src/lib/excel/cobro-workbook";
import { observacionCambioHorario, type CambioHorarioObservacion } from "../src/lib/excel/observaciones-cobro";
import { gruposEnFecha, type CambioHorarioGuardado } from "../src/lib/grupos/cambiosHorario";

import { integrarCambiosCobro, usarLeyendaCambiosCobro } from "../src/lib/excel/cobro-cambios";
import type { FilaCobroExcel } from "../src/lib/excel/cobro-workbook";
import type { SituacionControl } from "../src/lib/modificaciones/control";

test("la leyenda nueva empieza en noviembre y no altera el combinado ni pretemporada", () => {
  assert.equal(usarLeyendaCambiosCobro(2026, 9), false);
  assert.equal(usarLeyendaCambiosCobro(2026, 10), false);
  assert.equal(usarLeyendaCambiosCobro(2026, 11), true);
  assert.equal(usarLeyendaCambiosCobro(2026, 12), true);
  assert.equal(usarLeyendaCambiosCobro(2027, 1), true);
  assert.equal(usarLeyendaCambiosCobro(2027, 9, true), false);
});

test("noviembre integra bajas a cero con su horario anterior tachado, y distingue altas y modificaciones sin alterar el combinado", async () => {
  const plantilla = fs.readFileSync(
    "docs/plantillas/PLANTILLA-FINAL_CONTROL DE COBROS.xlsx",
  );
  const filas: FilaCobroExcel[] = [
    {
      gimnastaId: "alta",
      nombre: "Alumno, Alta",
      telefono: "",
      minutosSemanales: 120,
      precio: "30 €",
      horarios: {},
    },
    {
      gimnastaId: "cambio",
      nombre: "Alumno, Cambio",
      telefono: "",
      minutosSemanales: 240,
      precio: "54 €",
      horarios: {},
    },
    {
      gimnastaId: "igual",
      nombre: "Alumno, Igual",
      telefono: "",
      minutosSemanales: 120,
      precio: "30 €",
      horarios: {},
    },
  ];
  const antes: SituacionControl = {
    id: "baja",
    nombre: "Alumno, Baja",
    telefono: "600000001",
    minutos: 240,
    precio: 54,
    grupos: "Club",
    horario: "Club: Lunes 18:00–20:00, Miércoles 18:00–20:00",
    activo: true,
    prueba: false,
  };
  const cambios = [
    {
      id: "baja",
      nombre: antes.nombre,
      telefono: antes.telefono,
      tipo: "Baja" as const,
      anterior: antes,
      actual: null,
    },
    {
      id: "alta",
      nombre: filas[0].nombre,
      telefono: "",
      tipo: "Alta" as const,
      anterior: null,
      actual: { ...antes, id: "alta" },
    },
    {
      id: "cambio",
      nombre: filas[1].nombre,
      telefono: "",
      tipo: "Cambio" as const,
      anterior: antes,
      actual: { ...antes, id: "cambio" },
    },
  ];
  const integradas = integrarCambiosCobro(filas, cambios);
  assert.equal(integradas.length, 4);
  assert.equal(integradas.find((f) => f.marca === "baja")?.precio, 0);
  assert.equal(
    integrarCambiosCobro(integradas, cambios).length,
    4,
    "no duplica bajas",
  );
  assert.ok(
    filas.every((f) => !f.marca),
    "no altera los datos originales",
  );
  for (const leyendaCambios of [false, true]) {
    const archivo = await generarExcelCobros(plantilla, {
      actividad: "Acrobática",
      sede: "Club",
      mes: leyendaCambios ? "Noviembre 2026" : "Septiembre-Octubre 2026",
      dias: "Lunes y Miércoles",
      profesor: "Equipo",
      grupo: "Club",
      leyendaCambios,
      avisoMatricula: !leyendaCambios,
      pestana: {
        nombre: "Club & Escuela",
        sede: "",
        dias: "",
        profesor: "",
        grupo: "",
        filas: integradas,
        filasPrueba: [],
      },
    });
    const zip = await JSZip.loadAsync(archivo);
    const hoja = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    const estilos = await zip.file("xl/styles.xml")!.async("string");
    const libro = await zip.file("xl/workbook.xml")!.async("string");
    assert.ok(libro.includes("&apos;Club &amp; Escuela&apos;!"), "escapa los nombres de grupo en las referencias de impresión");
    const cell = (ref: string) =>
      [...hoja.matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)].find((c) =>
        c[0].includes(`r="${ref}"`),
      )![0];
    assert.equal(hoja.includes("El precio de la matrícula no está incluido"), !leyendaCambios);
    assert.equal(hoja.includes("OBSERVACIONES"), !leyendaCambios);
    if (!leyendaCambios) {
      const original = await JSZip.loadAsync(plantilla);
      assert.equal(
        estilos.match(/<fills\b[^>]*>[\s\S]*?<\/fills>/)![0],
        (await original.file("xl/styles.xml")!.async("string")).match(
          /<fills\b[^>]*>[\s\S]*?<\/fills>/,
        )![0],
      );
      assert.ok(!cell("P1").includes("Modificaciones"));
      continue;
    }
    assert.ok(
      cell("P1").includes("Bajas") &&
        cell("P1").includes("Modificaciones") &&
        cell("P1").includes("Altas"),
    );
    assert.ok(!cell("P1").includes("No asistirán"));
    assert.equal([...cell("P1").matchAll(/<sz val="22"\/>/g)].length, 0);
    assert.equal([...cell("P1").matchAll(/<sz val="14"\/>/g)].length, 6);
    const formatos = estilos
      .match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)![1]
      .match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)!;
    const rellenos = estilos
      .match(/<fills\b[^>]*>([\s\S]*?)<\/fills>/)![1]
      .match(/<fill\b[^>]*>[\s\S]*?<\/fill>/g)!;
    const fuentes = estilos
      .match(/<fonts\b[^>]*>([\s\S]*?)<\/fonts>/)![1]
      .match(/<font\b[^>]*>[\s\S]*?<\/font>/g)!;
    const formato = (ref: string) =>
      formatos[Number(cell(ref).match(/\bs="(\d+)"/)![1])];
    const color = (ref: string) =>
      rellenos[Number(formato(ref).match(/fillId="(\d+)"/)![1])];
    assert.ok(color("C8").includes("FFBBF4B2"));
    assert.ok(color("C9").includes("FFF89A9A"));
    assert.ok(color("C10").includes("FFF9F4AD"));
    assert.ok(!color("C11").includes("FFF9F4AD"));
    assert.ok(cell("U9").includes("<v>0</v>"));
    assert.ok(cell("E9").includes("18:00 - 20:00"));
    assert.ok(cell("I9").includes("18:00 - 20:00"));
    assert.ok(!color("B9").includes("FFF89A9A"), "el número conserva su fondo original");
    assert.ok(!color("B8").includes("FFBBF4B2"));
    assert.ok(!color("B10").includes("FFF9F4AD"));
    for (const ref of ["E9", "I9", "S9"])
      assert.ok(
        fuentes[Number(formato(ref).match(/fontId="(\d+)"/)![1])].includes(
          "<strike",
        ),
      );
    for (const ref of ["C9", "U9"])
      assert.ok(
        !fuentes[Number(formato(ref).match(/fontId="(\d+)"/)![1])].includes(
          "<strike",
        ),
      );
  }
});

function textoCabecera(dibujo: string, columna: number, fila: number) {
  const anclas = dibujo.match(/<xdr:(?:twoCellAnchor|oneCellAnchor)\b[^>]*>[\s\S]*?<\/xdr:(?:twoCellAnchor|oneCellAnchor)>/g) || [];
  const ancla = anclas.find(valor => {
    const desde = valor.match(/<xdr:from>[\s\S]*?<xdr:col>(\d+)<\/xdr:col>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>[\s\S]*?<\/xdr:from>/);
    return desde && Number(desde[1]) === columna && Number(desde[2]) === fila;
  });
  return [...(ancla || "").matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)].map(texto => texto[1]).join("");
}

test("el control combinado conserva la leyenda y los dibujos de la plantilla Excel", async () => {
  const plantilla = fs.readFileSync(path.join(process.cwd(), "docs", "plantillas", "PLANTILLA-FINAL_CONTROL DE COBROS.xlsx"));
  const resultado = await generarExcelCobros(plantilla, {
    actividad: "Gimnasia Acrobática",
    sede: "Sede de prueba",
    mes: "Septiembre-Octubre 2026",
    avisoMatricula: true,
    dias: "Lunes y Miércoles",
    profesor: "Profesora",
    grupo: "Escuela",
    pestana: {
      nombre: "Escuela",
      sede: "",
      dias: "",
      profesor: "",
      grupo: "",
      filas: [
        { nombre: "Álvarez, Ana *", telefono: "", minutosSemanales: 600, precio: "48 €", horarios: {} },
        { nombre: "García, Bea **", telefono: "", minutosSemanales: 600, precio: "95 €", horarios: {} },
      ],
      filasPrueba: [],
    },
  });
  const zip = await JSZip.loadAsync(resultado);
  const hoja = await zip.file("xl/worksheets/sheet1.xml")?.async("string");
  const dibujo = await zip.file("xl/drawings/drawing1.xml")?.async("string");
  const compartidos = await zip.file("xl/sharedStrings.xml")?.async("string");
  assert.ok(hoja?.includes("Álvarez, Ana *"));
  assert.ok(hoja?.includes("García, Bea **"));
  assert.ok(hoja?.includes("48 €"));
  assert.ok(hoja?.includes("95 €"));
  assert.ok(dibujo);
  assert.equal(textoCabecera(dibujo, 2, 1), "Gimnasia Acrobática");
  assert.equal(textoCabecera(dibujo, 2, 2), "Sede de prueba");
  assert.equal(textoCabecera(dibujo, 5, 1), "Septiembre-Octubre 2026");
  assert.equal(textoCabecera(dibujo, 5, 2), "Lunes y Miércoles");
  assert.equal(textoCabecera(dibujo, 15, 1), "Profesora");
  assert.equal(textoCabecera(dibujo, 14, 2), "Escuela");
  assert.ok(compartidos?.includes("No asistirán en Octubre"));
  assert.ok(compartidos?.includes("Comenzarán a asistir en Octubre"));
});

test("los meses siguientes no repiten matrícula y las pruebas y notas manuales conservan su estructura", async () => {
  const plantilla = fs.readFileSync(path.join(process.cwd(), "docs", "plantillas", "PLANTILLA-FINAL_CONTROL DE COBROS.xlsx"));
  for (const cantidadPruebas of [0, 3]) {
    for (const observaciones of [["  "], ["Cambio de horario: Miércoles 16:00 - 18:00 → Sábado 10:00 - 12:00.", ...Array.from({ length: 5 }, (_, i) => `Observación ${i + 1}: información confirmada.`)]]) {
      const resultado = await generarExcelCobros(plantilla, {
        actividad: "Gimnasia Acrobática", sede: "Escuela", mes: "Octubre 2026",
        dias: "Lunes y Miércoles", profesor: "Responsable de ejemplo", grupo: "Escuela",
        pestana: {
          nombre: "Escuela", sede: "", dias: "", profesor: "", grupo: "",
          filas: [{ nombre: "Álvarez, Ana", telefono: "", minutosSemanales: 120, horarios: {} }],
          filasPrueba: Array.from({ length: cantidadPruebas }, (_, i) => ({ nombre: `Prueba ${i + 1}`, telefono: "", fechasAsistidas: [] })),
          observaciones,
        },
      });
      const zip = await JSZip.loadAsync(resultado);
      const libro = await zip.file("xl/workbook.xml")!.async("string");
      assert.ok(libro.includes("!$1:$4</definedName>"), "solo repite la cabecera institucional, sin encabezado de tabla sobre pruebas u observaciones");
      assert.ok(!libro.includes("!$1:$7</definedName>"));
      const hoja = (await zip.file("xl/worksheets/sheet1.xml")!.async("string"));
      const celdas = [...hoja.matchAll(/<c\b[^>]*\br="([^"]+)"/g)].map(celda => celda[1]);
      assert.equal(new Set(celdas).size, celdas.length, "no debe repetir referencias de celdas");
      assert.equal(hoja.includes("OBSERVACIONES"), observaciones.length > 1);
      assert.ok(!hoja.includes("El precio de la matrícula no está incluido"));
      assert.equal(hoja.includes("GIMNASTAS DE PRUEBA (SIN COBRO)"), cantidadPruebas > 0);
      if (observaciones.length > 1) {
        assert.ok(hoja.includes("1. Cambio de horario:"));
        assert.ok(hoja.includes("Observación 5"));
        assert.ok(hoja.includes("Miércoles"));
        assert.ok((await zip.file("xl/styles.xml")!.async("string")).includes('wrapText="1"'));
        // Localiza el título a través de su celda, sin permitir que el patrón atraviese otras celdas.
        const celdaTitulo = [...hoja.matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)].find(c => c[0].includes("OBSERVACIONES"));
        const filaTitulo = Number(celdaTitulo?.[0].match(/\br="B(\d+)"/)?.[1]);
        assert.ok(filaTitulo > 0);
        for (const fila of hoja.matchAll(/<row\b[^>]*>/g)) {
          const numero = Number(fila[0].match(/\br="(\d+)"/)?.[1]);
          if (numero >= filaTitulo + 2) assert.ok(fila[0].includes('ht="17.4"'), "todas las filas azules mantienen 17,4 puntos");
        }
      }
      const ocupadas = new Set<string>();
      for (const rango of hoja.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)) {
        const numeroColumna = (columna: string) => [...columna].reduce((n, letra) => n * 26 + letra.charCodeAt(0) - 64, 0);
        for (let fila = Number(rango[2]); fila <= Number(rango[4]); fila++) {
          for (let col = numeroColumna(rango[1]); col <= numeroColumna(rango[3]); col++) {
            const clave = `${col}:${fila}`;
            assert.ok(!ocupadas.has(clave), "las combinaciones no deben solaparse");
            ocupadas.add(clave);
          }
        }
      }
    }
  }
});

test("la observación de horario añade el destino solo cuando cambia de grupo", () => {
  const cambio: CambioHorarioObservacion = {
    nombre: "Responsable", apellidos: "Apellido de ejemplo", fechaInicio: "2026-10-01",
    grupoOrigen: { id: "club", nombre: "Grupo de Club" }, grupoDestino: { id: "club", nombre: "Grupo de Club" },
    horarioAnterior: { Lunes: { hora_inicio: "18:00", hora_fin: "20:00" } },
    horarioNuevo: { Martes: { hora_inicio: "20:00", hora_fin: "21:00" } },
  };
  const mismoGrupo = observacionCambioHorario(cambio);
  assert.ok(mismoGrupo.includes("Apellido de ejemplo, Responsable"));
  assert.ok(mismoGrupo.includes("1 de Octubre de 2026"));
  assert.ok(!mismoGrupo.includes("cambiará de grupo"));
  assert.ok(mismoGrupo.startsWith("El gimnasta"));
  assert.ok(observacionCambioHorario({ ...cambio, nombre: "Sara", genero: "F" }).startsWith("La gimnasta"));
  assert.ok(observacionCambioHorario({ ...cambio, grupoDestino: { id: "escuela", nombre: "Escuela L&X" } }).includes("cambiará de grupo a «Escuela L&X»"));
  assert.throws(() => observacionCambioHorario({ ...cambio, fechaInicio: "2026-02-30" }));
});

test("un traslado respeta la fecha efectiva y reconstruye el grupo y horario históricos", () => {
  const horarioAnterior = { Lunes: { hora_inicio: "18:00", hora_fin: "20:00" } };
  const horarioNuevo = { Martes: { hora_inicio: "17:00", hora_fin: "19:00" } };
  const cambio: CambioHorarioGuardado = {
    id: "cambio", asignacion_id: "matricula", gimnasta_id: "gimnasta", grupo_origen_id: "club", grupo_destino_id: "escuela",
    grupo_origen_nombre: "Club", grupo_destino_nombre: "Escuela", nombre: "Responsable", apellidos: "Apellido de ejemplo",
    fecha_inicio: "2026-10-01", horario_anterior: horarioAnterior, horario_nuevo: horarioNuevo,
    estado: "pendiente", ultimo_error: null, created_at: "2026-09-30T10:00:00Z",
  };
  const grupos = [{ id: "club", gimnastas: [{ id: "matricula", grupo_id: "club", horarios: horarioAnterior }] }, { id: "escuela", gimnastas: [] }];
  assert.equal(gruposEnFecha(grupos, [cambio], "2026-09-30")[0].gimnastas.length, 1);
  const octubre = gruposEnFecha(grupos, [cambio], "2026-10-01");
  assert.equal(octubre[0].gimnastas.length, 0);
  assert.deepEqual(octubre[1].gimnastas[0].horarios, horarioNuevo);
  assert.equal(grupos[0].gimnastas.length, 1, "no muta el origen");
  const septiembre = gruposEnFecha(octubre, [{ ...cambio, estado: "aplicado" }], "2026-09-30");
  assert.equal(septiembre[1].gimnastas.length, 0);
  assert.deepEqual(septiembre[0].gimnastas[0].horarios, horarioAnterior);
  assert.equal(gruposEnFecha(grupos, [{ ...cambio, estado: "cancelado" }], "2026-10-01")[0].gimnastas.length, 1);
});
