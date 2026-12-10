export interface SegmentoApilado {
  etiqueta: string;
  valor: number;
  color: string;
}

interface Props {
  titulo: string;
  segmentos: SegmentoApilado[];
  vacio?: string;
}

export function GraficoApilado({ titulo, segmentos, vacio = "Sin datos" }: Props) {
  const total = segmentos.reduce((n, s) => n + s.valor, 0);

  return (
    <div className="min-w-0">
      <p className="text-xs font-medium tracking-[0.03em] text-slate-500">{titulo}</p>
      {total === 0 ? (
        <p className="mt-2 text-sm text-slate-400">{vacio}</p>
      ) : (
        <>
          <div className="mt-2.5 flex h-4 w-full gap-1">
            {segmentos.map((seg) =>
              seg.valor > 0 ? (
                <div
                  key={seg.etiqueta}
                  className="h-full rounded-full shadow-sm transition-all duration-700 ease-out"
                  style={{
                    width: `${(seg.valor / total) * 100}%`,
                    backgroundColor: seg.color,
                  }}
                  title={`${seg.etiqueta}: ${seg.valor}`}
                />
              ) : null,
            )}
          </div>
          <ul className="mt-3 space-y-1.5">
            {segmentos.map((seg) => {
              const pct = total > 0 ? Math.round((seg.valor / total) * 100) : 0;
              return (
                <li key={seg.etiqueta} className="flex min-w-0 items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="min-w-0 break-words font-normal text-slate-700">{seg.etiqueta}</span>
                  </span>
                  <span className="tabular-nums text-slate-500">
                    {seg.valor}
                    <span className="ml-1 text-xs text-slate-400">({pct}%)</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
