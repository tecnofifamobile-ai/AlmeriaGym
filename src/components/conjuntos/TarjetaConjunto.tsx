
import {Puede} from '@/components/auth/PermisosProvider';
import Link from "next/link";
import type { ConjuntoDetallado } from "@/lib/dominio";
import { ETIQUETAS_ROL } from "@/lib/dominio";
import { tituloIntegrantes } from "@/lib/conjuntos/referenciaConjunto";
import { GimnastaNombre } from "@/components/gimnastas/GimnastaNombre";
import { AppIcon } from "@/components/ui/AppIcon";
import { BotonEliminarConjunto } from "./BotonEliminarConjunto";

export function TarjetaConjunto({
  conjunto: c,
}: {
  conjunto: ConjuntoDetallado;
}) {
  const categoria =
    c.categoria?.nombre.replace(/^Base\s+/i, "") || "Sin categoría";
  const modalidad = c.modalidad?.nombre || "Conjunto";
  const absoluto = c.via === "absoluto";

  return (
    <article
      aria-label={`${c.nombre}, ${modalidad}, ${categoria}`}
      className="surface-card flex h-full min-w-0 flex-col overflow-hidden p-4 transition-colors hover:border-slate-300 sm:p-5"
      style={{
        backgroundImage: `radial-gradient(ellipse at 0% 0%, ${absoluto ? "rgba(56, 139, 209, 0.09)" : "rgba(16, 153, 112, 0.08)"}, transparent 65%)`,
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex min-h-8 items-center gap-2 text-sm font-semibold tracking-wide text-slate-700">
          <AppIcon
            name="layers"
            className="h-4 w-4 text-slate-400"
            strokeWidth={1.6}
          />
          {c.nombre}
        </p>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${c.valido ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}
        >
          <AppIcon
            name={c.valido ? "check" : "alert"}
            className="h-3.5 w-3.5"
            strokeWidth={1.7}
          />
          {c.valido ? "Válido" : "Con avisos"}
        </span>
      </div>

      <Link
        href={`/conjuntos/${c.id}`}
        className="mt-2 block w-fit rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-600"
      >
        <h2 className="min-h-11 text-lg font-bold leading-snug tracking-tight text-slate-900">
          {tituloIntegrantes(c.miembros)}
        </h2>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
          <span>{modalidad} · {categoria}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className={absoluto ? "text-sky-700" : "text-emerald-700"}>
            {absoluto ? "Absoluto" : "Base"}
          </span>
        </p>
      </Link>

      <ul className="mb-2 mt-3 space-y-1" aria-label={`Gimnastas de ${c.nombre}`}>
        {c.miembros.map((m) => (
          <li
            key={m.gimnasta_id}
            className="flex min-h-9 min-w-0 items-center justify-between gap-2"
          >
            <GimnastaNombre
              gimnastaId={m.gimnasta_id}
              nombre={m.nombre}
              apellidos={m.apellidos}
              urlFoto={m.urlFoto}
              urlFotoFull={m.urlFotoFull}
              size="sm"
              className="min-w-0"
              textoClassName="min-w-0 break-words text-sm font-medium leading-snug text-slate-700"
            />
            {m.rol ? (
              <span className="shrink-0 text-xs font-medium text-slate-500">
                {ETIQUETAS_ROL[m.rol]}
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="mt-auto flex items-center justify-between gap-3 pt-2">
        <Link
          href={`/conjuntos/${c.id}`}
          aria-label={`Ver requisitos de ${c.nombre}`}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-emerald-700 outline-offset-4 transition-colors hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-emerald-600"
        >
          Ver requisitos{" "}
          <AppIcon name="chevron-right" className="h-4 w-4" strokeWidth={1.7} />
        </Link>
        <Puede permiso="conjuntos.eliminar"><BotonEliminarConjunto id={c.id} nombre={c.nombre} /></Puede>
      </div>
    </article>
  );
}
