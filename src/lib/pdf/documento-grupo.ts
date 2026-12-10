import {
  PDFDocument,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { RecursosFichaPdf } from "./expediente";

export const COLORES_GRUPO = {
  azul: rgb(0.055, 0.13, 0.25),
  verde: rgb(0, 0.43, 0.32),
  gris: rgb(0.36, 0.42, 0.49),
  linea: rgb(0.86, 0.9, 0.92),
  fondo: rgb(0.955, 0.973, 0.978),
};

/** Recursos y composición A4 vertical del expediente deportivo. */
export async function crearDocumentoGrupo(
  nombre: string,
  emitido: string,
  recursos: RecursosFichaPdf,
  fotos: Map<string, Uint8Array> = new Map(),
) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [normal, bold, escudo] = await Promise.all([
    pdf.embedFont(recursos.regular, { subset: true }),
    pdf.embedFont(recursos.negrita, { subset: true }),
    pdf.embedPng(recursos.escudo),
  ]);
  const imagenes = new Map(
    await Promise.all(
      [...fotos].map(
        async ([id, bytes]) => [id, await pdf.embedPng(bytes)] as const,
      ),
    ),
  );
  pdf.setTitle(`Expediente de grupo · ${nombre}`);
  pdf.setAuthor("CD Stella Maris · AcroStella");
  pdf.setCreator("AcroStella");
  pdf.setLanguage("es-ES");
  pdf.setCreationDate(new Date(emitido));
  pdf.setModificationDate(new Date(emitido));
  const W = 595.28,
    H = 841.89,
    margen = 36,
    ancho = W - margen * 2,
    limite = H - 58;
  const caracteres = new Set(normal.getCharacterSet());
  const limpiar = (s: string) =>
    Array.from(
      s
        .normalize("NFC")
        .replace(/[\u0000-\u0008\u000b-\u001f]/g, "")
        .replace(/[\u2010-\u2015]/g, "-")
        .replace(/\t/g, " "),
    )
      .filter((c) => c === "\n" || caracteres.has(c.codePointAt(0)!))
      .join("");
  let pagina!: PDFPage;
  const d = {
    y: 0,
    W,
    H,
    margen,
    ancho,
    limite,
    texto(
      s: string,
      x: number,
      top: number,
      tam = 9,
      negrita = false,
      color: RGB = COLORES_GRUPO.azul,
    ) {
      pagina.drawText(limpiar(s).replace(/\n/g, " "), {
        x,
        y: H - top - tam,
        size: tam,
        font: negrita ? bold : normal,
        color,
      });
    },
    envolver(s: string, w: number, tam = 9, negrita = false) {
      const fuente: PDFFont = negrita ? bold : normal;
      const resultado: string[] = [];
      for (const p of limpiar(s).split("\n")) {
        let linea = "";
        for (const palabra of p.split(/\s+/).filter(Boolean)) {
          const nueva = linea ? `${linea} ${palabra}` : palabra;
          if (fuente.widthOfTextAtSize(nueva, tam) <= w) {
            linea = nueva;
            continue;
          }
          if (linea) resultado.push(linea);
          linea = "";
          for (const letra of palabra) {
            if (linea && fuente.widthOfTextAtSize(linea + letra, tam) > w) {
              resultado.push(linea);
              linea = "";
            }
            linea += letra;
          }
        }
        resultado.push(linea);
      }
      return resultado;
    },
    lineas(
      lista: string[],
      x: number,
      top: number,
      tam = 9,
      negrita = false,
      color = COLORES_GRUPO.azul,
      alto = tam * 1.4,
    ) {
      lista.forEach((s, i) =>
        d.texto(s, x, top + i * alto, tam, negrita, color),
      );
    },
    tarjeta(
      x: number,
      top: number,
      w: number,
      h: number,
      color: RGB = rgb(1, 1, 1),
      borde = true,
      radio = 9,
    ) {
      const r = Math.min(radio, h / 2);
      pagina.drawSvgPath(
        `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`,
        {
          x,
          y: H - top,
          color,
          ...(borde
            ? { borderColor: COLORES_GRUPO.linea, borderWidth: 0.7 }
            : {}),
        },
      );
    },
    avatar(id: string, iniciales: string, x: number, top: number, tam = 36) {
      const foto = imagenes.get(id);
      if (foto)
        pagina.drawImage(foto, {
          x,
          y: H - top - tam,
          width: tam,
          height: tam,
        });
      else {
        pagina.drawCircle({
          x: x + tam / 2,
          y: H - top - tam / 2,
          size: tam / 2,
          color: rgb(0.9, 0.95, 0.93),
        });
        const t = limpiar(iniciales),
          size = tam * 0.32;
        d.texto(
          t,
          x + (tam - bold.widthOfTextAtSize(t, size)) / 2,
          top + tam * 0.27,
          size,
          true,
          COLORES_GRUPO.verde,
        );
      }
    },
    regla(top: number, x = margen, w = ancho) {
      pagina.drawLine({
        start: { x, y: H - top },
        end: { x: x + w, y: H - top },
        thickness: 0.6,
        color: COLORES_GRUPO.linea,
      });
    },
    nuevaPagina() {
      pagina = pdf.addPage([W, H]);
      pagina.drawRectangle({
        x: 0,
        y: H - 4,
        width: W,
        height: 4,
        color: COLORES_GRUPO.azul,
      });
      pagina.drawImage(escudo, { x: margen, y: H - 66, width: 40, height: 40 });
      d.texto("CD STELLA MARIS", margen + 52, 26, 11, true);
      d.texto(
        "Gimnasia acrobática",
        margen + 52,
        44,
        8,
        false,
        COLORES_GRUPO.gris,
      );
      const etiqueta = recursos.ejemplo
        ? "EJEMPLO · DATOS FICTICIOS"
        : "ACROSTELLA";
      d.texto(
        etiqueta,
        W - margen - bold.widthOfTextAtSize(etiqueta, 7.5),
        26,
        7.5,
        true,
        COLORES_GRUPO.verde,
      );
      const fecha = new Intl.DateTimeFormat("es-ES", {
        dateStyle: "medium",
        timeZone: "Europe/Madrid",
      }).format(new Date(emitido));
      d.texto(
        fecha,
        W - margen - normal.widthOfTextAtSize(fecha, 8),
        44,
        8,
        false,
        COLORES_GRUPO.gris,
      );
      d.regla(78);
      d.y = 94;
    },
    espacio(alto: number) {
      if (d.y + alto > limite) {
        d.nuevaPagina();
        return true;
      }
      return false;
    },
    titulo(s: string, detalle = "", reserva = 40) {
      const lineas = detalle ? d.envolver(detalle, ancho, 8.5) : [];
      const titulos = d.envolver(s, ancho, 12, true);
      d.espacio(14 * titulos.length + 12 + lineas.length * 12 + reserva);
      d.lineas(titulos, margen, d.y, 12, true, COLORES_GRUPO.azul, 16);
      d.y += 16 * titulos.length + 9;
      d.lineas(lineas, margen, d.y, 8.5, false, COLORES_GRUPO.gris, 12);
      d.y += lineas.length * 12 + (lineas.length ? 9 : 0);
    },
    parrafo(s: string) {
      for (const linea of d.envolver(s, ancho, 8.5)) {
        d.espacio(14);
        d.texto(linea, margen, d.y, 8.5, false, COLORES_GRUPO.gris);
        d.y += 13;
      }
      d.y += 7;
    },
    async guardar() {
      const paginas = pdf.getPages();
      paginas.forEach((p, i) => {
        pagina = p;
        d.regla(H - 35);
        d.texto(
          recursos.ejemplo
            ? "Muestra de diseño · Datos ficticios"
            : "Expediente deportivo del grupo · Uso interno · Información vigente al emitir",
          margen,
          H - 26,
          6.8,
          false,
          COLORES_GRUPO.gris,
        );
        const n = `${i + 1} / ${paginas.length}`;
        d.texto(
          n,
          W - margen - normal.widthOfTextAtSize(n, 8),
          H - 27,
          8,
          false,
          COLORES_GRUPO.gris,
        );
      });
      return pdf.save();
    },
  };
  d.nuevaPagina();
  return d;
}
