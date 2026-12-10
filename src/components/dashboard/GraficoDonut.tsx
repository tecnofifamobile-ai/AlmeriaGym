export interface SegmentoDonut {
  etiqueta: string;
  valor: number;
  color: string;
}

interface Props {
  segmentos: SegmentoDonut[];
  tamano?: number;
  etiquetaCentro?: string;
  subetiquetaCentro?: string;
}

const TAMANO_REF = 132;

export function GraficoDonut({
  segmentos,
  tamano = 132,
  etiquetaCentro,
  subetiquetaCentro,
}: Props) {
  const total = segmentos.reduce((n, s) => n + s.valor, 0);
  const escala = tamano / TAMANO_REF;
  const radio = 46 * escala;
  const grosor = 18 * escala;
  const centro = tamano / 2;
  const circunferencia = 2 * Math.PI * radio;

  if (total === 0) {
    return (
      <div
        className="relative flex items-center justify-center rounded-full bg-slate-100"
        style={{ width: tamano, height: tamano, maxWidth: "100%", aspectRatio: "1 / 1" }}
      >
        <span className="text-sm font-medium text-slate-400">Sin datos</span>
      </div>
    );
  }

  const textoCentro = tamano >= 200 ? "text-4xl" : tamano >= 160 ? "text-3xl" : "text-2xl";
  const textoSub = tamano >= 200 ? "text-sm max-w-[6rem]" : "text-xs max-w-[5.5rem]";
  const arcos = segmentos.reduce<Array<{
    segmento: SegmentoDonut;
    longitud: number;
    hueco: number;
    offset: number;
    siguienteOffset: number;
  }>>((resultado, segmento) => {
    if (segmento.valor <= 0) return resultado;
    const offset = resultado.at(-1)?.siguienteOffset ?? 0;
    const gap = 1.5;
    const proporcion = segmento.valor / total;
    const longitud = Math.max(0.1, (proporcion * circunferencia) - gap);
    return [...resultado, {
      segmento,
      longitud,
      hueco: circunferencia - longitud,
      offset,
      siguienteOffset: offset + proporcion * circunferencia,
    }];
  }, []);

  return (
    <div
      className="relative shrink-0"
      style={{ width: tamano, height: tamano, maxWidth: "100%", aspectRatio: "1 / 1" }}
    >
      <svg viewBox={`0 0 ${tamano} ${tamano}`} className="h-full w-full -rotate-90 drop-shadow-md">
        <circle
          cx={centro}
          cy={centro}
          r={radio}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth={grosor}
        />
        {arcos.map(({ segmento: seg, longitud, hueco, offset }) => (
            <circle
              key={seg.etiqueta}
              cx={centro}
              cy={centro}
              r={radio}
              fill="none"
              stroke={seg.color}
              strokeWidth={grosor}
              strokeDasharray={`${longitud} ${hueco}`}
              strokeDashoffset={-offset}
              strokeLinecap="round"
              className="transition-all duration-700 ease-out"
            />
        ))}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`font-semibold tabular-nums tracking-[-0.04em] text-slate-950 ${textoCentro}`}>
          {etiquetaCentro ?? total}
        </span>
        {subetiquetaCentro && (
          <span className={`mt-1 font-normal leading-tight text-slate-500 ${textoSub}`}>
            {subetiquetaCentro}
          </span>
        )}
      </div>
    </div>
  );
}

interface LeyendaProps {
  segmentos: SegmentoDonut[];
  horizontal?: boolean;
}

export function LeyendaDonut({ segmentos, horizontal = false }: LeyendaProps) {
  const total = segmentos.reduce((n, s) => n + s.valor, 0);

  return (
    <ul
      className={
        horizontal
          ? "flex w-full min-w-0 flex-wrap justify-center gap-x-4 gap-y-3 sm:gap-x-10"
          : "w-full max-w-xs space-y-2.5"
      }
    >
      {segmentos.map((seg) => {
        const pct = total > 0 ? Math.round((seg.valor / total) * 100) : 0;
        return (
          <li
            key={seg.etiqueta}
            className={`min-w-0 items-center gap-3 text-sm ${horizontal ? "flex" : "flex justify-between"}`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              <span className="min-w-0 break-words font-normal text-slate-700">{seg.etiqueta}</span>
            </span>
            <span className="shrink-0 tabular-nums font-semibold text-slate-600">
              {seg.valor}
              <span className="ml-1.5 text-xs font-normal text-slate-400">({pct}%)</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
