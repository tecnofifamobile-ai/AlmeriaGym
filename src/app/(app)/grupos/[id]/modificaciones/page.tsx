import { z } from "zod";
import { notFound, redirect } from "next/navigation";

/** Compatibilidad con enlaces guardados: la exportación vive en el diálogo del grupo. */
export default async function ModificacionesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mes?: string; fecha?: string }>;
}) {
  const [{ id }, filtros] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const consulta = new URLSearchParams({ exportar: "modificaciones" });
  if (filtros.mes) consulta.set("mes", filtros.mes);
  if (filtros.fecha) consulta.set("fecha", filtros.fecha);
  redirect(`/grupos/${id}?${consulta.toString()}`);
}
