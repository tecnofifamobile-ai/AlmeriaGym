import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { edadCronologica } from "@/lib/expediente";
import { ETIQUETAS_ROL } from "@/lib/dominio";
import type { FichaAlumnoExportable } from "@/types/expediente";

export type RecursosFichaPdf = {
  regular: Uint8Array;
  negrita: Uint8Array;
  escudo: Uint8Array;
  foto?: Uint8Array;
  ejemplo?: boolean;
};

const A4 = [595.28, 841.89] as const;
const MARGEN = 40;
const ANCHO = A4[0] - MARGEN * 2;
const LIMITE = A4[1] - 70;
const AZUL = rgb(0.055, 0.13, 0.25);
const VERDE = rgb(0, 0.43, 0.32);
const GRIS = rgb(0.36, 0.42, 0.49);
const LINEA = rgb(0.86, 0.9, 0.92);
const FONDO = rgb(0.955, 0.973, 0.978);

const fecha = (valor: string, hora = false) => {
  const d = new Date(valor.length === 10 ? `${valor}T12:00:00Z` : valor);
  return Number.isNaN(d.getTime())
    ? "No registrada"
    : new Intl.DateTimeFormat("es-ES", {
        dateStyle: "medium",
        ...(hora ? { timeStyle: "short" as const } : {}),
        timeZone: "Europe/Madrid",
      }).format(d);
};
const rol = (valor: string | null) =>
  valor && valor in ETIQUETAS_ROL
    ? ETIQUETAS_ROL[valor as keyof typeof ETIQUETAS_ROL]
    : "No indicado";

