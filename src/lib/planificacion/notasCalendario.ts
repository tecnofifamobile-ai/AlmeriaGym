export interface NotaDia {
  titulo: string;
  contenido: string;
}

const STORAGE_KEY = "acro-notas-calendario";

function leerTodas(): Record<string, NotaDia> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, NotaDia>;
  } catch {
    return {};
  }
}

function escribirTodas(notas: Record<string, NotaDia>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notas));
}

export function obtenerNotaDia(fecha: string): NotaDia | null {
  const nota = leerTodas()[fecha];
  if (!nota || (!nota.contenido.trim() && !nota.titulo.trim())) return null;
  return nota;
}

export function listarFechasConNota(): string[] {
  return Object.entries(leerTodas())
    .filter(([, n]) => n.contenido.trim() || n.titulo.trim())
    .map(([fecha]) => fecha)
    .sort();
}

export function guardarNotaDia(fecha: string, nota: NotaDia) {
  const todas = leerTodas();
  if (!nota.contenido.trim() && !nota.titulo.trim()) {
    delete todas[fecha];
  } else {
    todas[fecha] = nota;
  }
  escribirTodas(todas);
}

export function eliminarNotaDia(fecha: string) {
  const todas = leerTodas();
  delete todas[fecha];
  escribirTodas(todas);
}
