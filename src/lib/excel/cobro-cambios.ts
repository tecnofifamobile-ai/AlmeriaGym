import type { FilaCobroExcel } from "./cobro-workbook";
import type { ModificacionControl } from "@/lib/modificaciones/control";
import { escaparXml } from "./asistencia-layout";

export const COLORES_CAMBIOS_COBRO = {
  baja: "F89A9A",
  modificacion: "F9F4AD",
  alta: "BBF4B2",
} as const;
export type MarcaCambioCobro = keyof typeof COLORES_CAMBIOS_COBRO;

export function usarLeyendaCambiosCobro(
  year: number,
  mes: number,
  pretemporada = false,
) {
  return !pretemporada && (year > 2026 || (year === 2026 && mes >= 11));
}

export function integrarCambiosCobro(
  filas: FilaCobroExcel[],
  cambios: ModificacionControl[],
): FilaCobroExcel[] {
  const resultado = filas.map((f) => ({ ...f }));
  for (const cambio of cambios) {
    const indice = resultado.findIndex((f) => f.gimnastaId === cambio.id);
    const baja = cambio.tipo === "Baja" || cambio.tipo === "Retirada del grupo";
    if (baja && cambio.anterior) {
      const horarios: FilaCobroExcel["horarios"] = {};
      for (const m of cambio.anterior.horario.matchAll(
        /(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo)\s+(\d{2}:\d{2})(?::\d{2})?\s*[–—-]\s*(\d{2}:\d{2})(?::\d{2})?/g,
      )) {
        const texto = `${m[2]} - ${m[3]}`;
        horarios[m[1]] = {
          hora_inicio: m[2],
          hora_fin: m[3],
          texto: horarios[m[1]] ? `${horarios[m[1]].texto} / ${texto}` : texto,
        };
      }
      const fila: FilaCobroExcel = {
        gimnastaId: cambio.id,
        nombre: cambio.nombre,
        telefono: cambio.telefono,
        minutosSemanales: cambio.anterior.minutos,
        horarios,
        precio: 0,
        marca: "baja",
      };
      if (indice >= 0) resultado[indice] = fila;
      else resultado.push(fila);
    } else if (indice >= 0) {
      resultado[indice].marca =
        cambio.tipo === "Alta" ? "alta" : "modificacion";
    }
  }
  return resultado.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Clona solo estilos afectados: bordes, alineación, sangría y formatos permanecen nativos. */
export function resaltarCambiosCobro(
  hoja: string,
  estilos: string,
  filas: FilaCobroExcel[],
) {
  const fuentesBloque = estilos.match(/<fonts\b[^>]*>[\s\S]*?<\/fonts>/)![0];
  const rellenosBloque = estilos.match(/<fills\b[^>]*>[\s\S]*?<\/fills>/)![0];
  const formatosBloque = estilos.match(
    /<cellXfs\b[^>]*>[\s\S]*?<\/cellXfs>/,
  )![0];
  const fuentes: string[] =
    fuentesBloque.match(/<font\b[^>]*>[\s\S]*?<\/font>/g) ?? [];
  const rellenos: string[] =
    rellenosBloque.match(/<fill\b[^>]*>[\s\S]*?<\/fill>/g) ?? [];
  const formatos: string[] =
    formatosBloque.match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) ?? [];
  const fillIds = new Map<string, number>();
  const fontIds = new Map<string, number>();
  const cache = new Map<string, number>();
  const atributo = (xml: string, key: string, valor: number) =>
    new RegExp(`\\b${key}="[^"]*"`).test(xml)
      ? xml.replace(new RegExp(`\\b${key}="[^"]*"`), `${key}="${valor}"`)
      : xml.replace(/^<xf\b/, `<xf ${key}="${valor}"`);
  hoja = hoja.replace(/<row\b[^>]*>[\s\S]*?<\/row>/g, (filaXml) => {
    const n = Number(filaXml.match(/\br="(\d+)"/)?.[1]);
    const marca = filas[n - 8]?.marca;
    if (n < 8 || !marca) return filaXml;
    const color = COLORES_CAMBIOS_COBRO[marca];
    if (!fillIds.has(color)) {
      fillIds.set(color, rellenos.length);
      rellenos.push(
        `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`,
      );
    }
    return filaXml.replace(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g, (celda) => {
      const columna = celda.match(/\br="([A-Z]+)\d+"/)?.[1] ?? "";
      if (!/^[C-V]$/.test(columna)) return celda;
      const original = Number(celda.match(/\bs="(\d+)"/)?.[1] ?? 0);
      const tachar = marca === "baja" && (/^[E-P]$/.test(columna) || /^[ST]$/.test(columna));
      const key = `${original}:${color}:${tachar}`;
      if (!cache.has(key)) {
        let nuevo = atributo(
          atributo(formatos[original], "fillId", fillIds.get(color)!),
          "applyFill",
          1,
        );
        if (tachar) {
          const fontId = nuevo.match(/\bfontId="(\d+)"/)?.[1] ?? "0";
          if (!fontIds.has(fontId)) {
            fontIds.set(fontId, fuentes.length);
            fuentes.push(
              fuentes[Number(fontId)]
                .replace(/<strike\b[^>]*\/>/g, "")
                .replace("</font>", "<strike/></font>"),
            );
          }
          nuevo = atributo(
            atributo(nuevo, "fontId", fontIds.get(fontId)!),
            "applyFont",
            1,
          );
        }
        cache.set(key, formatos.length);
        formatos.push(nuevo);
      }
      return /\bs="\d+"/.test(celda)
        ? celda.replace(/\bs="\d+"/, `s="${cache.get(key)}"`)
        : celda.replace(/^<c\b/, `<c s="${cache.get(key)}"`);
    });
  });
  const bloque = (original: string, tag: string, elementos: string[]) =>
    original
      .replace(/\bcount="\d+"/, `count="${elementos.length}"`)
      .replace(
        new RegExp(`>[\\s\\S]*</${tag}>$`),
        `>${elementos.join("")}</${tag}>`,
      );
  estilos = estilos
    .replace(fuentesBloque, bloque(fuentesBloque, "fonts", fuentes))
    .replace(rellenosBloque, bloque(rellenosBloque, "fills", rellenos))
    .replace(formatosBloque, bloque(formatosBloque, "cellXfs", formatos));
  const leyenda = (
    [
      ["baja", "Bajas"],
      ["modificacion", "Modificaciones"],
      ["alta", "Altas"],
    ] as const
  )
    .map(
      ([tipo, texto], i) =>
        `<r><rPr><sz val="14"/><color rgb="FF${COLORES_CAMBIOS_COBRO[tipo]}"/></rPr><t xml:space="preserve">■ </t></r><r><rPr><b/><sz val="14"/><color rgb="FF002060"/></rPr><t xml:space="preserve">${escaparXml(texto)}${i < 2 ? "\n" : ""}</t></r>`,
    )
    .join("");
  hoja = hoja.replace(
    /<c\b(?=[^>]*\br="P1")[^>]*?(?:\/>|>[\s\S]*?<\/c>)/,
    (celda) => {
      const attrs = celda
        .match(/^<c\b([^>]*?)(?:\/?>)/)![1]
        .replace(/\s+t="[^"]*"/g, "")
        .replace(/\/$/, "");
      return `<c${attrs} t="inlineStr"><is>${leyenda}</is></c>`;
    },
  );
  return { hoja, estilos };
}
