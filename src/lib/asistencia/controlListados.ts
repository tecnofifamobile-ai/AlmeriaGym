type GimnastaNombre = {
  nombre?: string | null;
  apellidos?: string | null;
  en_prueba?: boolean | null;
};

function nombreBase(gimnasta: GimnastaNombre) {
  return `${gimnasta.apellidos || ""}, ${gimnasta.nombre || ""}`
    .replace(/^,\s*/, "")
    .trim();
}

export function nombreControlAsistencia(gimnasta: GimnastaNombre) {
  const nombre = nombreBase(gimnasta);
  return gimnasta.en_prueba ? `[PRUEBA] | ${nombre}` : nombre;
}

export function nombrePaseLista(gimnasta: GimnastaNombre) {
  const nombre = [gimnasta.nombre?.trim(), gimnasta.apellidos?.trim()].filter(Boolean).join(" ");
  return gimnasta.en_prueba ? `[PRUEBA] | ${nombre}` : nombre;
}

export function compararGimnastasPorNombre(a: GimnastaNombre, b: GimnastaNombre) {
  const nombre = (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" });
  if (nombre !== 0) return nombre;
  return (a.apellidos || "").localeCompare(b.apellidos || "", "es", { sensitivity: "base" });
}

export function compararGimnastasPorApellido(a: GimnastaNombre, b: GimnastaNombre) {
  const apellidos = (a.apellidos || "").localeCompare(b.apellidos || "", "es", { sensitivity: "base" });
  if (apellidos !== 0) return apellidos;
  return (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" });
}
