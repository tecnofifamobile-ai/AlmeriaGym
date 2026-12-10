/** Solo una matrícula vigente acreditada en otra categoría permite revisar un traslado. */
export function contactScope(roster, category, phone) {
  const registered = (roster.perfiles || []).filter(p => p.telefono === phone || p.telefonoSecundario === phone);
  const memberships = Array.isArray(roster.conservados) ? roster.conservados : roster.grupos;
  // Conservados incluye también matrículas de fichas inactivas y teléfonos compartidos.
  const current = [...memberships, ...roster.grupos].some(g => g.id === category && g.contactos.some(c => c.telefono === phone));
  const elsewhere = memberships.some(g => g.id !== category && g.contactos.some(c => c.telefono === phone));
  const otherGroup = !current && elsewhere && registered.length > 0 && Array.isArray(roster.conservados) &&
    Array.isArray(roster.matriculas) && registered.every(p => p.activo === true && p.id &&
      roster.matriculas.some(m => m.gimnastaId === p.id));
  return { registered: registered.length > 0, current, otherGroup };
}
