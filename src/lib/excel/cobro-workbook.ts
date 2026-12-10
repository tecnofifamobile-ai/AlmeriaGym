import JSZip from "jszip";
import path from "path";
import { DOMParser } from "@xmldom/xmldom";
import { escaparXml, obtenerEstiloCelda } from "./asistencia-layout";
import { nombrePestanaUnico, normalizarRutaXml, escribirCelda } from "./asistencia-workbook";
import { adaptarTablaCobro, COLUMNAS_DIA_COBRO } from "./cobro-layout";
import { resaltarCambiosCobro, type MarcaCambioCobro } from "./cobro-cambios";

type HorarioCobro = { hora_inicio?: string | null; hora_fin?: string | null; texto?: string };

export interface FilaCobroExcel {
  gimnastaId?: string;
  marca?: MarcaCambioCobro;
  nombre: string;
  telefono: string;
  minutosSemanales: number;
  precio?: string | number;
  horarios: Record<string, HorarioCobro>;
}

export interface FilaPruebaCobroExcel {
  nombre: string;
  telefono: string;
  fechasAsistidas: string[];
}

export interface PestanaCobroExcel {
  nombre: string;
  sede: string;
  dias: string;
  profesor: string;
  grupo: string;
  filas: FilaCobroExcel[];
  filasPrueba: FilaPruebaCobroExcel[];
  observaciones?: string[];
}

export interface ConfiguracionExcelCobro {
  leyendaCambios?: boolean;
  avisoMatricula?: boolean;
  actividad: string;
  sede: string;
  mes: string;
  dias: string;
  profesor: string;
  grupo: string;
  pestana: PestanaCobroExcel;
}

const ANCLAS_CABECERA = {
  actividad: { columna: 2, fila: 1 },
  sede: { columna: 2, fila: 2 },
  mes: { columna: 5, fila: 1 },
  dias: { columna: 5, fila: 2 },
  profesor: { columna: 15, fila: 1 },
  grupo: { columna: 14, fila: 2 },
} as const;

export function escribirTextoEnAncla(xml: string, columna: number, fila: number, valor: string) {
  const patronAncla = /<xdr:(?:twoCellAnchor|oneCellAnchor)\b[^>]*>[\s\S]*?<\/xdr:(?:twoCellAnchor|oneCellAnchor)>/g;
  let encontrada = false;
  const resultado = xml.replace(patronAncla, ancla => {
    const desde = ancla.match(/<xdr:from>[\s\S]*?<xdr:col>(\d+)<\/xdr:col>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>[\s\S]*?<\/xdr:from>/);
    if (!desde || Number(desde[1]) !== columna || Number(desde[2]) !== fila) return ancla;
    encontrada = true;
    const textoActual = [...ancla.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)].map(texto => texto[1]).join("");
    if (textoActual === escaparXml(valor)) return ancla;
    let primero = true;
    const actualizado = ancla.replace(/(<a:t\b[^>]*>)[\s\S]*?(<\/a:t>)/g, (_texto, inicio, fin) => {
      const contenido = primero ? escaparXml(valor) : "";
      primero = false;
      return `${inicio}${contenido}${fin}`;
    });
    if (primero) throw new Error(`El objeto situado en ${columna},${fila} no contiene texto`);
    return actualizado;
  });
  if (!encontrada) throw new Error(`La plantilla no contiene el campo de cabecera en ${columna},${fila}`);
  return resultado;
}

