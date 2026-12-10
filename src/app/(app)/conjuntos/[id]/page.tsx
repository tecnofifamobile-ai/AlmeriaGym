import Link from "next/link";
import { notFound } from "next/navigation";

import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";
import { TarifaRepository } from "@/repositories/TarifaRepository";
import { RequisitosCompeticion } from "@/components/conjuntos/RequisitosCompeticion";
import { ListaTarifasConjunto } from "@/components/conjuntos/ListaTarifasConjunto";
import { GimnastaNombre } from "@/components/gimnastas/GimnastaNombre";
import { ETIQUETAS_ROL, ETIQUETAS_VIA } from "@/lib/dominio";
import { anioEdadCompeticion } from "@/lib/temporada";
import { calcularEdad } from "@/lib/validacion";
import { AppIcon } from "@/components/ui/AppIcon";
import { PageHeader } from "@/components/ui/PageHeader";
import { tituloIntegrantes } from "@/lib/conjuntos/referenciaConjunto";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function DetalleConjuntoPage({ params }: Props) {
  const { id } = await params;

  const [conjunto, temporada, tarifas] = await Promise.all([
    ConjuntoRepository.buscarPorId(id),
    ReferenciaRepository.temporadaActiva(),
    TarifaRepository.listarPorConjunto(id),
  ]);

  if (!conjunto) notFound();

  const anioCompeticion = anioEdadCompeticion(temporada);
  const esGrupo = (conjunto.modalidad?.num_gimnastas ?? 0) >= 3;

  const miembrosConEdad = conjunto.miembros.map((m) => ({
    nombre: m.nombre,
    apellidos: m.apellidos,
    edad: m.fecha_nacimiento
      ? calcularEdad(m.fecha_nacimiento, anioCompeticion)
      : 0,
  }));

  const rangoCategoria = conjunto.categoria
    ? conjunto.categoria.edad_max == null
      ? `${conjunto.categoria.edad_min}+`
      : `${conjunto.categoria.edad_min}-${conjunto.categoria.edad_max}`
    : "";

  return (
    <div className="space-y-6">
      <PageHeader backHref="/conjuntos" eyebrow={`Conjunto ${conjunto.nombre}`} title={tituloIntegrantes(conjunto.miembros)} description={(
        <span>{ETIQUETAS_VIA[conjunto.via]} · {conjunto.modalidad?.nombre ?? "—"} · {conjunto.categoria?.nombre ?? "—"}{rangoCategoria ? ` (${rangoCategoria})` : ""}</span>
      )} icon="layers" actions={(
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              conjunto.valido
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-amber-200 bg-amber-50 text-amber-700"
            }`}
          >
            {conjunto.valido ? "Válido" : "Con avisos"}
          </span>
        </div>
      )} />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        {/* Columna izquierda: Gimnastas + Tarifas */}
        <div className="space-y-4">
          {/* Gimnastas — compacto */}
          <div className="surface-card p-4 sm:p-5">
            <h2 className="card-title">
              Gimnastas ({conjunto.miembros.length})
            </h2>
            <ul className="mt-3 space-y-1.5">
              {conjunto.miembros.map((m) => (
                <li
                  key={m.gimnasta_id}
                  className="flex min-h-11 items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <GimnastaNombre
                      gimnastaId={m.gimnasta_id}
                      nombre={m.nombre}
                      apellidos={m.apellidos}
                      urlFoto={m.urlFoto}
                      urlFotoFull={m.urlFotoFull}
                      size="sm"
                      textoClassName="text-sm font-medium text-slate-900"
                    />
                    {m.fecha_nacimiento && (
                      <span className="shrink-0 text-xs font-normal text-slate-400">
                        {calcularEdad(m.fecha_nacimiento, anioCompeticion)} años
                      </span>
                    )}
                  </div>
                  {m.rol && (
                    <span className="rounded-md bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-500">
                      {ETIQUETAS_ROL[m.rol]}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Tarifas */}
          <div className="surface-card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="card-title">
                Tarifas ({tarifas.length})
              </h2>
              <Link
                href={`/conjuntos/${conjunto.id}/tarifa`}
                className="secondary-action !px-3 text-sm"
              >
                Subir archivos
                <AppIcon name="chevron-right" className="h-3.5 w-3.5" />
              </Link>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Sube el Excel y el PDF con su correspondiente competición.
            </p>

            <ListaTarifasConjunto
              conjuntoId={conjunto.id}
              via={conjunto.via}
              categoriaId={conjunto.categoria?.id ?? ""}
              tarifas={tarifas}
            />
          </div>
        </div>

        {/* Requisitos de competición */}
        <div>
          {conjunto.categoria ? (
            <RequisitosCompeticion
              categoriaId={conjunto.categoria.id}
              esGrupo={esGrupo}
              miembros={miembrosConEdad}
            />
          ) : (
            <div className="surface-card p-6 text-sm text-slate-500">
              No se ha podido determinar la categoría del conjunto.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
