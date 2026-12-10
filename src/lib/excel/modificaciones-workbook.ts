import JSZip from "jszip";
import { nombreMesExportacion } from "@/lib/grupos/periodosExportacion";
import {
  escaparXml,
  escribirCelda,
  nombrePestanaUnico,
} from "./asistencia-workbook";
import { detectarPlantilla, escribirTextoEnAncla } from "./cobro-workbook";
import {
  compararControles,
  type InstantaneaControl,
} from "@/lib/modificaciones/control";

/** Conserva los objetos y el escudo originales de la plantilla de Office. */
export async function generarExcelModificaciones(
  plantilla: Uint8Array,
  base: InstantaneaControl,
  actual: InstantaneaControl,
) {
  const zip = await JSZip.loadAsync(plantilla);
  const original = await detectarPlantilla(zip);
  let hoja = escribirCelda(original.hoja, "I5", "SITUACIÓN ANTERIOR");
  hoja = escribirCelda(hoja, "O5", "SITUACIÓN ACTUAL");
  const fila = (n: number) =>
    hoja.match(new RegExp(`<row\\b[^>]*r="${n}"[^>]*>[\\s\\S]*?</row>`))?.[0] ??
    "";
  const vaciar = (xml: string, numero: number) =>
    xml
      .replace(/(<row\b[^>]*\br=")\d+"/, `$1${numero}"`)
      .replace(
        /<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g,
        (_celda, atributos: string) =>
          `<c${atributos.replace(/\s+t="[^"]*"/g, "").replace(/\br="([A-Z]+)\d+"/, `r="$1${numero}"`)}/>`,
      );
  const cambios = compararControles(base, actual);
  const formatoHoras = new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: 2,
  });
  const horasExcel = (minutos: number) =>
    Number.isFinite(minutos) && minutos > 0
      ? `${formatoHoras.format(minutos / 60)} hh/ss`
      : "Sin horario";
  const estilosPlantilla = await zip.file("xl/styles.xml")!.async("string");
  const estilosBase =
    estilosPlantilla
      .match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1]
      .match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) ?? [];
  const estiloBaja = Number(
    fila(9).match(/<c\b[^>]*r="O9"[^>]*s="(\d+)"/)?.[1],
  );
  const rellenoRojo = estilosBase[estiloBaja]?.match(/\bfillId="(\d+)"/)?.[1];
  if (!rellenoRojo)
    throw new Error("La plantilla no contiene el relleno de bajas esperado.");
  const estilosAltas = new Map<number, number>();
  const nuevosEstilos: string[] = [];
  const estiloAnteriorRojo = (indice: number) => {
    const existente = estilosAltas.get(indice);
    if (existente !== undefined) return existente;
    const estilo = estilosBase[indice];
    if (!estilo) throw new Error("Falta un estilo de la situación anterior.");
    const nuevo = estilosBase.length + nuevosEstilos.length;
    nuevosEstilos.push(
      estilo.replace(/\bfillId="\d+"/, `fillId="${rellenoRojo}"`),
    );
    estilosAltas.set(indice, nuevo);
    return nuevo;
  };
  const cantidad = cambios.length;
  const filas: string[] = [];
  for (let i = 0; i < cantidad; i++) {
    const cambio = cambios[i];
    const n = i + 8;
    let xml = vaciar(fila(cambio?.tipo === "Baja" ? 9 : 8), n);
    if (cambio.tipo === "Alta")
      xml = xml.replace(/<c\b[^>]*r="[I-N]\d+"[^>]*>/g, (celda) =>
        celda.replace(
          /\bs="(\d+)"/,
          (_s, indice) => `s="${estiloAnteriorRojo(Number(indice))}"`,
        ),
      );
    if (cambio) {
      const valores = {
        B: i + 1,
        C: cambio.nombre,
        G: cambio.telefono,
        I: cambio.anterior?.grupos ?? (cambio.tipo === "Alta" ? null : "—"),
        K: cambio.anterior
          ? horasExcel(cambio.anterior.minutos)
          : cambio.tipo === "Alta"
            ? null
            : "—",
        M: cambio.anterior?.importePago !== undefined
          ? cambio.anterior.importePago : cambio.anterior?.precio ?? null,
        O: cambio.actual?.grupos ?? null,
        Q: cambio.actual ? horasExcel(cambio.actual.minutos) : null,
        S: cambio.actual?.precio ?? null,
      };
      for (const [columna, valor] of Object.entries(valores))
        xml = escribirCelda(xml, `${columna}${n}`, valor);
    }
    filas.push(xml);
  }
  const conocidas = new Set(
    base.anotaciones.map((n) => `${n.alumnoId}:${n.fecha}:${n.texto}`),
  );
  // Regla única para todas las categorías: solo notas manuales de cobro nuevas.
  // Los eventos, avisos y fuentes de auditoría permanecen en la instantánea interna.
  const notas = actual.anotaciones
    .filter(
      (n) =>
        n.tipo === "manual" &&
        !!n.texto.trim() &&
        !conocidas.has(`${n.alumnoId}:${n.fecha}:${n.texto}`),
    )
    .map((n) => `${n.fecha} · ${n.nombre}: ${n.texto}`)
    .map((n) => n.trim())
    .filter(Boolean);
  const inicioNotas = cantidad + 9;
  const plantillaNota = fila(38);
  if (notas.length) {
    let titulo = vaciar(fila(36), inicioNotas);
    titulo = escribirCelda(titulo, `B${inicioNotas}`, "OBSERVACIONES");
    filas.push(titulo);
  }
  // Una fila por nota manual con ajuste de línea.
  notas.forEach((texto, i) => {
    let xml = vaciar(plantillaNota, inicioNotas + 1 + i).replace(
      /\bht="[^"]*"/,
      `ht="${Math.max(28, Math.ceil(texto.length / 150) * 15)}"`,
    );
    xml = escribirCelda(xml, `B${inicioNotas + 1 + i}`, texto);
    filas.push(xml);
  });
  const cabecera =
    (hoja.match(/<sheetData>([\s\S]*?)<\/sheetData>/)?.[1] ?? "")
      .match(/<row\b[^>]*>[\s\S]*?<\/row>/g)
      ?.filter((r) => Number(r.match(/\br="(\d+)"/)?.[1]) < 8)
      .join("") ?? "";
  hoja = hoja.replace(
    /<sheetData>[\s\S]*?<\/sheetData>/,
    `<sheetData>${cabecera}${filas.join("")}</sheetData>`,
  );
  const merges = [...hoja.matchAll(/<mergeCell ref="([^"]+)"\/>/g)]
    .map((m) => m[1])
    .filter((r) => Number(r.split(":").at(-1)?.replace(/[A-Z]/g, "")) <= 7);
  merges.push(`A1:A${cantidad + 7}`);
  for (let n = 8; n < cantidad + 8; n++)
    for (const [a, b] of [
      ["C", "F"],
      ["G", "H"],
      ["I", "J"],
      ["K", "L"],
      ["M", "N"],
      ["O", "P"],
      ["Q", "R"],
      ["S", "T"],
    ])
      merges.push(`${a}${n}:${b}${n}`);
  if (notas.length) {
    merges.push(`B${inicioNotas}:T${inicioNotas}`);
    notas.forEach((_, i) =>
      merges.push(`B${inicioNotas + 1 + i}:T${inicioNotas + 1 + i}`),
    );
  }
  hoja = hoja.replace(
    /<mergeCells\b[^>]*>[\s\S]*?<\/mergeCells>/,
    `<mergeCells count="${merges.length}">${merges.map((r) => `<mergeCell ref="${r}"/>`).join("")}</mergeCells>`,
  );
  const ultima = notas.length ? inicioNotas + notas.length : cantidad + 7;
  hoja = hoja.replace(
    /<dimension\b[^>]*\/>/,
    `<dimension ref="A1:T${ultima}"/>`,
  );
  let dibujo = original.dibujo;
  const anclas =
    dibujo.match(
      /<xdr:(?:twoCellAnchor|oneCellAnchor)\b[^>]*>[\s\S]*?<\/xdr:(?:twoCellAnchor|oneCellAnchor)>/g,
    ) ?? [];
  const cruces = anclas.filter(
    (a) => Number(a.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)/)?.[1]) === 8,
  );
  dibujo = dibujo.replace(
    /<xdr:(?:twoCellAnchor|oneCellAnchor)\b[^>]*>[\s\S]*?<\/xdr:(?:twoCellAnchor|oneCellAnchor)>/g,
    (a) =>
      Number(a.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)/)?.[1]) >= 7 ? "" : a,
  );
  let id =
    Math.max(
      ...[...original.dibujo.matchAll(/<xdr:cNvPr\b[^>]*\bid="(\d+)"/g)].map(
        (m) => Number(m[1]),
      ),
    ) + 1;
  const lineas = cambios
    .flatMap((c, i) =>
      c.tipo === "Baja" || c.tipo === "Alta"
        ? cruces.map((a) =>
            a
              .replace(/<xdr:row>8<\/xdr:row>/g, `<xdr:row>${i + 7}</xdr:row>`)
              .replace(
                /<xdr:col>(\d+)<\/xdr:col>/g,
                (_s, col) =>
                  `<xdr:col>${Number(col) - (c.tipo === "Alta" ? 6 : 0)}</xdr:col>`,
              )
              .replace(/(<xdr:cNvPr\b[^>]*\bid=")\d+"/, `$1${id++}"`)
              .replace(/<a:extLst>[\s\S]*?<\/a:extLst>/g, ""),
          )
        : [],
    )
    .join("");
  dibujo = dibujo.replace("</xdr:wsDr>", `${lineas}</xdr:wsDr>`);
  const [year, mes] = actual.mes.split("-").map(Number);
  const campos = [
    [2, 1, "Gimnasia Acrobática"],
    [2, 2, actual.grupo.sede],
    [5, 1, nombreMesExportacion(year, mes)],
    [5, 2, actual.grupo.dias],
    [15, 1, actual.grupo.profesor],
    [14, 2, actual.grupo.nombre],
  ] as const;
  for (const [col, row, texto] of campos)
    dibujo = escribirTextoEnAncla(dibujo, col, row, texto);
  zip.file(original.rutaHoja, hoja);
  zip.file(original.rutaDibujo, dibujo);
  // Activar wrapText en el estilo nativo de las observaciones sin alterar sus fuentes.
  const estilos = nuevosEstilos.length
    ? estilosPlantilla.replace(
        /(<cellXfs\b[^>]*count=")\d+("[^>]*>)([\s\S]*?)(<\/cellXfs>)/,
        (_s, a, b, contenido, cierre) =>
          `${a}${estilosBase.length + nuevosEstilos.length}${b}${contenido}${nuevosEstilos.join("")}${cierre}`,
      )
    : estilosPlantilla;
  let indice = 0;
  zip.file(
    "xl/styles.xml",
    estilos.replace(
      /(<cellXfs\b[^>]*>)([\s\S]*?)(<\/cellXfs>)/,
      (_s, a, b, c) =>
        a +
        b.replace(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g, (xf: string) => {
          if (indice++ !== 15) return xf;
          const alineacion =
            '<alignment horizontal="left" vertical="center" wrapText="1"/>';
          return /<alignment\b/.test(xf)
            ? xf.replace(/<alignment\b[^>]*\/>/, alineacion)
            : xf.endsWith("/>")
              ? xf.slice(0, -2) + `>${alineacion}</xf>`
              : xf.replace("</xf>", `${alineacion}</xf>`);
        }) +
        c,
    ),
  );
  const libro = await zip.file("xl/workbook.xml")!.async("string");
  const nombre = nombrePestanaUnico(actual.grupo.nombre, new Set());
  const nombreFormula = escaparXml(`'${nombre.replaceAll("'", "''")}'`);
  zip.file(
    "xl/workbook.xml",
    libro
      .replace(
        /(<sheet\b[^>]*\bname=")[^"]*("[^>]*\/?>)/,
        (_m, a, b) => `${a}${escaparXml(nombre)}${b}`,
      )
      .replace(
        /(<definedName name="_xlnm.Print_Area"[^>]*>)[\s\S]*?(<\/definedName>)/,
        (_m, a, b) => `${a}${nombreFormula}!$A$1:$T$${ultima}${b}`,
      )
      .replace(
        /(<definedName name="_xlnm.Print_Titles"[^>]*>)[\s\S]*?(<\/definedName>)/,
        (_m, a, b) => `${a}${nombreFormula}!$1:$4${b}`,
      ),
  );
  const propiedades = zip.file("docProps/app.xml");
  if (propiedades)
    zip.file(
      "docProps/app.xml",
      (await propiedades.async("string")).replace(
        /<TitlesOfParts>[\s\S]*?<\/TitlesOfParts>/,
        `<TitlesOfParts><vt:vector size="1" baseType="lpstr"><vt:lpstr>${escaparXml(nombre)}</vt:lpstr></vt:vector></TitlesOfParts>`,
      ),
    );
  // No interpolar nombres en fórmulas: los campos se escriben como inlineStr.
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
