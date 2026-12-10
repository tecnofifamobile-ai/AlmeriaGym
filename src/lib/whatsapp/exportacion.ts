export type HorarioWhatsApp = { dia: string; inicio: string; fin: string };
type Horario = { hora_inicio?: string | null; hora_fin?: string | null };
export type GrupoOrigenWhatsApp = {
  id: string; nombre: string; padre_id?: string | null; estado?: string | null;
  fecha_inicio?: string | null; fecha_fin?: string | null;
  dias?: string[] | null; horarios?: Record<string, Horario> | null;
  gimnastas?: Array<{
    hora_inicio?: string | null; hora_fin?: string | null;
    horarios?: Record<string, Horario> | null;
    gimnasta?: { id: string; nombre?: string | null; apellidos?: string | null; telefono?: string | null; telefono_secundario?: string | null; activo?: boolean } | null;
  }>;
};
export const GRUPOS_WHATSAPP = [
  { id: "escuela-mj", nombre: "Escuela martes y jueves" },
  { id: "escuela-lx", nombre: "Escuela lunes y miércoles" },
  { id: "escuela-v", nombre: "Escuela viernes" },
  { id: "temporada", nombre: "Temporada (Club)" },
] as const;
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
export const CONTACTOS_PROTEGIDOS = [
  { telefono: "34000000001", nombre: "Responsable de ejemplo", cargo: "Directora deportiva de la sección de Acrobática" },
  { telefono: "34000000002", nombre: "Entrenador de ejemplo", cargo: "Entrenador deportivo" },
  { telefono: "34000000003", nombre: "Ayudante de ejemplo", cargo: "Ayudante" },
  { telefono: "34000000004", nombre: "Entrenador de ejemplo", cargo: "Entrenador deportivo" },
  { telefono: "34000000005", nombre: "Entrenadora de ejemplo", cargo: "Entrenadora principal" },
] as const;
const COMUNES: string[] = CONTACTOS_PROTEGIDOS.map(c => c.telefono);
const texto = (valor: string) => valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function normalizarTelefono(valor: string | null | undefined) {
  const original = (valor || "").trim();
  if (!original || !/^[+\d\s().-]+$/.test(original)) return null;
  let numero = original.replace(/\D/g, "");
  const internacional = original.startsWith("+") || original.startsWith("00");
  if (original.startsWith("00")) numero = numero.slice(2);
  if (!internacional && /^[6789]\d{8}$/.test(numero)) numero = `34${numero}`;
  return /^\d{8,15}$/.test(numero) ? numero : null;
}

function categoria(grupo: GrupoOrigenWhatsApp, ancestros: GrupoOrigenWhatsApp[]) {
  const nombres = texto([grupo.nombre, ...ancestros.map(g => g.nombre)].join(" "));
  if (nombres.includes("pretemporada") || nombres.includes("pre-temporada")) return null;
  // La categoría prevalece sobre los días: Club nunca se convierte en Escuela.
  if (/club|tecnificacion/.test(nombres)) return "temporada";
  if (!nombres.includes("escuela")) return null;
  if (/l\s*&\s*x|lunes.*miercoles/.test(texto(grupo.nombre))) return "escuela-lx";
  if (/m\s*&\s*j|martes.*jueves/.test(texto(grupo.nombre))) return "escuela-mj";
  if (/viernes|escuela\s+v$/.test(texto(grupo.nombre))) return "escuela-v";
  const dias = [...new Set([...(grupo.dias || []), ...Object.keys(grupo.horarios || {})])];
  if (dias.length && dias.every(d => ["Lunes", "Miércoles"].includes(d))) return "escuela-lx";
  if (dias.length && dias.every(d => ["Martes", "Jueves"].includes(d))) return "escuela-mj";
  if (dias.length && dias.every(d => d === "Viernes")) return "escuela-v";
  return null;
}

