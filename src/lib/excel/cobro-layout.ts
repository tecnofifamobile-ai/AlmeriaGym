import { atributosFila, celdaNumero, celdaTexto, celdaVacia, obtenerEstiloCelda } from "./asistencia-layout";

const PRIMERA_FILA_GIMNASTA = 8;
const ULTIMA_COLUMNA = 22; // V

export const COLUMNAS_DIA_COBRO = {
  Lunes: "E",
  Martes: "G",
  Miércoles: "I",
  Jueves: "K",
  Viernes: "M",
  Sábado: "O",
} as const;

function clonarFila(hoja: string, filaModelo: number, filaDestino: number) {
  const fila = hoja.match(new RegExp(
    `<row\\b(?=[^>]*\\br="${filaModelo}")[^>]*?(?:\\/>|>[\\s\\S]*?<\\/row>)`,
  ))?.[0];
  if (!fila) throw new Error(`La plantilla no contiene la fila modelo ${filaModelo}`);
  return fila
    .replace(/(<row\b[^>]*\br=")\d+("[^>]*>)/, `$1${filaDestino}$2`)
    .replace(/(<c\b[^>]*\br="[A-Z]+)\d+("[^>]*>)/g, `$1${filaDestino}$2`);
}

function clonarFilaConTextos(
  hoja: string,
  filaModelo: number,
  filaDestino: number,
  textos: Record<string, string>,
  limpiar = false,
) {
  let fila = clonarFila(hoja, filaModelo, filaDestino);
  if (limpiar) fila = fila.replace(/<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g, (_celda, atributos) => `<c${atributos.replace(/\s+t="[^"]*"/g, "")}/>`);
  for (const [columna, texto] of Object.entries(textos)) {
    const referencia = `${columna}${filaDestino}`;
    const estilo = obtenerEstiloCelda(hoja, `${columna}${filaModelo}`);
    fila = fila.replace(
      new RegExp(`<c(?=[^>]*\\br="${referencia}")[^>]*?(?:\\/>|>[\\s\\S]*?<\\/c>)`),
      celdaTexto(referencia, estilo, texto),
    );
  }
  return fila;
}

function estiloCeldaModelo(hoja: string, columna: string, filaModelo: number) {
  try {
    return obtenerEstiloCelda(hoja, `${columna}${filaModelo}`);
  } catch {
    return obtenerEstiloCelda(hoja, `${columna}${PRIMERA_FILA_GIMNASTA}`);
  }
}

function filaDelTexto(hoja: string, texto: string, compartidos: string[]) {
  for (const celda of hoja.matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)) {
    const valor = /\bt="s"/.test(celda[0])
      ? compartidos[Number(celda[0].match(/<v>(\d+)<\/v>/)?.[1])]
      : celda[0].match(/<t\b[^>]*>([^<]*)<\/t>/)?.[1];
    if (valor?.trim() === texto) return Number(celda[0].match(/\br="[A-Z]+(\d+)"/)?.[1]);
  }
  return null;
}

