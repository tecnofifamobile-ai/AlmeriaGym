import { notFound } from "next/navigation";
import { z } from "zod";
import { FichaAlumno } from "@/components/gimnastas/FichaAlumno";
import { ExpedienteGimnastaRepository } from "@/repositories/ExpedienteGimnastaRepository";
import { limitesMes, origenExpediente } from "@/lib/expediente";
import { fechaLocalClub } from "@/lib/grupos/cambiosHorario";

export const dynamic = "force-dynamic";
export default async function FichaAlumnoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const origen = origenExpediente(query.origen);
  const hoy = fechaLocalClub();
  const periodo = limitesMes(
    typeof query.mes === "string" ? query.mes : "",
    hoy,
  );
  const pagina =
    typeof query.pagina === "string" && /^\d{1,5}$/.test(query.pagina)
      ? Math.max(1, Number(query.pagina))
      : 1;
  const dto = await ExpedienteGimnastaRepository.obtener(id, {
    seccion: "completo",
    ...periodo,
    pagina,
    hoy,
  });
  if (!dto) notFound();
  return (
    <FichaAlumno
      dto={dto}
      key={`${id}:${periodo.mes}:${pagina}`}
      origen={origen}
      hoy={hoy}
      mes={periodo.mes}
      pagina={pagina}
    />
  );
}
