import { redirect } from "next/navigation";
import { z } from "zod";

/** Compatibilidad con enlaces guardados; el control pertenece a cada categoría de Grupos. */
export default async function EnlaceAnteriorModificaciones({
  searchParams,
}: {
  searchParams: Promise<{ grupo?: string; mes?: string; fecha?: string }>;
}) {
  const parametros = await searchParams;
  const grupo = z.uuid().safeParse(parametros.grupo);
  if (!grupo.success) redirect("/grupos");
  const filtros = new URLSearchParams();
  if (parametros.mes) filtros.set("mes", parametros.mes);
  if (parametros.fecha) filtros.set("fecha", parametros.fecha);
  if (filtros.size)
    redirect(`/grupos/${grupo.data}/modificaciones?${filtros.toString()}`);
  redirect(`/grupos/${grupo.data}/modificaciones`);
}
