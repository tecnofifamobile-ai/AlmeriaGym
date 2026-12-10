import type { DesgloseItem } from "@/lib/dashboard/resumenDashboard";

const PALETA = [
  "#0ea5e9",
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#f43f5e",
  "#8b5cf6",
];

interface Props {
  titulo: string;
  items: DesgloseItem[];
  vacio: string;
  tonoBarra?: string;
  multicolor?: boolean;
  grosor?: "fino" | "grueso";
}

export function DesgloseBarras({
  titulo,
  items,
  vacio,
  tonoBarra = "bg-slate-800",
  multicolor = false,
  grosor = "fino",
}: Props) {
  const max = Math.max(...items.map((i) => i.valor), 1);
  const altura = grosor === "grueso" ? "h-3.5" : "h-2";

  return (
    <div className="min-w-0 overflow-hidden surface-card p-5 sm:p-6">
      <h3 className="card-title">{titulo}</h3>
      {items.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">{vacio}</p>
      ) : (
        <ul className="mt-6 space-y-5">
          {items.map((item, i) => (
            <li key={item.id}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0 break-words font-normal text-slate-700">{item.etiqueta}</span>
                <span className="shrink-0 tabular-nums font-semibold text-slate-600">
                  {item.valor}
                </span>
              </div>
              <div className={`${altura} overflow-hidden rounded-full bg-slate-100`}>
                <div
                  className={`h-full rounded-full transition-all ${multicolor ? "" : tonoBarra}`}
                  style={{
                    width: `${(item.valor / max) * 100}%`,
                    ...(multicolor
                      ? { backgroundColor: PALETA[i % PALETA.length] }
                      : undefined),
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
