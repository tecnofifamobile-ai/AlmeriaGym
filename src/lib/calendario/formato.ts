const formatterCorto = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const formatterDia = new Intl.DateTimeFormat("es-ES", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const formatterLargo = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatearFechaCorta(iso: string): string {
  return formatterCorto.format(new Date(`${iso}T12:00:00Z`));
}

export function formatearDiaSemana(iso: string): string {
  return formatterDia.format(new Date(`${iso}T12:00:00Z`));
}

export function formatearFechaLarga(iso: string): string {
  return formatterLargo.format(new Date(`${iso}T12:00:00Z`));
}

export function formatearRango(inicio: string, fin: string | null): string {
  if (!fin || fin === inicio) return formatearFechaCorta(inicio);
  return `${formatearFechaCorta(inicio)} – ${formatearFechaCorta(fin)}`;
}