export async function detectarPlantilla(zip: JSZip) {
  const rels = await zip.file("xl/_rels/workbook.xml.rels")?.async("string");
  if (!rels) throw new Error("La plantilla no contiene relaciones del libro");
  const relacionesHojaRegex = /<Relationship\b[^>]*\bType="[^"]*\/worksheet"[^>]*\bTarget="([^"]+)"[^>]*\/>/g;
  let match;
  while ((match = relacionesHojaRegex.exec(rels)) !== null) {
    const rutaHoja = normalizarRutaXml("xl/workbook.xml", match[1]);
    const hoja = await zip.file(rutaHoja)?.async("string");
    if (!hoja) continue;
    const rutaRelacionesHoja = `${path.posix.dirname(rutaHoja)}/_rels/${path.posix.basename(rutaHoja)}.rels`;
    const relacionesHoja = await zip.file(rutaRelacionesHoja)?.async("string");
    if (!relacionesHoja) continue;
    const destinoDibujo = relacionesHoja.match(/<Relationship\b[^>]*\bType="[^"]*\/drawing"[^>]*\bTarget="([^"]+)"[^>]*\/>/)?.[1];
    if (!destinoDibujo) continue;
    const rutaDibujo = normalizarRutaXml(rutaHoja, destinoDibujo);
    const dibujo = await zip.file(rutaDibujo)?.async("string");
    const rutaRelacionesDibujo = `${path.posix.dirname(rutaDibujo)}/_rels/${path.posix.basename(rutaDibujo)}.rels`;
    const relacionesDibujo = await zip.file(rutaRelacionesDibujo)?.async("string");
    if (dibujo && relacionesDibujo) return { hoja, rutaHoja, dibujo, rutaDibujo };
  }
  throw new Error("No se encontró la hoja diseñada de la plantilla");
}

function formatearHorasIndividuales(minutos: number) {
  const horas = Math.floor(Math.max(0, minutos) / 60);
  const minutosRestantes = minutos % 60;
  if (horas === 0 && minutosRestantes === 0) return "0 hh/ss";
  if (minutosRestantes === 0) return `${horas} hh/ss`;
  if (horas === 0) return `${minutosRestantes} m/ss`;
  return `${horas}h ${minutosRestantes}m/ss`;
}

const DIAS_POR_INDICE = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;

function diaDeFecha(fecha: string) {
  const partes = fecha.split("-").map(Number);
  if (partes.length !== 3 || partes.some(numero => !Number.isInteger(numero))) return null;
  const [year, mes, dia] = partes;
  return DIAS_POR_INDICE[new Date(Date.UTC(year, mes - 1, dia)).getUTCDay()] ?? null;
}

function fechaCorta(fecha: string) {
  const [, mes, dia] = fecha.split("-");
  return dia && mes ? `${dia}/${mes}` : fecha;
}

function unirFechas(fechas: string[]) {
  if (fechas.length <= 1) return fechas[0] || "";
  if (fechas.length === 2) return `${fechas[0]} y ${fechas[1]}`;
  return `${fechas.slice(0, -1).join(", ")} y ${fechas.at(-1)}`;
}

function ampliarTituloPruebas(hoja: string, estilos: string, fila: number) {
  const referencia = `B${fila}`;
  const indiceEstilo = Number(obtenerEstiloCelda(hoja, referencia));
  const bloqueFuentes = estilos.match(/<fonts\b[^>]*>[\s\S]*?<\/fonts>/)?.[0];
  const bloqueEstilos = estilos.match(/<cellXfs\b[^>]*>[\s\S]*?<\/cellXfs>/)?.[0];
  if (!bloqueFuentes || !bloqueEstilos) throw new Error("La plantilla no contiene estilos del título de pruebas");
  const fuentes = bloqueFuentes.match(/<font\b[^>]*>[\s\S]*?<\/font>/g) || [];
  const formatos = bloqueEstilos.match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || [];
  const formato = formatos[indiceEstilo];
  const fuente = fuentes[Number(formato?.match(/\bfontId="(\d+)"/)?.[1])];
  if (!formato || !fuente) throw new Error("No se encontró el formato del título de pruebas");
  // Excel expresa tamaños en puntos: 15 pt equivalen a 20 px.
  const fuenteTitulo = fuente.replace(/<sz\b[^>]*\/>/, '<sz val="15"/>');
  const formatoTitulo = formato.replace(/\bfontId="\d+"/, `fontId="${fuentes.length}"`);
  const fuentesNuevas = bloqueFuentes.replace(/\bcount="\d+"/, `count="${fuentes.length + 1}"`).replace("</fonts>", `${fuenteTitulo}</fonts>`);
  const formatosNuevos = bloqueEstilos.replace(/\bcount="\d+"/, `count="${formatos.length + 1}"`).replace("</cellXfs>", `${formatoTitulo}</cellXfs>`);
  return {
    hoja: hoja.replace(new RegExp(`(<c(?=[^>]*\\br="${referencia}")[^>]*\\bs=")\\d+("[^>]*>)`), `$1${formatos.length}$2`),
    estilos: estilos.replace(bloqueFuentes, fuentesNuevas).replace(bloqueEstilos, formatosNuevos),
  };
}

function formatearObservaciones(hoja: string, estilos: string, referencias: string[]) {
  const bloque = estilos.match(/<cellXfs\b[^>]*>[\s\S]*?<\/cellXfs>/)?.[0];
  if (!bloque) throw new Error("La plantilla no contiene estilos de observaciones");
  const formatos: string[] = bloque.match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || [];
  const nuevos = new Map<string, number>();
  for (const referencia of referencias) {
    const original = obtenerEstiloCelda(hoja, referencia);
    let indice = nuevos.get(original);
    if (indice === undefined) {
      const base = formatos[Number(original)];
      if (!base) throw new Error(`No se encontró el estilo de ${referencia}`);
      const alineacion = '<alignment horizontal="left" vertical="center" wrapText="1" indent="1"/>';
      const nuevo = base.replace(/\s+applyAlignment="[^"]*"/g, "")
        .replace(/^<xf\b/, '<xf applyAlignment="1"');
      indice = formatos.length;
      formatos.push(/<alignment\b[^>]*\/>/.test(nuevo)
        ? nuevo.replace(/<alignment\b[^>]*\/>/, alineacion)
        : nuevo.endsWith("/>")
          ? nuevo.replace(/\/>$/, `>${alineacion}</xf>`)
          : nuevo.replace(/<\/xf>$/, `${alineacion}</xf>`));
      nuevos.set(original, indice);
    }
    hoja = hoja.replace(new RegExp(`(<c(?=[^>]*\\br="${referencia}")[^>]*\\bs=")\\d+("[^>]*>)`), `$1${indice}$2`);
  }
  const actualizado = bloque.replace(/\bcount="\d+"/, `count="${formatos.length}"`)
    .replace(/<\/cellXfs>$/, `${formatos.slice(formatos.length - nuevos.size).join("")}</cellXfs>`);
  return { hoja, estilos: estilos.replace(bloque, actualizado) };
}

export async function generarExcelCobros(
  plantilla: Buffer | Uint8Array,
  configuracion: ConfiguracionExcelCobro,
) {
  const zip = await JSZip.loadAsync(plantilla);
  const base = await detectarPlantilla(zip);
  let workbookXml = await zip.file("xl/workbook.xml")?.async("string");
  if (!workbookXml) throw new Error("La plantilla está incompleta");

  const nombresUsados = new Set<string>();

  const pestana = configuracion.pestana;
  const nombre = nombrePestanaUnico(pestana.nombre, nombresUsados);

  const observaciones = [...new Set([
    ...(configuracion.avisoMatricula ? ["El precio de la matrícula no está incluido en el monto total de cada gimnasta. Tómese en cuenta para los pagos."] : []),
    ...(pestana.observaciones || []),
  ].map(texto => texto.trim()).filter(Boolean))]
    .flatMap(texto => texto.split(/\r?\n/))
    .map(texto => texto.trim()).filter(Boolean)
    .map((texto, indice) => `${indice + 1}. ${texto}`);
  const compartidosXml = await zip.file("xl/sharedStrings.xml")?.async("string");
  const compartidos = compartidosXml
    ? Array.from(new DOMParser().parseFromString(compartidosXml, "application/xml").getElementsByTagName("si"), nodo => nodo.textContent || "")
    : [];
  const estructura = adaptarTablaCobro(base.hoja, pestana.filas.length, pestana.filasPrueba.length, observaciones, compartidos);
  let hoja = estructura.hoja;
  let dibujo = base.dibujo;
  if (estructura.filaTituloPruebas !== null) {
    const estilos = await zip.file("xl/styles.xml")?.async("string");
    if (!estilos) throw new Error("La plantilla no contiene estilos");
    const titulo = ampliarTituloPruebas(hoja, estilos, estructura.filaTituloPruebas);
    hoja = titulo.hoja;
    zip.file("xl/styles.xml", titulo.estilos);
  }
  if (estructura.referenciasObservaciones.length) {
    const estilos = await zip.file("xl/styles.xml")?.async("string");
    if (!estilos) throw new Error("La plantilla no contiene estilos");
    const resultado = formatearObservaciones(hoja, estilos, estructura.referenciasObservaciones);
    hoja = resultado.hoja;
    zip.file("xl/styles.xml", resultado.estilos);
  }

  dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.actividad.columna, ANCLAS_CABECERA.actividad.fila, configuracion.actividad);
  dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.sede.columna, ANCLAS_CABECERA.sede.fila, pestana.sede || configuracion.sede);
  dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.mes.columna, ANCLAS_CABECERA.mes.fila, configuracion.mes);
  dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.dias.columna, ANCLAS_CABECERA.dias.fila, pestana.dias || configuracion.dias);
  dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.profesor.columna, ANCLAS_CABECERA.profesor.fila, pestana.profesor || configuracion.profesor);
  dibujo = escribirTextoEnAncla(dibujo, ANCLAS_CABECERA.grupo.columna, ANCLAS_CABECERA.grupo.fila, pestana.grupo || configuracion.grupo);

  pestana.filas.forEach((fila, filaIndice) => {
    const numeroFila = 8 + filaIndice;
    hoja = escribirCelda(hoja, `C${numeroFila}`, fila.nombre);
    hoja = escribirCelda(hoja, `${estructura.telefono}${numeroFila}`, fila.telefono);
    hoja = escribirCelda(hoja, `${estructura.horas}${numeroFila}`, formatearHorasIndividuales(fila.minutosSemanales));
    
    if (fila.precio !== undefined && fila.precio !== "") {
      hoja = escribirCelda(hoja, `${estructura.precio}${numeroFila}`, fila.precio);
    }
    
    for (const [dia, columna] of Object.entries(COLUMNAS_DIA_COBRO)) {
      const horario = fila.horarios[dia];
      const inicio = horario?.hora_inicio?.slice(0, 5);
      const fin = horario?.hora_fin?.slice(0, 5);
      if (horario?.texto || (inicio && fin)) hoja = escribirCelda(hoja, `${columna}${numeroFila}`, horario?.texto || `${inicio} - ${fin}`);
    }
  });

  if (estructura.primeraFilaPrueba !== null) {
    pestana.filasPrueba.forEach((fila, filaIndice) => {
      const numeroFila = estructura.primeraFilaPrueba! + filaIndice;
      hoja = escribirCelda(hoja, `C${numeroFila}`, fila.nombre);
      hoja = escribirCelda(hoja, `Q${numeroFila}`, fila.telefono);
      const cantidad = fila.fechasAsistidas.length;
      hoja = escribirCelda(hoja, `S${numeroFila}`, `${cantidad} ${cantidad === 1 ? "día asistido" : "días asistidos"}`);

      for (const [dia, columna] of Object.entries(COLUMNAS_DIA_COBRO)) {
        const fechas = fila.fechasAsistidas
          .filter(fecha => diaDeFecha(fecha) === dia)
          .sort()
          .map(fechaCorta);
        if (fechas.length) hoja = escribirCelda(hoja, `${columna}${numeroFila}`, unirFechas(fechas));
      }
    });
  }

  if (configuracion.leyendaCambios) {
    const estilos = await zip.file("xl/styles.xml")!.async("string");
    const coloreado = resaltarCambiosCobro(hoja, estilos, pestana.filas);
    hoja = coloreado.hoja;
    zip.file("xl/styles.xml", coloreado.estilos);
  }
  zip.file(base.rutaHoja, hoja);
  zip.file(base.rutaDibujo, dibujo);

  const nombreFormula = escaparXml(`'${nombre.replaceAll("'", "''")}'`);
  const nombresDefinidos = [
    `<definedName name="_xlnm.Print_Area" localSheetId="0">${nombreFormula}!$A$1:$${estructura.ultimaColumna}$${estructura.ultimaFila}</definedName>`,
    `<definedName name="_xlnm.Print_Titles" localSheetId="0">${nombreFormula}!$1:$4</definedName>`,
  ];

  workbookXml = workbookXml
    .replace(/(<sheet\b[^>]*\bname=")[^"]*("[^>]*\/?>)/, `$1${escaparXml(nombre)}$2`)
    .replace(/<definedNames>[\s\S]*?<\/definedNames>/, "")
    .replace(/activeTab="\d+"/, 'activeTab="0"')
    .replace("</sheets>", `</sheets><definedNames>${nombresDefinidos.join("")}</definedNames>`);
  zip.file("xl/workbook.xml", workbookXml);

  const appFile = zip.file("docProps/app.xml");
  if (appFile) {
    let appXml = await appFile.async("string");
    appXml = appXml.replace(
      /(<vt:lpstr>Worksheets<\/vt:lpstr><\/vt:variant><vt:variant><vt:i4>)\d+(<\/vt:i4>)/,
      (_etiqueta, inicio, fin) => `${inicio}1${fin}`,
    );
    appXml = appXml.replace(/<TitlesOfParts>[\s\S]*?<\/TitlesOfParts>/,
      `<TitlesOfParts><vt:vector size="1" baseType="lpstr"><vt:lpstr>${escaparXml(nombre)}</vt:lpstr></vt:vector></TitlesOfParts>`);
    zip.file("docProps/app.xml", appXml);
  }

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}
