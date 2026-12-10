import { rgb } from "pdf-lib";
import { COLORES_GRUPO as C, crearDocumentoGrupo } from "./documento-grupo";
import type { RecursosFichaPdf } from "./expediente";
import type {
  ExpedienteGrupoPdf,
  PersonaExpedienteGrupo,
} from "@/lib/grupos/expedienteGrupo";
import { ETIQUETAS_ROL } from "@/lib/dominio";

function horariosPersona(p: PersonaExpedienteGrupo): string[] {
  const tramos = new Map<string, string[]>();
  for (const h of p.horarios) {
    const valido = h.inicio && h.fin && h.fin > h.inicio;
    const clave = valido ? `${h.inicio} - ${h.fin}` : "Horario por completar";
    tramos.set(clave, [...(tramos.get(clave) ?? []), h.dia]);
  }
  return [...tramos].map(([hora, dias]) => `${dias.join(", ")} · ${hora}`);
}

/** Agenda y directorio visual; los recuentos se apoyan en el horario de cada persona. */
export async function generarPdfGrupo(
  grupo: ExpedienteGrupoPdf,
  recursos: RecursosFichaPdf,
  fotos: Map<string, Uint8Array> = new Map(),
) {
  const d = await crearDocumentoGrupo(
    grupo.nombre,
    grupo.emitido,
    recursos,
    fotos,
  );
  const titulos = d.envolver(grupo.nombre, d.ancho - 32, 21, true);
  const alto = 40 + titulos.length * 28;
  d.tarjeta(d.margen, d.y, d.ancho, alto, C.azul, false, 12);
  d.texto(
    "Expediente deportivo del grupo",
    d.margen + 16,
    d.y + 12,
    8,
    false,
    rgb(0.55, 0.88, 0.75),
  );
  d.lineas(titulos, d.margen + 16, d.y + 29, 21, true, rgb(1, 1, 1), 28);
  d.y += alto + 20;

  const datos = [
    ["Sede", grupo.sede || "No indicada"],
    ["Coordinación", grupo.entrenador || "No indicada"],
    [
      "Ámbito",
      grupo.padre ||
        (grupo.unidades.length > 1
          ? "Categoría con grupos de entrenamiento"
          : "Grupo de entrenamiento"),
    ],
    [
      "Composición",
      `${grupo.total} gimnastas activos${grupo.pruebas ? ` · ${grupo.pruebas} en prueba` : ""}`,
    ],
  ];
  const filasDatos = Array.from({ length: 2 }, (_, fila) =>
    datos.slice(fila * 2, fila * 2 + 2).map(([etiqueta, valor]) => ({
      etiqueta,
      lineas: d.envolver(valor, (d.ancho - 44) / 2, 9.5),
    })),
  );
  const alturas = filasDatos.map(
    (fila) => 18 + Math.max(...fila.map((c) => c.lineas.length)) * 13,
  );
  const altoOrganizacion = 44 + alturas.reduce((a, b) => a + b, 0);
  d.tarjeta(d.margen, d.y, d.ancho, altoOrganizacion);
  d.texto("Organización del grupo", d.margen + 14, d.y + 12, 11, true);
  let top = d.y + 38;
  filasDatos.forEach((fila, i) => {
    fila.forEach((c, col) => {
      const x = d.margen + 14 + (col * d.ancho) / 2;
      d.texto(c.etiqueta, x, top, 7.5, false, C.gris);
      d.lineas(c.lineas, x, top + 12, 9.5);
    });
    top += alturas[i];
  });
  d.y += altoOrganizacion + 19;
  d.titulo(
    "Agenda semanal",
    `Cada tramo indica las personas que coinciden. Mayor coincidencia: ${grupo.pico} personas. Quienes están en prueba ya están incluidos.`,
    100,
  );

  const w = (d.ancho - 12) / 2;
  const dias = grupo.dias.map((dia) => {
    const tramos = grupo.tramos.filter((t) => t.dia === dia.dia);
    const nombres = [...new Set(tramos.flatMap((t) => t.grupos))].join(" · ");
    const pie = d.envolver(nombres, w - 24, 7.5);
    return {
      ...dia,
      tramos,
      pie,
      alto: 49 + tramos.length * 20 + pie.length * 11,
    };
  });
  for (let i = 0; i < dias.length; i += 2) {
    const fila = dias.slice(i, i + 2),
      altoFila = Math.max(...fila.map((dia) => dia.alto));
    if (d.espacio(altoFila + 12))
      d.titulo("Agenda semanal · continuación", grupo.nombre, altoFila);
    fila.forEach((dia, col) => {
      const x = d.margen + col * (w + 12);
      d.tarjeta(x, d.y, w, altoFila);
      d.texto(dia.dia, x + 12, d.y + 11, 10.5, true);
      d.texto(
        `${dia.personas} personas en el día`,
        x + 12,
        d.y + 28,
        7.5,
        false,
        C.gris,
      );
      dia.tramos.forEach((t, n) => {
        const y = d.y + 45 + n * 20;
        d.texto(`${t.inicio} - ${t.fin}`, x + 12, y, 8.5);
        d.texto(
          `${t.personas} personas${t.pruebas ? ` · ${t.pruebas} en prueba` : ""}`,
          x + w - 112,
          y,
          7.5,
          true,
          C.verde,
        );
      });
      d.lineas(
        dia.pie,
        x + 12,
        d.y + 45 + dia.tramos.length * 20,
        7.5,
        false,
        C.gris,
        11,
      );
    });
    d.y += altoFila + 12;
  }
  if (!dias.length)
    d.parrafo("No hay horarios completos registrados para elaborar la agenda.");
  if (grupo.avisos.length) {
    d.y += 5;
    d.titulo("Para completar la organización", "", 30);
    grupo.avisos.forEach((a) => d.parrafo(a));
  }

  if (grupo.unidades.length > 1) {
    d.y += 5;
    d.titulo("Grupos de entrenamiento", "", 65);
    const n = Math.min(3, grupo.unidades.length);
    const ancho = (d.ancho - (n - 1) * 10) / n;
    for (let i = 0; i < grupo.unidades.length; i += n) {
      const fila = grupo.unidades.slice(i, i + n).map((u) => ({
        u,
        nombre: d.envolver(u.nombre, ancho - 20, 9.5, true),
        detalle: d.envolver(
          [u.sede, u.entrenador].filter(Boolean).join(" · "),
          ancho - 20,
          7.5,
        ),
      }));
      const alto = Math.max(
        ...fila.map((u) => 37 + u.nombre.length * 13 + u.detalle.length * 11),
      );
      if (d.espacio(alto + 12))
        d.titulo("Grupos de entrenamiento · continuación", "", alto);
      fila.forEach((f, col) => {
        const x = d.margen + col * (ancho + 10);
        d.tarjeta(x, d.y, ancho, alto);
        d.lineas(f.nombre, x + 10, d.y + 10, 9.5, true, C.azul, 13);
        d.texto(
          `${f.u.personas.length} integrantes`,
          x + 10,
          d.y + 14 + f.nombre.length * 13,
          8,
          true,
          C.verde,
        );
        d.lineas(
          f.detalle,
          x + 10,
          d.y + 29 + f.nombre.length * 13,
          7.5,
          false,
          C.gris,
          11,
        );
      });
      d.y += alto + 12;
    }
  }

  const directorio = (
    titulo: string,
    personas: PersonaExpedienteGrupo[],
    detalle: string,
  ) => {
    const preparar = (p: PersonaExpedienteGrupo) => {
      const nombre = d.envolver(
        p.nombre.replace(/^([^,]+),\s*(.+)$/, "$2 $1"),
        w - 67,
        9.5,
        true,
      );
      const rol =
        p.rol && p.rol in ETIQUETAS_ROL
          ? ETIQUETAS_ROL[p.rol as keyof typeof ETIQUETAS_ROL]
          : null;
      const contexto = [
        p.edad === null ? null : `${p.edad} años`,
        rol,
        p.prueba ? "En prueba" : null,
        p.motivo,
      ]
        .filter(Boolean)
        .join(" · ");
      const meta = d.envolver(contexto, w - 67, 7.5);
      const horario = d.envolver(
        horariosPersona(p).join("\n") || "Horario pendiente de definir",
        w - 24,
        8,
      );
      const contactos = p.contactos.length
        ? d.envolver(p.contactos.join(" · "), w - 24, 7.5)
        : [];
      const cabecera = Math.max(42, nombre.length * 13 + meta.length * 11 + 4);
      return {
        p,
        nombre,
        meta,
        horario,
        contactos,
        cabecera,
        alto: 26 + cabecera + horario.length * 12 + contactos.length * 11,
      };
    };
    const fichas = personas.map(preparar);
    const reserva = fichas.length
      ? Math.max(...fichas.slice(0, 2).map((f) => f.alto))
      : 35;
    d.titulo(titulo, detalle, reserva);
    if (!fichas.length) {
      d.parrafo("No hay gimnastas activos en este grupo.");
      return;
    }
    for (let i = 0; i < fichas.length; i += 2) {
      const fila = fichas.slice(i, i + 2),
        altoFila = Math.max(...fila.map((f) => f.alto));
      if (d.espacio(altoFila + 12))
        d.titulo(`${titulo} · continuación`, detalle, altoFila);
      fila.forEach((f, col) => {
        const x = d.margen + col * (w + 12),
          top = d.y;
        d.tarjeta(x, top, w, altoFila);
        const partesNombre = f.p.nombre.split(",");
        const iniciales = `${partesNombre[1]?.trim()[0] ?? ""}${partesNombre[0]?.trim()[0] ?? ""}`;
        d.avatar(f.p.id, iniciales, x + 11, top + 12, 36);
        d.lineas(f.nombre, x + 56, top + 11, 9.5, true, C.azul, 13);
        d.lineas(
          f.meta,
          x + 56,
          top + 15 + f.nombre.length * 13,
          7.5,
          false,
          C.gris,
          11,
        );
        d.lineas(
          f.horario,
          x + 12,
          top + f.cabecera + 16,
          8,
          false,
          C.azul,
          12,
        );
        d.lineas(
          f.contactos,
          x + 12,
          top + f.cabecera + 19 + f.horario.length * 12,
          7.5,
          false,
          C.verde,
          11,
        );
      });
      d.y += altoFila + 12;
    }
  };

  if (grupo.total) {
    d.espacio(260);
    d.titulo(
      "Integrantes y horarios",
      "Directorio del equipo con su horario individual. Las personas inscritas en varios grupos figuran en cada grupo, pero cuentan una sola vez en el total.",
      90,
    );
    for (const unidad of grupo.unidades)
      directorio(
        unidad.nombre,
        unidad.personas,
        [
          `${unidad.personas.length} integrantes`,
          unidad.sede,
          unidad.entrenador,
        ]
          .filter(Boolean)
          .join(" · "),
      );
    if (grupo.sinGrupo.length)
      directorio(
        "Pendientes de asignación operativa",
        grupo.sinGrupo,
        "Están registrados en un contenedor; falta concretar su grupo y horario.",
      );
  }
  if (grupo.cambios.length) {
    d.titulo(
      "Próximos cambios del grupo",
      "Información prevista; los recuentos anteriores reflejan la composición guardada actualmente.",
      60,
    );
    grupo.cambios.forEach((c) =>
      d.parrafo(
        `${c.fecha} · ${c.nombre}: ${c.origen} → ${c.destino}. ${c.estado}.`,
      ),
    );
  }
  if (grupo.conservadas.length) {
    d.nuevaPagina();
    d.titulo(
      "Integrantes fuera de actividad",
      "Personas inactivas o grupos fuera de actividad. Se conservan como referencia y no forman parte de la agenda activa.",
      90,
    );
    for (const u of grupo.conservadas)
      directorio(u.nombre, u.personas, "Referencia conservada del grupo");
  }
  return d.guardar();
}