export function adaptarTablaCobro(
  hoja: string,
  gimnastas: number,
  gimnastasPrueba = 0,
  observaciones: string[] = [],
  compartidos: string[] = [],
) {
  const tituloModelo = filaDelTexto(hoja, "GIMNASTAS DE PRUEBA (SIN COBRO)", compartidos)
    ?? (hoja.includes('ref="B18:U19"') ? 18 : null);
  const modeloObservaciones = filaDelTexto(hoja, "OBSERVACIONES", compartidos);
  if (observaciones.length && modeloObservaciones === null) {
    throw new Error("La plantilla de cobros no contiene el bloque OBSERVACIONES");
  }
  const tieneTablaPruebas = tituloModelo !== null;
  const modeloTitulo = tituloModelo ?? 5;
  const modeloCabecera = tieneTablaPruebas ? modeloTitulo + 2 : 5;
  const modeloPrueba = tieneTablaPruebas ? modeloTitulo + 5 : PRIMERA_FILA_GIMNASTA;
  const ultimaPruebaModelo = Math.max(modeloPrueba, ...[...hoja.matchAll(/<mergeCell ref="C(\d+):D\d+"\/>/g)]
    .map(celda => Number(celda[1]))
    .filter(fila => fila >= modeloPrueba && (modeloObservaciones === null || fila < modeloObservaciones)));
  const cantidadFilas = Math.max(1, gimnastas);
  const ultimaFilaPrincipal = PRIMERA_FILA_GIMNASTA + cantidadFilas - 1;
  const incluyePruebas = gimnastasPrueba > 0;
  const filaSeparador = ultimaFilaPrincipal + 1;
  const filaTituloPruebas = filaSeparador + 1;
  const filaCabeceraPruebas = filaTituloPruebas + 2;
  const primeraFilaPrueba = filaCabeceraPruebas + 3;
  const ultimaFilaTabla = incluyePruebas
    ? primeraFilaPrueba + gimnastasPrueba - 1
    : ultimaFilaPrincipal;
  const filaTituloObservaciones = observaciones.length ? ultimaFilaTabla + 2 : null;
  const primeraFilaObservacion = filaTituloObservaciones === null ? null : filaTituloObservaciones + 2;
  const filasObservaciones = observaciones.length ? Math.max(4, observaciones.length) : 0;
  const ultimaFila = primeraFilaObservacion === null
    ? ultimaFilaTabla
    : primeraFilaObservacion + filasObservaciones - 1;
  const filasSuperiores = [...hoja.matchAll(/<row\b[^>]*>[\s\S]*?<\/row>/g)]
    .map(resultado => resultado[0])
    .filter(fila => Number(fila.match(/\br="(\d+)"/)?.[1]) < PRIMERA_FILA_GIMNASTA);

  const construirFila = (fila: number, filaModelo: number, indice: number, cerrarNombre = false) => {
    const filaModeloNombre = cerrarNombre && tieneTablaPruebas ? ultimaPruebaModelo : filaModelo;
    const celdas = [
      celdaVacia(`A${fila}`, estiloCeldaModelo(hoja, "A", filaModelo)),
      celdaNumero(`B${fila}`, estiloCeldaModelo(hoja, "B", filaModelo), indice + 1),
      celdaVacia(`C${fila}`, estiloCeldaModelo(hoja, "C", filaModeloNombre)),
      celdaVacia(`D${fila}`, estiloCeldaModelo(hoja, "D", filaModeloNombre)),
    ];
    for (const columna of ["E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P"]) {
      celdas.push(celdaVacia(`${columna}${fila}`, estiloCeldaModelo(hoja, columna, filaModelo)));
    }
    celdas.push(
      celdaVacia(`Q${fila}`, estiloCeldaModelo(hoja, "Q", filaModelo)),
      celdaVacia(`R${fila}`, estiloCeldaModelo(hoja, "R", filaModelo)),
      celdaVacia(`S${fila}`, estiloCeldaModelo(hoja, "S", filaModelo)),
      celdaVacia(`T${fila}`, estiloCeldaModelo(hoja, "T", filaModelo)),
      celdaVacia(`U${fila}`, estiloCeldaModelo(hoja, "U", filaModelo)),
      celdaVacia(`V${fila}`, estiloCeldaModelo(hoja, "V", filaModelo)),
    );
    return `${atributosFila(hoja, filaModelo, fila, ULTIMA_COLUMNA)}${celdas.join("")}</row>`;
  };

  const filas = [...filasSuperiores];
  for (let fila = PRIMERA_FILA_GIMNASTA; fila <= ultimaFilaPrincipal; fila++) {
    filas.push(construirFila(fila, PRIMERA_FILA_GIMNASTA, fila - PRIMERA_FILA_GIMNASTA));
  }
  if (incluyePruebas) {
    filas.push(`<row r="${filaSeparador}"/>`);
    filas.push(clonarFilaConTextos(hoja, modeloTitulo, filaTituloPruebas, {
      B: "GIMNASTAS DE PRUEBA (SIN COBRO)",
    }, !tieneTablaPruebas));
    filas.push(clonarFilaConTextos(hoja, modeloTitulo + 1, filaTituloPruebas + 1, {}, !tieneTablaPruebas));
    filas.push(clonarFilaConTextos(hoja, modeloCabecera, filaCabeceraPruebas, {
      B: "Nº",
      C: "APELLIDOS Y NOMBRE",
      E: "SESIONES ASISTIDAS",
      Q: "TELÉFONO",
      S: "DÍAS ASISTIDOS",
      ...(!tieneTablaPruebas ? { U: "" } : {}),
    }));
    filas.push(clonarFilaConTextos(hoja, modeloCabecera + 1, filaCabeceraPruebas + 1, {
      E: "LUNES",
      G: "MARTES",
      I: "MIÉRCOLES",
      K: "JUEVES",
      M: "VIERNES",
      O: "SÁBADO",
    }));
    filas.push(clonarFila(hoja, modeloCabecera + 2, filaCabeceraPruebas + 2));
    for (let indice = 0; indice < gimnastasPrueba; indice++) {
      filas.push(construirFila(
        primeraFilaPrueba + indice,
        modeloPrueba,
        indice,
        indice === gimnastasPrueba - 1,
      ));
    }
  }
  const referenciasObservaciones: string[] = [];
  if (filaTituloObservaciones !== null && primeraFilaObservacion !== null && modeloObservaciones !== null) {
    filas.push(`<row r="${ultimaFilaTabla + 1}"/>`);
    filas.push(clonarFilaConTextos(hoja, modeloObservaciones, filaTituloObservaciones, { B: "OBSERVACIONES" }, true));
    filas.push(clonarFilaConTextos(hoja, modeloObservaciones + 1, filaTituloObservaciones + 1, {}, true));
    for (let indice = 0; indice < filasObservaciones; indice++) {
      const fila = primeraFilaObservacion + indice;
      const modelo = modeloObservaciones + (indice === 0 ? 2 : indice === filasObservaciones - 1 ? 5 : 3);
      const texto = observaciones[indice] || "";
      let contenido = clonarFilaConTextos(hoja, modelo, fila, { B: texto }, true);
      if (texto) {
        referenciasObservaciones.push(`B${fila}`);
      }
      contenido = contenido.replace(/<row\b[^>]*>/, etiqueta => etiqueta
        .replace(/\s+(ht|customHeight)="[^"]*"/g, "")
        .replace(/>$/, ' ht="17.4" customHeight="1">'));
      filas.push(contenido);
    }
  }
  hoja = hoja.replace(/<sheetData>[\s\S]*?<\/sheetData>/, `<sheetData>${filas.join("")}</sheetData>`);

  const mergesSuperiores = [...hoja.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"\/>/g)]
    .filter(resultado => Number(resultado[2]) < PRIMERA_FILA_GIMNASTA)
    .map(resultado => {
      if (resultado[1] === "A") return `A1:A${ultimaFila}`;
      if (resultado[1] === "V") return `V1:V${ultimaFila}`;
      return resultado[0].match(/ref="([^"]+)"/)![1];
    });
  const merges = [...new Set(mergesSuperiores)];
  for (let fila = PRIMERA_FILA_GIMNASTA; fila <= ultimaFilaPrincipal; fila++) {
    merges.push(`C${fila}:D${fila}`);
    for (const inicio of ["E", "G", "I", "K", "M", "O"]) {
      const fin = String.fromCharCode(inicio.charCodeAt(0) + 1);
      merges.push(`${inicio}${fila}:${fin}${fila}`);
    }
    merges.push(`Q${fila}:R${fila}`, `S${fila}:T${fila}`);
  }
  if (incluyePruebas) {
    merges.push(`B${filaTituloPruebas}:U${filaTituloPruebas + 1}`);
    merges.push(`B${filaCabeceraPruebas}:B${filaCabeceraPruebas + 2}`);
    merges.push(`C${filaCabeceraPruebas}:D${filaCabeceraPruebas + 2}`);
    merges.push(`E${filaCabeceraPruebas}:P${filaCabeceraPruebas}`);
    for (const inicio of ["E", "G", "I", "K", "M", "O"]) {
      const fin = String.fromCharCode(inicio.charCodeAt(0) + 1);
      merges.push(`${inicio}${filaCabeceraPruebas + 1}:${fin}${filaCabeceraPruebas + 2}`);
    }
    merges.push(`Q${filaCabeceraPruebas}:R${filaCabeceraPruebas + 2}`);
    merges.push(`S${filaCabeceraPruebas}:U${filaCabeceraPruebas + 2}`);
    for (let fila = primeraFilaPrueba; fila <= ultimaFilaTabla; fila++) {
      merges.push(`C${fila}:D${fila}`);
      for (const inicio of ["E", "G", "I", "K", "M", "O"]) {
        const fin = String.fromCharCode(inicio.charCodeAt(0) + 1);
        merges.push(`${inicio}${fila}:${fin}${fila}`);
      }
      merges.push(`Q${fila}:R${fila}`, `S${fila}:U${fila}`);
    }
  }
  if (filaTituloObservaciones !== null && primeraFilaObservacion !== null) {
    merges.push(`B${filaTituloObservaciones}:U${filaTituloObservaciones + 1}`);
    for (let fila = primeraFilaObservacion; fila <= ultimaFila; fila++) merges.push(`B${fila}:U${fila}`);
  }
  hoja = hoja.replace(/<mergeCells\b[^>]*>[\s\S]*?<\/mergeCells>/,
    `<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>`);
  hoja = hoja.replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:V${ultimaFila}"/>`);
  hoja = hoja.replace(/<pageSetup\b[^>]*\/>/, etiqueta => etiqueta
    .replace(/\s+(scale|fitToWidth|fitToHeight)="[^"]*"/g, "")
    .replace(/\/>$/, ' fitToWidth="1" fitToHeight="0"/>'));

  return {
    hoja,
    telefono: "Q",
    horas: "S",
    precio: "U",
    primeraFilaPrueba: incluyePruebas ? primeraFilaPrueba : null,
    filaTituloPruebas: incluyePruebas ? filaTituloPruebas : null,
    referenciasObservaciones,
    ultimaFila,
    ultimaColumna: "V",
  };
}