/** A4 vectorial, texto seleccionable y fuentes incrustadas; sin capturas de pantalla. */
export async function generarPdfExpediente(
  ficha: FichaAlumnoExportable,
  recursos: RecursosFichaPdf,
) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [normal, bold, escudo, foto] = await Promise.all([
    doc.embedFont(recursos.regular, { subset: true }),
    doc.embedFont(recursos.negrita, { subset: true }),
    doc.embedPng(recursos.escudo),
    recursos.foto ? doc.embedPng(recursos.foto) : null,
  ]);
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
  const a = ficha.alumno;
  const nombre = `${a.nombre} ${a.apellidos}`.trim();
  doc.setTitle(`Expediente de ${nombre}`);
  doc.setAuthor("CD Stella Maris · AcroStella");
  doc.setCreator("AcroStella");
  doc.setLanguage("es-ES");
  doc.setCreationDate(new Date(ficha.emitido));
  doc.setModificationDate(new Date(ficha.emitido));

  let page!: PDFPage;
  let y = 0;
  let bloqueX = MARGEN;
  let bloqueAncho = ANCHO;
  let seguimiento = false;
  let inicioSeguimiento = 0;
  let informacion = false;
  let inicioInformacion = 0;
  let minimoInformacion = 0;
  const envolver = (
    s: string,
    ancho: number,
    tam = 10,
    fuente: PDFFont = normal,
  ): string[] => {
    const lineas: string[] = [];
    for (const parrafo of limpiar(s).split("\n")) {
      let linea = "";
      for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
        const candidata = linea ? `${linea} ${palabra}` : palabra;
        if (fuente.widthOfTextAtSize(candidata, tam) <= ancho) {
          linea = candidata;
          continue;
        }
        if (linea) lineas.push(linea);
        linea = "";
        // También partir URLs o palabras sin espacios; nunca reducir la letra para ocultar contenido.
        for (const letra of palabra) {
          if (fuente.widthOfTextAtSize(linea + letra, tam) > ancho && linea) {
            lineas.push(linea);
            linea = "";
          }
          linea += letra;
        }
      }
      lineas.push(linea);
    }
    return lineas;
  };
  const texto = (
    s: string,
    x: number,
    top: number,
    tam = 10,
    fuente = normal,
    color = AZUL,
  ) => {
    page.drawText(limpiar(s).replace(/\n/g, " "), {
      x,
      y: A4[1] - top - tam,
      size: tam,
      font: fuente,
      color,
    });
  };
  const lineas = (
    lista: string[],
    x: number,
    top: number,
    tam = 10,
    fuente = normal,
    color = AZUL,
    alto = tam * 1.45,
  ) => {
    lista.forEach((s, i) => texto(s, x, top + i * alto, tam, fuente, color));
  };
  const rect = (
    x: number,
    top: number,
    ancho: number,
    alto: number,
    color = FONDO,
  ) => {
    page.drawRectangle({
      x,
      y: A4[1] - top - alto,
      width: ancho,
      height: alto,
      color,
    });
  };
  const tarjeta = (
    x: number,
    top: number,
    ancho: number,
    alto: number,
    color = rgb(1, 1, 1),
    borde = true,
    radio = 8,
  ) => {
    const r = Math.min(radio, alto / 2, ancho / 2);
    page.drawSvgPath(
      `M ${r} 0 H ${ancho - r} Q ${ancho} 0 ${ancho} ${r} V ${alto - r} Q ${ancho} ${alto} ${ancho - r} ${alto} H ${r} Q 0 ${alto} 0 ${alto - r} V ${r} Q 0 0 ${r} 0 Z`,
      {
        x,
        y: A4[1] - top,
        color,
        ...(borde ? { borderColor: LINEA, borderWidth: 0.65 } : {}),
      },
    );
  };
  const marco = (top: number, alto: number) => {
    const w = ANCHO,
      r = 10;
    page.drawSvgPath(
      `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${alto - r} Q ${w} ${alto} ${w - r} ${alto} H ${r} Q 0 ${alto} 0 ${alto - r} V ${r} Q 0 0 ${r} 0 Z`,
      {
        x: MARGEN,
        y: A4[1] - top,
        borderColor: LINEA,
        borderWidth: 0.7,
      },
    );
  };
  const cabeceraPanel = (nombre: string) => {
    texto(nombre, MARGEN + 14, y + 10, 11, bold);
    y += 30;
  };
  const regla = (top: number) =>
    page.drawLine({
      start: { x: MARGEN, y: A4[1] - top },
      end: { x: A4[0] - MARGEN, y: A4[1] - top },
      color: LINEA,
      thickness: 0.7,
    });
  const nuevaPagina = (primera = false) => {
    if (informacion)
      marco(
        inicioInformacion,
        Math.max(y, minimoInformacion) - inicioInformacion + 8,
      );
    if (seguimiento)
      marco(inicioSeguimiento, Math.max(35, y - inicioSeguimiento + 8));
    page = doc.addPage([...A4]);
    rect(0, 0, A4[0], 5, AZUL);
    page.drawImage(escudo, { x: MARGEN, y: A4[1] - 73, width: 48, height: 48 });
    texto("CD STELLA MARIS", 101, 27, 12, bold);
    texto("Gimnasia acrobática", 101, 47, 9, normal, GRIS);
    const etiqueta = recursos.ejemplo
      ? "EJEMPLO · DATOS FICTICIOS"
      : "ACROSTELLA";
    texto(
      etiqueta,
      A4[0] - MARGEN - bold.widthOfTextAtSize(etiqueta, 8),
      27,
      8,
      bold,
      VERDE,
    );
    const emision = `Emitido el ${fecha(ficha.emitido)}`;
    texto(
      emision,
      A4[0] - MARGEN - normal.widthOfTextAtSize(emision, 8),
      47,
      8,
      normal,
      GRIS,
    );
    regla(84);
    y = 102;
    if (!primera) {
      const cabecera = envolver(nombre, ANCHO, 13, bold);
      lineas(cabecera, MARGEN, y, 13, bold);
      y += cabecera.length * 19 + 7;
      texto("CONTINUACIÓN DEL EXPEDIENTE", MARGEN, y, 8, normal, GRIS);
      y += 28;
    }
    if (informacion) {
      bloqueX = MARGEN + 14;
      bloqueAncho = ANCHO - 28;
      inicioInformacion = y;
      minimoInformacion = y;
      cabeceraPanel("Información del alumno · continuación");
    }
    if (seguimiento) {
      inicioSeguimiento = y;
      cabeceraPanel("Seguimiento · continuación");
    }
  };
  const espacio = (alto: number) => {
    if (y + alto > LIMITE) nuevaPagina();
  };
  const titulo = (s: string, reserva = 45) => {
    espacio(26 + reserva);
    texto(s, bloqueX, y - 1, 9.5, bold, VERDE);
    y += 21;
  };
  const campos = (pares: [string, string][]) => {
    for (const [etiqueta, valor] of pares) {
      const lista = envolver(valor, bloqueAncho - 20, 9.5, normal);
      espacio(25 + lista.length * 13);
      texto(etiqueta, bloqueX, y, 7.5, normal, GRIS);
      lineas(lista, bloqueX, y + 12, 9.5, normal, AZUL, 13);
      y += 18 + lista.length * 13;
    }
  };
  const parrafo = (contenido: string, encabezado?: string, meta?: string) => {
    const pendientes = envolver(contenido, bloqueAncho, 9.5);
    let continuacion = false;
    while (pendientes.length) {
      const titulares = encabezado
        ? envolver(
            `${encabezado}${continuacion ? " (continuación)" : ""}`,
            bloqueAncho,
            9,
            bold,
          )
        : [];
      const metadatos = meta ? envolver(meta, bloqueAncho, 8) : [];
      const cabecera = titulares.length * 13 + metadatos.length * 12;
      espacio(cabecera + 48);
      const cantidad = Math.max(
        1,
        Math.floor((LIMITE - y - cabecera - 12) / 14.5),
      );
      const parte = pendientes.splice(0, cantidad);
      const alto = cabecera + parte.length * 14.5 + 10;
      let top = y + 1;
      lineas(titulares, bloqueX, top, 9, bold, AZUL, 13);
      top += titulares.length * 13;
      lineas(metadatos, bloqueX, top, 8, normal, GRIS, 12);
      top += metadatos.length * 12 + (cabecera ? 4 : 0);
      lineas(parte, bloqueX, top, 9.5, normal, AZUL, 14.5);
      y += alto + 6;
      if (pendientes.length) {
        nuevaPagina();
        continuacion = true;
      }
    }
  };

  nuevaPagina(true);
  const nombres = envolver(nombre, ANCHO - 143, 21, bold);
  const estado = [
    a.activo ? "Activo" : "Inactivo",
    ...(a.en_prueba ? ["En prueba"] : []),
    a.matricula_realizada ? "Matrícula realizada" : "Matrícula pendiente",
  ].join(" · ");
  const estados = envolver(estado, ANCHO - 143, 9);
  const altoIdentidad = Math.max(
    104,
    43 + nombres.length * 28 + estados.length * 14,
  );
  tarjeta(MARGEN, y, ANCHO, altoIdentidad, AZUL, false, 12);
  const fotoTop = y + 12;
  if (foto)
    page.drawImage(foto, {
      x: MARGEN + 17,
      y: A4[1] - fotoTop - 80,
      width: 80,
      height: 80,
    });
  else {
    page.drawCircle({
      x: MARGEN + 57,
      y: A4[1] - fotoTop - 40,
      size: 40,
      color: rgb(0.88, 0.93, 0.92),
    });
    const iniciales = [a.nombre.trim()[0], a.apellidos.trim()[0]]
      .filter(Boolean)
      .join("")
      .toLocaleUpperCase("es");
    texto(
      iniciales,
      MARGEN + 57 - bold.widthOfTextAtSize(iniciales, 23) / 2,
      fotoTop + 23,
      23,
      bold,
      VERDE,
    );
  }
  const inicioTexto = MARGEN + 114;
  texto(
    "Expediente del alumno",
    inicioTexto,
    y + 14,
    8,
    bold,
    rgb(0.55, 0.88, 0.75),
  );
  lineas(nombres, inicioTexto, y + 29, 21, bold, rgb(1, 1, 1), 28);
  lineas(
    estados,
    inicioTexto,
    y + 35 + nombres.length * 28,
    9,
    normal,
    rgb(0.78, 0.86, 0.91),
    14,
  );
  y += altoIdentidad + 19;

  const hoy = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Madrid",
  }).format(new Date(ficha.emitido));
  informacion = true;
  inicioInformacion = y;
  cabeceraPanel("Información del alumno");
  const inicioColumnas = y;
  const paginaColumnas = page;
  bloqueX = MARGEN + 14;
  bloqueAncho = 151;
  const personales: [string, string][] = [
    [
      "Nacimiento · edad actual",
      `${fecha(a.fecha_nacimiento)} · ${edadCronologica(a.fecha_nacimiento, hoy)} años`,
    ],
    ["Género", a.genero === "F" ? "Femenino" : "Masculino"],
    ["Rol preferido", rol(a.rol_preferido)],
    ...(!a.activo && a.fecha_inactivacion
      ? [["Inactivo desde", fecha(a.fecha_inactivacion)] as [string, string]]
      : []),
  ];
  titulo("Datos personales");
  campos(personales);
  y += 4;
  titulo("Contactos");
  campos([
    ["Contacto 1", a.telefono || "No registrado"],
    ["Contacto 2", a.telefono_secundario || "No registrado"],
  ]);
  const finColumnaPersonal = y;
  minimoInformacion = y;
  // Una columna compacta reúne los datos; la columna principal explica la actividad.
  page.drawLine({
    start: { x: MARGEN + 172, y: A4[1] - inicioColumnas },
    end: { x: MARGEN + 172, y: A4[1] - finColumnaPersonal },
    color: LINEA,
    thickness: 0.7,
  });
  bloqueX = MARGEN + 190;
  bloqueAncho = ANCHO - 204;
  y = inicioColumnas;
  titulo("Grupos y horarios", 80);
  if (!ficha.grupos.length) {
    texto("Sin grupos registrados.", bloqueX, y, 10, normal, GRIS);
    y += 30;
  }
  for (const grupo of ficha.grupos) {
    const etiqueta =
      grupo.estado === "vigente"
        ? "Vigente"
        : grupo.estado === "conservada"
          ? "Conservada"
          : "Histórico";
    const nombreGrupo = envolver(grupo.nombre, bloqueAncho - 87, 11, bold);
    const contexto = [
      grupo.padre,
      grupo.sede,
      grupo.entrenador ? `Entrenador: ${grupo.entrenador}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    const resto = envolver(contexto, bloqueAncho - 24, 8);
    const filasHorario = Math.max(grupo.horarios.length, 1);
    const alto =
      21 + nombreGrupo.length * 15 + filasHorario * 21 + resto.length * 12;
    espacio(alto);
    lineas(nombreGrupo, bloqueX, y + 2, 10.5, bold, AZUL, 15);
    const anchoEstado = normal.widthOfTextAtSize(etiqueta, 7.5) + 14;
    tarjeta(
      bloqueX + bloqueAncho - 11 - anchoEstado,
      y + 1,
      anchoEstado,
      16,
      rgb(0.92, 0.97, 0.95),
      false,
      8,
    );
    texto(
      etiqueta,
      bloqueX + bloqueAncho - 4 - anchoEstado,
      y + 4,
      7.5,
      normal,
      VERDE,
    );
    let filaTop = y + 11 + nombreGrupo.length * 15;
    for (const h of grupo.horarios) {
      texto(h.dia, bloqueX, filaTop, 9, normal, GRIS);
      texto(
        `${h.inicio || "--:--"} - ${h.fin || "--:--"}`,
        bloqueX + bloqueAncho - 109,
        filaTop,
        9,
        bold,
        AZUL,
      );
      filaTop += 21;
    }
    if (!grupo.horarios.length) {
      texto(
        "Horario pendiente de completar",
        bloqueX + 12,
        filaTop,
        8,
        normal,
        GRIS,
      );
      filaTop += 21;
    }
    lineas(resto, bloqueX, filaTop + 3, 8, normal, GRIS, 12);
    y += alto + 13;
  }
  if (ficha.conjuntos.length) {
    titulo("Conjuntos", 70);
    for (const conjunto of ficha.conjuntos) {
      parrafo(
        [
          `${conjunto.modalidad} · ${conjunto.categoria} · ${conjunto.via === "base" ? "Base" : conjunto.via === "absoluto" ? "Absoluto" : conjunto.via}`,
          `Rol: ${rol(conjunto.rol)}${conjunto.companeros.length ? ` · Con: ${conjunto.companeros.join(", ")}` : ""}`,
        ].join("\n"),
        conjunto.codigo,
      );
    }
  }
  if (page === paginaColumnas) y = Math.max(y, finColumnaPersonal);
  y += 6;
  marco(inicioInformacion, y - inicioInformacion);
  informacion = false;
  bloqueX = MARGEN + 14;
  bloqueAncho = ANCHO - 28;
  y += 15;
  const notas = ficha.notas;
  if (notas && (notas.generales || notas.observaciones.length)) {
    espacio(90);
    seguimiento = true;
    inicioSeguimiento = y;
    cabeceraPanel("Seguimiento");
    if (notas.generales) {
      titulo("Notas generales");
      parrafo(notas.generales);
    }
    if (notas.observaciones.length) {
      titulo("Observaciones del equipo", 65);
      for (const nota of notas.observaciones)
        parrafo(
          nota.contenido,
          nota.autor || "Equipo del club",
          `${fecha(nota.fecha, true)}${nota.actualizada ? ` · Revisada el ${fecha(nota.actualizada, true)}` : ""}`,
        );
    }
  }
  if (seguimiento) {
    marco(inicioSeguimiento, y - inicioSeguimiento + 5);
    seguimiento = false;
  }
  const paginas = doc.getPages();
  paginas.forEach((p, i) => {
    page = p;
    regla(A4[1] - 45);
    texto(
      recursos.ejemplo
        ? "Muestra de diseño · Todos los datos del alumno son ficticios"
        : notas
          ? "Uso interno del club · Incluye notas internas"
          : "Ficha de alumno · Datos a fecha de emisión",
      MARGEN,
      A4[1] - 34,
      7,
      normal,
      GRIS,
    );
    const numero = `${i + 1} / ${paginas.length}`;
    texto(
      numero,
      A4[0] - MARGEN - normal.widthOfTextAtSize(numero, 8),
      A4[1] - 35,
      8,
      normal,
      GRIS,
    );
  });
  return doc.save();
}
