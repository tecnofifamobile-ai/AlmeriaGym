import type { DesgloseItem } from "@/lib/dashboard/resumenDashboard";

const PALETA = [
  "#0ea5e9",
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#f43f5e",
  "#8b5cf6",
];

const ALTURA_MAX_PX = 168;

interface Props {
  titulo: string;
  items: DesgloseItem[];
  vacio: string;
}

export function GraficoBarrasVerticales({ titulo, items, vacio }: Props) {
  const max = Math.max(...items.map((i) => i.valor), 1);

  return (
    <div className="min-w-0 overflow-hidden surface-card p-5 sm:p-6">
      <h3 className="card-title">{titulo}</h3>
      {items.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">{vacio}</p>
      ) : (
        <div className="-mx-1 mt-6 overflow-x-auto px-1 pb-2 overscroll-x-contain">
          <div
            className="flex min-w-max items-end justify-center gap-2 sm:gap-3"
            style={{ minHeight: ALTURA_MAX_PX + 48 }}
          >
            {items.map((item, i) => {
            const alturaPx = Math.round((item.valor / max) * ALTURA_MAX_PX);
            const color = PALETA[i % PALETA.length];
            return (
              <div
                key={item.id}
                className="flex w-10 shrink-0 flex-col items-center gap-2 sm:w-12"
              >
                <span className="text-sm font-medium tabular-nums text-slate-700">{item.valor}</span>
                <div
                  className="w-full rounded-t-md shadow-sm transition-all duration-500"
                  style={{
                    height: `${Math.max(alturaPx, item.valor > 0 ? 12 : 0)}px`,
                    backgroundColor: color,
                  }}
                  title={`${item.etiqueta}: ${item.valor}`}
                />
                <span className="w-full text-center text-xs font-normal leading-tight text-slate-600">
                  {item.etiqueta.replace(" años", "")}
                </span>
              </div>
            );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
