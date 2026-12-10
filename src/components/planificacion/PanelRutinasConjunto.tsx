import type { ConjuntoDetallado } from "@/lib/dominio";

interface Props {
  conjunto: ConjuntoDetallado;
}

export function PanelRutinasConjunto({ conjunto }: Props) {
  return (
    <div className="surface-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="card-title">Rutinas de {conjunto.nombre}</h3>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">Próximamente</span>
      </div>
      <p className="card-description">
        El calendario y los macrociclos ya están filtrados para este conjunto.
      </p>
    </div>
  );
}
