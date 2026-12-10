import JSZip from "jszip";
import path from "path";
import { adaptarTablaAsistencia } from "./asistencia-layout";

export interface FilaAsistenciaExcel {
  nombre: string;
  telefono: string;
  precio?: string;
  presentes: string[];
  observaciones: string;
}

export interface PestanaAsistenciaExcel {
  nombre: string;
  minutosSemanales: number;
  sede?: string;
  dias?: string;
  profesor?: string;
  grupo?: string;
  fechas: string[];
  filas: FilaAsistenciaExcel[];
}

export interface ConfiguracionExcelAsistencia {
  actividad: string;
  sede: string;
  mes: string;
  dias: string;
  profesor: string;
  grupo: string;
  pestanas: PestanaAsistenciaExcel[];
  fechasFestivas?: readonly string[];
}

const ANCLAS_CABECERA = {
  actividad: { columna: 2, fila: 1 },
  sede: { columna: 2, fila: 2 },
  mes: { columna: 5, fila: 1 },
  dias: { columna: 5, fila: 2 },
  horas: { columna: 10, fila: 1 },
  profesor: { columna: 15, fila: 1 },
  grupo: { columna: 15, fila: 2 },
} as const;

export function escaparXml(valor: string) {
  return valor
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function normalizarRutaXml(base: string, destino: string) {
  return path.posix.normalize(path.posix.join(path.posix.dirname(base), destino));
}

export function escribirCelda(xml: string, referencia: string, valor: string | number | null) {
  const patron = new RegExp(`<c(?=[^>]*\\br="${referencia}")[^>]*?(?:\\/>|>[\\s\\S]*?<\\/c>)`);
  const coincidencia = xml.match(patron)?.[0];
  if (!coincidencia) throw new Error(`La plantilla no contiene la celda ${referencia}`);
  const atributos = coincidencia.match(/^<c([^>]*?)(?:\/>|>)/)?.[1]?.replace(/\s+t="[^"]*"/g, "");
  if (atributos === undefined) throw new Error(`No se pudieron conservar los atributos de ${referencia}`);
  const celda = valor === null || valor === ""
    ? `<c${atributos}/>`
    : typeof valor === "number"
      ? `<c${atributos}><v>${valor}</v></c>`
      : `<c${atributos} t="inlineStr"><is><t xml:space="preserve">${escaparXml(valor)}</t></is></c>`;
  return xml.replace(patron, celda);
}

function aplicarEstiloCelda(xml: string, referencia: string, estilo: number) {
  const patron = new RegExp(`(<c(?=[^>]*\\br="${referencia}")[^>]*?)\\bs="\\d+"`);
  if (!patron.test(xml)) throw new Error(`No se pudo aplicar el estilo de ${referencia}`);
  return xml.replace(patron, `$1s="${estilo}"`);
}


function agregarEstiloObservaciones(stylesXml: string) {
  const bloque = stylesXml.match(/<cellXfs\b[^>]*\bcount="(\d+)"[^>]*>[\s\S]*?<\/cellXfs>/)?.[0];
  if (!bloque) throw new Error("La plantilla no contiene estilos de celdas");
  const cantidad = Number(bloque.match(/\bcount="(\d+)"/)?.[1]);
  const estilos = [...bloque.matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map(resultado => resultado[0]);
  const base = estilos[3];
  if (!base || !Number.isInteger(cantidad)) throw new Error("No se encontró el estilo base de observaciones");
  const nuevo = /<alignment\b[^>]*\/>/.test(base)
    ? base.replace(/<alignment\b[^>]*\/>/, '<alignment horizontal="left" vertical="center" wrapText="1" indent="1"/>')
    : base.replace(/<\/xf>$/, '<alignment horizontal="left" vertical="center" wrapText="1" indent="1"/></xf>');
  const actualizado = bloque
    .replace(`count="${cantidad}"`, `count="${cantidad + 1}"`)
    .replace("</cellXfs>", `${nuevo}</cellXfs>`);
  return { xml: stylesXml.replace(bloque, actualizado), indice: cantidad };
}

function escribirTextoEnAncla(xml: string, columna: number, fila: number, valor: string) {
  let encontrados = 0;
  const patronAncla = /<xdr:(?:twoCellAnchor|oneCellAnchor)\b[^>]*>[\s\S]*?<\/xdr:(?:twoCellAnchor|oneCellAnchor)>/g;
  const resultado = xml.replace(patronAncla, ancla => {
    const desde = ancla.match(/<xdr:from>[\s\S]*?<xdr:col>(\d+)<\/xdr:col>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>[\s\S]*?<\/xdr:from>/);
    if (!desde || Number(desde[1]) !== columna || Number(desde[2]) !== fila) return ancla;
    encontrados++;
    let primero = true;
    const actualizado = ancla.replace(/(<a:t\b[^>]*>)[\s\S]*?(<\/a:t>)/g, (_texto, inicio, fin) => {
      const contenido = primero ? escaparXml(valor) : "";
      primero = false;
      return `${inicio}${contenido}${fin}`;
    });
    if (primero) throw new Error(`El objeto situado en ${columna},${fila} no contiene texto`);
    // Encaja el texto con fuentes de sustitución conservando los cuadros originales.
    return actualizado.replace(/<a:noAutofit\s*\/>/g, "<a:normAutofit/>");
  });
  if (encontrados !== 1) throw new Error(`No se encontró un único objeto en ${columna},${fila}`);
  return resultado;
}

export function formatearDuracion(minutos: number) {
  const seguros = Math.max(0, Math.round(minutos));
  if (seguros % 60 === 0) return `${seguros / 60} ${seguros === 60 ? "hora" : "horas"}`;
  if (seguros % 30 === 0) return `${String(seguros / 60).replace(".", ",")} horas`;
  const horas = Math.floor(seguros / 60);
  const resto = seguros % 60;
  return horas > 0 ? `${horas} h ${resto} min` : `${resto} min`;
}

function nombrePestana(nombre: string) {
  const normalizado = nombre.trim().replace(/:/g, "꞉").replace(/[\\/*?\[\]]/g, "-") || "Subgrupo";
  return normalizado.slice(0, 31);
}

export function nombrePestanaUnico(nombre: string, usados: Set<string>) {
  const base = nombrePestana(nombre);
  let candidato = base;
  let numero = 2;
  while (usados.has(candidato.toLocaleLowerCase("es"))) {
    const sufijo = ` (${numero})`;
    candidato = `${base.slice(0, 31 - sufijo.length)}${sufijo}`;
    numero++;
  }
  usados.add(candidato.toLocaleLowerCase("es"));
  return candidato;
}

function formatearFecha(fecha: string) {
  const [, mes, dia] = fecha.split("-");
  return mes && dia ? `${dia}/${mes}` : fecha;
}

interface PlantillaDetectada {
  hoja: string;
  relacionesHoja: string;
  dibujo: string;
  relacionesDibujo: string;
}

async function detectarPlantillas(zip: JSZip): Promise<PlantillaDetectada[]> {
  const workbookXml = await zip.file("xl/workbook.xml")?.async("string");
  const relacionesLibro = await zip.file("xl/_rels/workbook.xml.rels")?.async("string");
  if (!workbookXml || !relacionesLibro) throw new Error("La plantilla no contiene la estructura del libro");

  const destinos = new Map<string, string>();
  for (const relacion of relacionesLibro.matchAll(/<Relationship\b[^>]*\bId="([^"]+)"[^>]*\bType="[^"]*\/worksheet"[^>]*\bTarget="([^"]+)"[^>]*\/>/g)) {
    destinos.set(relacion[1], normalizarRutaXml("xl/workbook.xml", relacion[2]));
  }
  const plantillas: PlantillaDetectada[] = [];
  for (const hojaLibro of workbookXml.matchAll(/<sheet\b[^>]*\br:id="([^"]+)"[^>]*\/>/g)) {
    const rutaHoja = destinos.get(hojaLibro[1]);
    if (!rutaHoja) continue;
    const hoja = await zip.file(rutaHoja)?.async("string");
    if (!hoja || !/<drawing\b/.test(hoja) || /<dimension ref="A1"\/>/.test(hoja)) continue;
    const rutaRelacionesHoja = `${path.posix.dirname(rutaHoja)}/_rels/${path.posix.basename(rutaHoja)}.rels`;
    const relacionesHoja = await zip.file(rutaRelacionesHoja)?.async("string");
    if (!relacionesHoja) continue;
    const destinoDibujo = relacionesHoja.match(/<Relationship\b[^>]*\bType="[^"]*\/drawing"[^>]*\bTarget="([^"]+)"[^>]*\/>/)?.[1];
    if (!destinoDibujo) continue;
    const rutaDibujo = normalizarRutaXml(rutaHoja, destinoDibujo);
    const dibujo = await zip.file(rutaDibujo)?.async("string");
    const rutaRelacionesDibujo = `${path.posix.dirname(rutaDibujo)}/_rels/${path.posix.basename(rutaDibujo)}.rels`;
    const relacionesDibujo = await zip.file(rutaRelacionesDibujo)?.async("string");
    if (dibujo && relacionesDibujo) plantillas.push({ hoja, relacionesHoja, dibujo, relacionesDibujo });
  }
  if (!plantillas.length) throw new Error("No se encontró la hoja diseñada de la plantilla");
  return plantillas;
}

export async function generarExcelAsistencias(
  plantilla: Buffer | Uint8Array,
  configuracion: ConfiguracionExcelAsistencia,
) {
  if (!configuracion.pestanas.length) throw new Error("No hay pestañas de asistencia para exportar");
  const festivos = new Set(configuracion.fechasFestivas ?? []);
  const zip = await JSZip.loadAsync(plantilla);
  const sharedStringsFile = zip.file("xl/sharedStrings.xml");
  if (sharedStringsFile) {
    const sharedStrings = await sharedStringsFile.async("string");
    zip.file("xl/sharedStrings.xml", sharedStrings.replaceAll("HORAS MENSUALES", "HORAS SEMANALES"));
  }
  const plantillas = await detectarPlantillas(zip);
  let workbookXml = await zip.file("xl/workbook.xml")?.async("string");
  let relacionesLibro = await zip.file("xl/_rels/workbook.xml.rels")?.async("string");
  let contentTypes = await zip.file("[Content_Types].xml")?.async("string");
  const stylesFile = zip.file("xl/styles.xml");
  const stylesXml = await stylesFile?.async("string");
  if (!workbookXml || !relacionesLibro || !contentTypes || !stylesXml) throw new Error("La plantilla está incompleta");
  const estiloObservaciones = agregarEstiloObservaciones(stylesXml);
  zip.file("xl/styles.xml", estiloObservaciones.xml);

  for (const nombre of Object.keys(zip.files)) {
    if (/^xl\/worksheets\/sheet\d+\.xml$/.test(nombre)
      || /^xl\/worksheets\/_rels\/sheet\d+\.xml\.rels$/.test(nombre)
      || /^xl\/drawings\/drawing\d+\.xml$/.test(nombre)
      || /^xl\/drawings\/_rels\/drawing\d+\.xml\.rels$/.test(nombre)) {
      zip.remove(nombre);
    }
  }
  relacionesLibro = relacionesLibro.replace(/<Relationship\b[^>]*\bType="[^"]*\/worksheet"[^>]*\/>/g, "");
  contentTypes = contentTypes
    .replace(/<Override\b[^>]*\bPartName="\/xl\/worksheets\/sheet\d+\.xml"[^>]*\/>/g, "")
    .replace(/<Override\b[^>]*\bPartName="\/xl\/drawings\/drawing\d+\.xml"[^>]*\/>/g, "");

  const hojas: string[] = [];
  const relaciones: string[] = [];
  const tipos: string[] = [];
  const nombres: string[] = [];
  const nombresDefinidos: string[] = [];
  const nombresUsados = new Set<string>();

  for (const [indice, original] of configuracion.pestanas.entries()) {
    const pestana = { ...original, fechas: original.fechas.filter((fecha) => !festivos.has(fecha)) };
    const numero = indice + 1;
    const base = plantillas[indice] || plantillas[0];
    const nombre = nombrePestanaUnico(pestana.nombre, nombresUsados);
    nombres.push(nombre);
    const estructura = adaptarTablaAsistencia(base.hoja, pestana.fechas.length, pestana.filas.length);
    let hoja = estructura.hoja;
    let dibujo = base.dibujo.replaceAll("HORAS MENSUALES", "HORAS SEMANALES");

    dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.actividad.columna, ANCLAS_CABECERA.actividad.fila, configuracion.actividad);
    dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.sede.columna, ANCLAS_CABECERA.sede.fila, pestana.sede ?? configuracion.sede);
    dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.mes.columna, ANCLAS_CABECERA.mes.fila, configuracion.mes);
    dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.dias.columna, ANCLAS_CABECERA.dias.fila, pestana.dias ?? configuracion.dias);
    dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.horas.columna, ANCLAS_CABECERA.horas.fila, formatearDuracion(pestana.minutosSemanales));
    dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.profesor.columna, ANCLAS_CABECERA.profesor.fila, pestana.profesor ?? configuracion.profesor);
    dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.grupo.columna, ANCLAS_CABECERA.grupo.fila, pestana.grupo ?? configuracion.grupo);

    pestana.fechas.forEach((fecha, fechaIndice) => {
      hoja = escribirCelda(hoja, `${estructura.fechas[fechaIndice]}6`, formatearFecha(fecha));
    });
    pestana.filas.forEach((fila, filaIndice) => {
      const numeroFila = 8 + filaIndice;
      hoja = escribirCelda(hoja, `C${numeroFila}`, fila.nombre);
      hoja = escribirCelda(hoja, `${estructura.telefono}${numeroFila}`, fila.telefono);
      if (fila.precio) {
        hoja = escribirCelda(hoja, `${estructura.precio}${numeroFila}`, fila.precio);
      }
      const presentes = new Set(fila.presentes);
      pestana.fechas.forEach((fecha, fechaIndice) => {
        if (presentes.has(fecha)) hoja = escribirCelda(hoja, `${estructura.fechas[fechaIndice]}${numeroFila}`, "X");
      });
      const referenciaObservaciones = `${estructura.observaciones}${numeroFila}`;
      hoja = escribirCelda(hoja, referenciaObservaciones, fila.observaciones);
      if (fila.observaciones) {
        hoja = aplicarEstiloCelda(hoja, referenciaObservaciones, estiloObservaciones.indice);
      }
    });

    const rutaHoja = `xl/worksheets/sheet${numero}.xml`;
    const rutaDibujo = `xl/drawings/drawing${numero}.xml`;
    const relacionesHoja = base.relacionesHoja
      .replace(/\.\.\/drawings\/drawing\d+\.xml/g, `../drawings/drawing${numero}.xml`)
      .replace(
        /\.\.\/printerSettings\/printerSettings\d+\.bin/g,
        indice < plantillas.length ? `../printerSettings/printerSettings${numero}.bin` : "../printerSettings/printerSettings1.bin",
      );
    zip.file(rutaHoja, hoja);
    zip.file(`xl/worksheets/_rels/sheet${numero}.xml.rels`, relacionesHoja);
    zip.file(rutaDibujo, dibujo);
    zip.file(`xl/drawings/_rels/drawing${numero}.xml.rels`, base.relacionesDibujo);

    hojas.push(`<sheet name="${escaparXml(nombre)}" sheetId="${numero}" r:id="rIdAsistencia${numero}"/>`);
    relaciones.push(`<Relationship Id="rIdAsistencia${numero}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${numero}.xml"/>`);
    tipos.push(`<Override PartName="/${rutaHoja}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    tipos.push(`<Override PartName="/${rutaDibujo}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
    const nombreFormula = escaparXml(`'${nombre.replaceAll("'", "''")}'`);
    nombresDefinidos.push(`<definedName name="_xlnm.Print_Area" localSheetId="${indice}">${nombreFormula}!$A$1:$${estructura.ultimaColumna}$${estructura.ultimaFila}</definedName>`);
    nombresDefinidos.push(`<definedName name="_xlnm.Print_Titles" localSheetId="${indice}">${nombreFormula}!$1:$7</definedName>`);
  }

  workbookXml = workbookXml
    .replace(/<sheets>[\s\S]*?<\/sheets>/, `<sheets>${hojas.join("")}</sheets>`)
    .replace(/<definedNames>[\s\S]*?<\/definedNames>/, "")
    .replace(/activeTab="\d+"/, 'activeTab="0"')
    .replace("</sheets>", `</sheets><definedNames>${nombresDefinidos.join("")}</definedNames>`);
  relacionesLibro = relacionesLibro.replace("</Relationships>", `${relaciones.join("")}</Relationships>`);
  contentTypes = contentTypes.replace("</Types>", `${tipos.join("")}</Types>`);
  zip.file("xl/workbook.xml", workbookXml);
  zip.file("xl/_rels/workbook.xml.rels", relacionesLibro);
  zip.file("[Content_Types].xml", contentTypes);

  const appFile = zip.file("docProps/app.xml");
  if (appFile) {
    let appXml = await appFile.async("string");
    appXml = appXml.replace(/(<vt:lpstr>Worksheets<\/vt:lpstr><\/vt:variant><vt:variant><vt:i4>)\d+(<\/vt:i4>)/, `$1${nombres.length}$2`);
    appXml = appXml.replace(/<TitlesOfParts>[\s\S]*?<\/TitlesOfParts>/,
      `<TitlesOfParts><vt:vector size="${nombres.length}" baseType="lpstr">${nombres.map(nombre => `<vt:lpstr>${escaparXml(nombre)}</vt:lpstr>`).join("")}</vt:vector></TitlesOfParts>`);
    zip.file("docProps/app.xml", appXml);
  }

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}
