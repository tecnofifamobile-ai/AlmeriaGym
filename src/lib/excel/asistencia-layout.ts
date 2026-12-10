const SESIONES_BASE = 8;
const PRIMERA_COLUMNA_SESION = 5;
const PRIMERA_FILA_GIMNASTA = 8;

export function columnaExcel(numero: number): string {
  let nombre = "";
  for (; numero > 0; numero = Math.floor((numero - 1) / 26)) {
    nombre = String.fromCharCode(65 + ((numero - 1) % 26)) + nombre;
  }
  return nombre;
}

export function escaparXml(valor: string) {
  return valor
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function obtenerEstiloCelda(hoja: string, referencia: string) {
  const celda = hoja.match(new RegExp(`<c(?=[^>]*\\br="${referencia}")[^>]*?(?:\\/>|>[\\s\\S]*?<\\/c>)`))?.[0];
  const estilo = celda?.match(/\bs="(\d+)"/)?.[1];
  if (estilo === undefined) throw new Error(`La plantilla no contiene el estilo de ${referencia}`);
  return estilo;
}

export function atributosFila(hoja: string, filaModelo: number, filaDestino: number, ultimaColumna: number) {
  const apertura = hoja.match(new RegExp(`<row\\b(?=[^>]*\\br="${filaModelo}")[^>]*>`))?.[0];
  if (!apertura) throw new Error(`La plantilla no contiene la fila modelo ${filaModelo}`);
  return apertura
    .replace(/\br="\d+"/, `r="${filaDestino}"`)
    .replace(/\bspans="[^"]*"/, `spans="1:${ultimaColumna}"`);
}

export function celdaVacia(referencia: string, estilo: string) {
  return `<c r="${referencia}" s="${estilo}"/>`;
}

export function celdaTexto(referencia: string, estilo: string, valor: string) {
  return `<c r="${referencia}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escaparXml(valor)}</t></is></c>`;
}

export function celdaNumero(referencia: string, estilo: string, valor: number) {
  return `<c r="${referencia}" s="${estilo}"><v>${valor}</v></c>`;
}

function distribuirSesiones(cantidad: number, columnasDisponibles: number) {
  if (cantidad <= 0) return [];
  return Array.from({ length: cantidad }, (_, indice) => {
    const inicio = PRIMERA_COLUMNA_SESION + Math.floor((indice * columnasDisponibles) / cantidad);
    const fin = PRIMERA_COLUMNA_SESION + Math.floor(((indice + 1) * columnasDisponibles) / cantidad) - 1;
    return { inicio, fin: Math.max(inicio, fin) };
  });
}

/**
 * Modifica exclusivamente la tabla desde la fila 5. Las filas 1-4 y todos los
 * dibujos permanecen en sus coordenadas originales.
 */
export function adaptarTablaAsistencia(hoja: string, sesiones: number, gimnastas: number) {
  const cantidadSesiones = Math.max(0, sesiones);
  const columnasSesiones = Math.max(SESIONES_BASE, cantidadSesiones || 1);
  const cantidadFilas = Math.max(1, gimnastas);
  const ultimaFila = PRIMERA_FILA_GIMNASTA + cantidadFilas - 1;
  const telefonoInicio = PRIMERA_COLUMNA_SESION + columnasSesiones;
  const precioInicio = telefonoInicio + 3;
  const observacionesInicio = precioInicio + 2;
  const ultimaColumnaNumero = observacionesInicio + 4;
  const ultimaColumna = columnaExcel(ultimaColumnaNumero);
  const columnasFecha = distribuirSesiones(cantidadSesiones, columnasSesiones);
  const margenDerechoPlantilla = hoja.match(/<dimension ref="[A-Z]+\d+:([A-Z]+)\d+"\/>/)?.[1] || "V";

  const estilos = {
    margen: obtenerEstiloCelda(hoja, "A5"),
    numeroCabecera: obtenerEstiloCelda(hoja, "B5"),
    cabecera: obtenerEstiloCelda(hoja, "C5"),
    fecha: obtenerEstiloCelda(hoja, "E6"),
    numero: obtenerEstiloCelda(hoja, "B8"),
    nombre: obtenerEstiloCelda(hoja, "C8"),
    asistencia: obtenerEstiloCelda(hoja, "E8"),
    detalle: obtenerEstiloCelda(hoja, "M8"),
  };

  const construirCabecera = (fila: 5 | 6 | 7) => {
    const celdas: string[] = [celdaVacia(`A${fila}`, estilos.margen)];
    celdas.push(fila === 5 ? celdaTexto(`B${fila}`, estilos.numeroCabecera, "Nº") : celdaVacia(`B${fila}`, estilos.numeroCabecera));
    celdas.push(fila === 5 ? celdaTexto(`C${fila}`, estilos.cabecera, "APELLIDOS Y NOMBRE") : celdaVacia(`C${fila}`, estilos.cabecera));
    celdas.push(celdaVacia(`D${fila}`, estilos.cabecera));

    for (let columna = PRIMERA_COLUMNA_SESION; columna < telefonoInicio; columna++) {
      const referencia = `${columnaExcel(columna)}${fila}`;
      celdas.push(fila === 5 && columna === PRIMERA_COLUMNA_SESION
        ? celdaTexto(referencia, estilos.cabecera, "SESIONES DEL MES")
        : celdaVacia(referencia, fila === 5 ? estilos.cabecera : estilos.fecha));
    }

    for (let desplazamiento = 0; desplazamiento < 3; desplazamiento++) {
      const referencia = `${columnaExcel(telefonoInicio + desplazamiento)}${fila}`;
      celdas.push(fila === 5 && desplazamiento === 0
        ? celdaTexto(referencia, estilos.cabecera, "TELÉFONO")
        : celdaVacia(referencia, estilos.cabecera));
    }
    for (let desplazamiento = 0; desplazamiento < 2; desplazamiento++) {
      const referencia = `${columnaExcel(precioInicio + desplazamiento)}${fila}`;
      celdas.push(fila === 5 && desplazamiento === 0
        ? celdaTexto(referencia, estilos.cabecera, "PRECIO")
        : celdaVacia(referencia, estilos.cabecera));
    }
    for (let desplazamiento = 0; desplazamiento < 4; desplazamiento++) {
      const referencia = `${columnaExcel(observacionesInicio + desplazamiento)}${fila}`;
      celdas.push(fila === 5 && desplazamiento === 0
        ? celdaTexto(referencia, estilos.cabecera, "OBSERVACIONES")
        : celdaVacia(referencia, estilos.cabecera));
    }
    celdas.push(celdaVacia(`${ultimaColumna}${fila}`, estilos.margen));
    return `${atributosFila(hoja, fila, fila, ultimaColumnaNumero)}${celdas.join("")}</row>`;
  };

  const construirFilaGimnasta = (fila: number) => {
    const celdas: string[] = [celdaVacia(`A${fila}`, estilos.margen)];
    celdas.push(celdaNumero(`B${fila}`, estilos.numero, fila - PRIMERA_FILA_GIMNASTA + 1));
    celdas.push(celdaVacia(`C${fila}`, estilos.nombre), celdaVacia(`D${fila}`, estilos.nombre));
    for (let columna = PRIMERA_COLUMNA_SESION; columna < telefonoInicio; columna++) {
      celdas.push(celdaVacia(`${columnaExcel(columna)}${fila}`, estilos.asistencia));
    }
    for (let desplazamiento = 0; desplazamiento < 3; desplazamiento++) {
      celdas.push(celdaVacia(`${columnaExcel(telefonoInicio + desplazamiento)}${fila}`, estilos.detalle));
    }
    for (let desplazamiento = 0; desplazamiento < 2; desplazamiento++) {
      celdas.push(celdaVacia(`${columnaExcel(precioInicio + desplazamiento)}${fila}`, estilos.detalle));
    }
    for (let desplazamiento = 0; desplazamiento < 4; desplazamiento++) {
      celdas.push(celdaVacia(`${columnaExcel(observacionesInicio + desplazamiento)}${fila}`, estilos.detalle));
    }
    celdas.push(celdaVacia(`${ultimaColumna}${fila}`, estilos.margen));
    return `${atributosFila(hoja, 8, fila, ultimaColumnaNumero)}${celdas.join("")}</row>`;
  };

  const filasSuperiores = [...hoja.matchAll(/<row\b[^>]*>[\s\S]*?<\/row>/g)]
    .map(resultado => resultado[0])
    .filter(fila => Number(fila.match(/\br="(\d+)"/)?.[1]) < 5);
  const filas = [...filasSuperiores, construirCabecera(5), construirCabecera(6), construirCabecera(7)];
  for (let fila = PRIMERA_FILA_GIMNASTA; fila <= ultimaFila; fila++) filas.push(construirFilaGimnasta(fila));
  hoja = hoja.replace(/<sheetData>[\s\S]*?<\/sheetData>/, `<sheetData>${filas.join("")}</sheetData>`);

  if (ultimaColumnaNumero > 20) {
    const anchoMargen = hoja.match(/<col\b(?=[^>]*\bmin="20")(?=[^>]*\bmax="20")[^>]*\bwidth="([^"]+)"/)?.[1] || "1.33203125";
    hoja = hoja.replace("</cols>", `<col min="${ultimaColumnaNumero}" max="${ultimaColumnaNumero}" width="${anchoMargen}" customWidth="1"/></cols>`);
  }

  const mergesSuperiores = [...hoja.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"\/>/g)]
    .filter(resultado => Number(resultado[2]) < 5)
    .map(resultado => resultado[1] === "A"
      ? `A1:A${ultimaFila}`
      : resultado[1] === margenDerechoPlantilla
        ? `${ultimaColumna}1:${ultimaColumna}${ultimaFila}`
        : resultado[0].match(/ref="([^"]+)"/)![1]);
  const merges = [...new Set(mergesSuperiores)];
  merges.push("B5:B7", "C5:D7");
  merges.push(`${columnaExcel(PRIMERA_COLUMNA_SESION)}5:${columnaExcel(telefonoInicio - 1)}5`);
  for (const fecha of columnasFecha) merges.push(`${columnaExcel(fecha.inicio)}6:${columnaExcel(fecha.fin)}7`);
  merges.push(`${columnaExcel(telefonoInicio)}5:${columnaExcel(telefonoInicio + 2)}7`);
  merges.push(`${columnaExcel(precioInicio)}5:${columnaExcel(precioInicio + 1)}7`);
  merges.push(`${columnaExcel(observacionesInicio)}5:${columnaExcel(observacionesInicio + 3)}7`);
  for (let fila = PRIMERA_FILA_GIMNASTA; fila <= ultimaFila; fila++) {
    merges.push(`C${fila}:D${fila}`);
    for (const fecha of columnasFecha) {
      if (fecha.fin > fecha.inicio) merges.push(`${columnaExcel(fecha.inicio)}${fila}:${columnaExcel(fecha.fin)}${fila}`);
    }
    merges.push(`${columnaExcel(telefonoInicio)}${fila}:${columnaExcel(telefonoInicio + 2)}${fila}`);
    merges.push(`${columnaExcel(precioInicio)}${fila}:${columnaExcel(precioInicio + 1)}${fila}`);
    merges.push(`${columnaExcel(observacionesInicio)}${fila}:${columnaExcel(observacionesInicio + 3)}${fila}`);
  }
  hoja = hoja.replace(/<mergeCells\b[^>]*>[\s\S]*?<\/mergeCells>/,
    `<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>`);

  const dimensionColumna = columnaExcel(Math.max(20, ultimaColumnaNumero));
  hoja = hoja.replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:${dimensionColumna}${ultimaFila}"/>`);
  hoja = hoja.replace(/<pageSetup\b[^>]*\/>/, etiqueta => etiqueta
    .replace(/\s+(scale|fitToWidth|fitToHeight)="[^"]*"/g, "")
    .replace(/\/>$/, ' fitToWidth="1" fitToHeight="0"/>'));
  if (/<pageSetUpPr\b/.test(hoja)) {
    hoja = hoja.replace(/<pageSetUpPr\b[^>]*\/>/, etiqueta => etiqueta
      .replace(/\s+fitToPage="[^"]*"/, "")
      .replace(/\/>$/, ' fitToPage="1"/>'));
  } else if (/<sheetPr>/.test(hoja)) {
    hoja = hoja.replace("</sheetPr>", '<pageSetUpPr fitToPage="1"/></sheetPr>');
  } else {
    hoja = hoja.replace(/(<worksheet\b[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
  }

  return {
    hoja,
    fechas: columnasFecha.map(fecha => columnaExcel(fecha.inicio)),
    telefono: columnaExcel(telefonoInicio),
    precio: columnaExcel(precioInicio),
    observaciones: columnaExcel(observacionesInicio),
    ultimaFila,
    ultimaColumna: dimensionColumna,
  };
}
