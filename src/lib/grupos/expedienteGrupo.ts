import { edadCronologica, horariosExpediente } from "@/lib/expediente";
import type { HorarioExpediente } from "@/types/expediente";

export const DIAS_EXPEDIENTE = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];
export type GrupoExpedienteOrigen = {
  id: string;
  nombre: string;
  padre_id: string | null;
  estado: string;
  sede: string | null;
  entrenador: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  dias: unknown;
  horarios: unknown;
};
export type MatriculaExpedienteOrigen = {
  id: string;
  grupo_id: string;
  gimnasta_id: string;
  horarios: unknown;
  hora_inicio: string | null;
  hora_fin: string | null;
  gimnasta: null | {
    id: string;
    nombre: string;
    apellidos: string;
    fecha_nacimiento: string;
    activo: boolean;
    en_prueba: boolean;
    rol_preferido: string | null;
    telefono: string | null;
    telefono_secundario: string | null;
    ruta_foto?: string | null;
  };
};
export type PersonaExpedienteGrupo = {
  id: string;
  nombre: string;
  edad: number | null;
  rol: string | null;
  prueba: boolean;
  contactos: string[];
  horarios: HorarioExpediente[];
  minutos: number;
  incompleto: boolean;
  motivo: string | null;
};
export type CambioExpedienteGrupo = {
  nombre: string;
  fecha: string;
  origen: string;
  destino: string;
  estado: string;
};
export type ExpedienteGrupoPdf = {
  emitido: string;
  fecha: string;
  nombre: string;
  padre: string | null;
  sede: string | null;
  entrenador: string | null;
  estado: string;
  contactos: boolean;
  unidades: {
    nombre: string;
    sede: string | null;
    entrenador: string | null;
    personas: PersonaExpedienteGrupo[];
  }[];
  conservadas: { nombre: string; personas: PersonaExpedienteGrupo[] }[];
  sinGrupo: PersonaExpedienteGrupo[];
  total: number;
  pruebas: number;
  sinHorario: number;
  pico: number;
  dias: { dia: string; personas: number; pico: number }[];
  tramos: {
    dia: string;
    inicio: string;
    fin: string;
    personas: number;
    pruebas: number;
    grupos: string[];
  }[];
  avisos: string[];
  cambios: CambioExpedienteGrupo[];
};

export function idsAmbitoGrupo(
  grupos: GrupoExpedienteOrigen[],
  id: string,
): Set<string> {
  const ids = new Set([id]);
  let anterior = 0;
  while (anterior !== ids.size) {
    anterior = ids.size;
    for (const grupo of grupos)
      if (grupo.padre_id && ids.has(grupo.padre_id)) ids.add(grupo.id);
  }
  return ids;
}
function minuto(hora: string): number | null {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hora)
    ? Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3))
    : null;
}
const hora = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function intervalos(
  horarios: HorarioExpediente[],
  dia: string,
): [number, number][] {
  const tramos = horarios
    .filter((h) => h.dia === dia)
    .flatMap((h): [number, number][] => {
      const a = minuto(h.inicio),
        b = minuto(h.fin);
      return a !== null && b !== null && b > a ? [[a, b]] : [];
    })
    .sort((a, b) => a[0] - b[0]);
  const unidos: [number, number][] = [];
  for (const [a, b] of tramos) {
    const ultimo = unidos.at(-1);
    if (ultimo && a <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], b);
    else unidos.push([a, b]);
  }
  return unidos;
}
const ordenar = (a: PersonaExpedienteGrupo, b: PersonaExpedienteGrupo) =>
  a.nombre.localeCompare(b.nombre, "es");

