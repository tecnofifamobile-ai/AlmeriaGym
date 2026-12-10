import type { ResumenConjuntos } from "@/lib/conjuntos/filtrarConjuntos";

interface Props {
  resumen: ResumenConjuntos;
}

export function PanelResumenConjuntos({ resumen }: Props) {
  const tarjetas = [
    { etiqueta: "Conjuntos", valor: resumen.total, tono: "text-slate-950" },
    { etiqueta: "Válidos", valor: resumen.validos, tono: "text-green-700" },
    {
      etiqueta: "Con avisos",
      valor: resumen.conAvisos,
      tono: "text-amber-700",
    },
    { etiqueta: "Vía Base", valor: resumen.viaBase, tono: "text-sky-700" },
    {
      etiqueta: "Vía Absoluto",
      valor: resumen.viaAbsoluto,
      tono: "text-indigo-700",
    },
    {
      etiqueta: "Plazas ocupadas",
      valor: resumen.gimnastasAsignados,
      tono: "text-slate-700",
    },
  ];
  return (
    <dl
      aria-label="Resumen de conjuntos"
      className="surface-card grid grid-cols-2 overflow-hidden sm:grid-cols-3 xl:grid-cols-6"
    >
      {tarjetas.map((t) => (
        <div
          key={t.etiqueta}
          className="min-w-0 border-b border-slate-100 px-5 py-4 last:border-b-0 xl:border-b-0 xl:border-r xl:last:border-r-0"
        >
          <dt className="text-xs font-medium text-slate-500">{t.etiqueta}</dt>
          <dd
            className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${t.tono}`}
          >
            {t.valor}
          </dd>
        </div>
      ))}
    </dl>
  );
}