export function prepararExportacionWhatsApp(grupos: GrupoOrigenWhatsApp[], fecha: string, nombres = false) {
  type Asignacion = { grupo: string; horario: HorarioWhatsApp[]; alumno?: string };
  type Contacto = { telefono: string; comun: boolean; referencia?: string; altaAutomatica?: boolean; asignaciones: Asignacion[] };
  const resultado = GRUPOS_WHATSAPP.map(g => ({ ...g, contactos: new Map<string, Contacto>() }));
  const sinTelefono: Array<{ grupo: string; alumno?: string }> = [];
  const sinClasificar: Array<{ telefono: string | null; grupo: string; alumno?: string }> = [];
  const avisos: string[] = [];
  const indice = new Map(grupos.map(g => [g.id, g]));
  const padres = new Set(grupos.filter(g => g.estado !== "archivado" && g.padre_id).map(g => g.padre_id));
  for (const grupo of grupos) {
    if (grupo.estado === "archivado" || padres.has(grupo.id)) continue;
    const ancestros: GrupoOrigenWhatsApp[] = [];
    const visitados = new Set([grupo.id]);
    let padre = grupo.padre_id ? indice.get(grupo.padre_id) : undefined;
    while (padre && !visitados.has(padre.id)) {
      ancestros.push(padre); visitados.add(padre.id);
      padre = padre.padre_id ? indice.get(padre.padre_id) : undefined;
    }
    if ([grupo, ...ancestros].some(g => g.estado === "archivado" || (g.fecha_inicio && g.fecha_inicio > fecha) || (g.fecha_fin && g.fecha_fin < fecha))) continue;
    if (texto([grupo.nombre, ...ancestros.map(g => g.nombre)].join(" ")).includes("pretemporada")) continue;
    const destino = resultado.find(g => g.id === categoria(grupo, ancestros));
    for (const matricula of grupo.gimnastas || []) {
      const ficha = matricula.gimnasta;
      if (!ficha || ficha.activo === false) continue;
      const alumno = nombres ? [ficha.nombre, ficha.apellidos].filter(Boolean).join(" ") : undefined;
      const telefono = normalizarTelefono(ficha.telefono);
      const secundario = normalizarTelefono(ficha.telefono_secundario);
      if (!telefono && !secundario) { sinTelefono.push({ grupo: grupo.nombre, alumno }); continue; }
      if (!destino) { sinClasificar.push({ telefono, grupo: grupo.nombre, alumno }); continue; }
      const propios = matricula.horarios && Object.keys(matricula.horarios).length ? matricula.horarios : null;
      const dias = propios ? Object.keys(propios) : [...new Set([...(grupo.dias || []), ...Object.keys(grupo.horarios || {})])];
      const horario = dias.sort((a, b) => DIAS.indexOf(a) - DIAS.indexOf(b)).map(dia => {
        const tramo = propios?.[dia] || (matricula.hora_inicio && matricula.hora_fin ? matricula : grupo.horarios?.[dia]);
        return { dia, inicio: tramo?.hora_inicio?.slice(0, 5) || "", fin: tramo?.hora_fin?.slice(0, 5) || "" };
      });
      for (const numero of new Set([telefono, secundario].filter((p): p is string => Boolean(p)))) {
        const original = (numero === telefono ? ficha.telefono : ficha.telefono_secundario)?.trim() || "";
        if (!original.startsWith("+") && !original.startsWith("00") && !/^[6789]\d{8}$/.test(original.replace(/\D/g, "")) && !/^34[6789]\d{8}$/.test(numero)) {
          avisos.push(`Confirmar el prefijo de ${numero}; no se ha inventado un país.`);
        }
        const contacto = destino.contactos.get(numero) || { telefono: numero, comun: COMUNES.includes(numero), altaAutomatica: false, asignaciones: [] };
        contacto.altaAutomatica = true;
        contacto.asignaciones.push({ grupo: grupo.nombre, horario, alumno });
        destino.contactos.set(numero, contacto);
      }
    }
  }
  for (const grupo of resultado) {
    for (const telefono of COMUNES) {
      const contacto = grupo.contactos.get(telefono) || { telefono, comun: true, asignaciones: [] };
      const protegido = CONTACTOS_PROTEGIDOS.find(c => c.telefono === telefono)!;
      contacto.referencia = `${protegido.nombre} — ${protegido.cargo}`;
      grupo.contactos.set(telefono, contacto);
    }
  }
  return {
    version: 1, fecha, generadoEn: new Date().toISOString(), incluyeNombres: nombres,
    grupos: resultado.map(g => ({ id: g.id, nombre: g.nombre, contactos: [...g.contactos.values()].sort((a, b) => a.telefono.localeCompare(b.telefono)) })),
    sinTelefono, sinClasificar, avisos: [...new Set(avisos)],
  };
}