/** Lectura operativa: no aplica cambios ni convierte matrículas en asistencias. */
export function componerExpedienteGrupo(
  grupos: GrupoExpedienteOrigen[],
  matriculas: MatriculaExpedienteOrigen[],
  id: string,
  emitido: string,
  opciones: { contactos: boolean; conservadas: boolean },
  cambios: CambioExpedienteGrupo[] = [],
): ExpedienteGrupoPdf | null {
  const raiz = grupos.find((g) => g.id === id);
  if (!raiz) return null;
  const fecha = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Madrid",
  }).format(new Date(emitido));
  const ids = idsAmbitoGrupo(grupos, id);
  const contenedores = new Set(
    grupos
      .filter((g) => g.padre_id && g.estado !== "archivado")
      .map((g) => g.padre_id),
  );
  const vigente = (g: GrupoExpedienteOrigen) =>
    g.estado !== "archivado" &&
    (!g.fecha_inicio || g.fecha_inicio <= fecha) &&
    (!g.fecha_fin || g.fecha_fin >= fecha);
  const operativo = (g: GrupoExpedienteOrigen) => {
    const vistos = new Set<string>();
    let actual: GrupoExpedienteOrigen | undefined = g;
    while (actual && !vistos.has(actual.id)) {
      if (!vigente(actual)) return false;
      vistos.add(actual.id);
      actual = grupos.find((p) => p.id === actual!.padre_id);
    }
    return !actual;
  };
  const resumen: ExpedienteGrupoPdf = {
    emitido,
    fecha,
    nombre: raiz.nombre,
    padre: grupos.find((g) => g.id === raiz.padre_id)?.nombre ?? null,
    sede: raiz.sede,
    entrenador: raiz.entrenador,
    estado: vigente(raiz) ? "Vigente" : "Fuera de actividad",
    contactos: opciones.contactos,
    unidades: [],
    conservadas: [],
    sinGrupo: [],
    total: 0,
    pruebas: 0,
    sinHorario: 0,
    pico: 0,
    dias: [],
    tramos: [],
    avisos: [],
    cambios,
  };
  const personas = new Map<string, PersonaExpedienteGrupo>();
  const sesiones: {
    persona: string;
    grupo: string;
    prueba: boolean;
    dia: string;
    a: number;
    b: number;
  }[] = [];
  let ocultas = 0,
    sinFicha = 0;
  for (const grupo of grupos
    .filter((g) => ids.has(g.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))) {
    const esContenedor = contenedores.has(grupo.id);
    const esOperativo = !esContenedor && operativo(grupo);
    const miembros = new Map<string, PersonaExpedienteGrupo>();
    const conservadas = new Map<string, PersonaExpedienteGrupo>();
    for (const m of matriculas.filter((m) => m.grupo_id === grupo.id)) {
      const a = m.gimnasta;
      if (!a) {
        sinFicha++;
        continue;
      }
      const horarios = esContenedor
        ? []
        : horariosExpediente(
            Array.isArray(grupo.dias) && grupo.dias.length
              ? grupo.dias
              : undefined,
            grupo.horarios,
            m.horarios,
            m.hora_inicio,
            m.hora_fin,
          );
      const incompleto =
        !horarios.length ||
        horarios.some((h) => {
          const inicio = minuto(h.inicio),
            fin = minuto(h.fin);
          return (
            !DIAS_EXPEDIENTE.includes(h.dia) ||
            inicio === null ||
            fin === null ||
            fin <= inicio
          );
        });
      const edad = edadCronologica(a.fecha_nacimiento, fecha);
      const p: PersonaExpedienteGrupo = {
        id: a.id,
        nombre: `${a.apellidos}, ${a.nombre}`,
        edad: Number.isFinite(edad) && edad >= 0 ? edad : null,
        rol: a.rol_preferido,
        prueba: a.en_prueba,
        contactos: opciones.contactos
          ? [
              ...new Set(
                [a.telefono, a.telefono_secundario].filter(
                  (t): t is string => !!t?.trim(),
                ),
              ),
            ]
          : [],
        horarios,
        incompleto,
        minutos: 0,
        motivo: !a.activo
          ? "Inactivo"
          : !operativo(grupo)
            ? "Grupo fuera de actividad"
            : null,
      };
      const destino = !a.activo || !operativo(grupo) ? conservadas : miembros;
      const previa = destino.get(a.id);
      if (previa) {
        p.horarios = [...previa.horarios, ...p.horarios];
        p.incompleto ||= previa.incompleto;
      }
      p.horarios = DIAS_EXPEDIENTE.flatMap((dia) => {
        const validos = intervalos(p.horarios, dia).map(([a, b]) => ({
          dia,
          inicio: hora(a),
          fin: hora(b),
        }));
        const pendientes = p.horarios.filter(
          (h) =>
            h.dia === dia &&
            (minuto(h.inicio) === null ||
              minuto(h.fin) === null ||
              minuto(h.fin)! <= minuto(h.inicio)!),
        );
        return [...validos, ...pendientes.slice(0, 1)];
      });
      p.minutos = DIAS_EXPEDIENTE.reduce(
        (total, dia) =>
          total +
          intervalos(p.horarios, dia).reduce((s, [a, b]) => s + b - a, 0),
        0,
      );
      destino.set(a.id, p);
    }
    const lista = [...miembros.values()].sort(ordenar);
    if (esContenedor) resumen.sinGrupo.push(...lista);
    else if (esOperativo)
      resumen.unidades.push({
        nombre: grupo.nombre,
        sede: grupo.sede,
        entrenador: grupo.entrenador,
        personas: lista,
      });
    for (const p of lista) {
      personas.set(p.id, p);
      if (esOperativo)
        for (const dia of DIAS_EXPEDIENTE)
          for (const [a, b] of intervalos(p.horarios, dia))
            sesiones.push({
              persona: p.id,
              grupo: grupo.nombre,
              prueba: p.prueba,
              dia,
              a,
              b,
            });
    }
    if (conservadas.size) {
      // Una selección explícita de un grupo cerrado debe poder mostrar su matrícula conservada.
      if (opciones.conservadas || !vigente(raiz))
        resumen.conservadas.push({
          nombre: grupo.nombre,
          personas: [...conservadas.values()].sort(ordenar),
        });
      else ocultas += conservadas.size;
    }
  }
  resumen.sinGrupo = [
    ...new Map(resumen.sinGrupo.map((p) => [p.id, p])).values(),
  ].sort(ordenar);
  resumen.total = personas.size;
  resumen.pruebas = [...personas.values()].filter((p) => p.prueba).length;

  resumen.sinHorario = new Set(
    [...personas.keys()].filter(
      (id) =>
        !sesiones.some((s) => s.persona === id) ||
        resumen.unidades.some((u) =>
          u.personas.some((p) => p.id === id && p.incompleto),
        ),
    ),
  ).size;
  for (const dia of DIAS_EXPEDIENTE) {
    const lista = sesiones.filter((s) => s.dia === dia);
    const limites = [...new Set(lista.flatMap((s) => [s.a, s.b]))].sort(
      (a, b) => a - b,
    );
    let pico = 0;
    let anteriorFirma = "";
    for (let i = 1; i < limites.length; i++) {
      const a = limites[i - 1],
        b = limites[i];
      const presentes = lista.filter((s) => s.a < b && s.b > a);
      const idsPersonas = [...new Set(presentes.map((s) => s.persona))].sort();
      if (!idsPersonas.length) {
        anteriorFirma = "";
        continue;
      }
      const nombres = [...new Set(presentes.map((s) => s.grupo))].sort();
      const firma = JSON.stringify([idsPersonas, nombres]);
      const pruebas = new Set(
        presentes.filter((s) => s.prueba).map((s) => s.persona),
      ).size;
      const anterior = resumen.tramos.at(-1);
      if (
        firma === anteriorFirma &&
        anterior?.dia === dia &&
        anterior.fin === hora(a)
      )
        anterior.fin = hora(b);
      else
        resumen.tramos.push({
          dia,
          inicio: hora(a),
          fin: hora(b),
          personas: idsPersonas.length,
          pruebas,
          grupos: nombres,
        });
      anteriorFirma = firma;
      pico = Math.max(pico, idsPersonas.length);
    }
    if (lista.length)
      resumen.dias.push({
        dia,
        personas: new Set(lista.map((s) => s.persona)).size,
        pico,
      });
    resumen.pico = Math.max(resumen.pico, pico);
  }
  if (resumen.sinHorario)
    resumen.avisos.push(
      `${resumen.sinHorario} persona(s) con horario incompleto o sin asignación operativa. Los tramos sin definir no se cuentan.`,
    );
  if (resumen.sinGrupo.length)
    resumen.avisos.push(
      `${resumen.sinGrupo.length} asignación(es) en un contenedor: figuran en Pendientes de asignación, no en los recuentos por tramo.`,
    );
  if (ocultas)
    resumen.avisos.push(
      `${ocultas} asignación(es) fuera de actividad. Puedes incluirlas en un anexo al descargar.`,
    );
  if (sinFicha)
    resumen.avisos.push(
      `${sinFicha} asignación(es) sin ficha disponible; requieren revisión.`,
    );
  if (cambios.some((c) => c.fecha <= fecha))
    resumen.avisos.push(
      "Hay cambios vencidos pendientes de aplicación. Este documento refleja las matrículas guardadas, sin aplicarlos automáticamente.",
    );
  return resumen;
}

export function nombreArchivoGrupoPdf(nombre: string): string {
  const slug =
    nombre
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "grupo";
  return `Expediente-grupo-${slug}.pdf`;
}
