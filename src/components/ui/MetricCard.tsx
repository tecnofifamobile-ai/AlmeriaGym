interface Props {
  label: string;
  value: number | string;
  detail?: string;
  tone?: string;
  icon?: React.ReactNode;
}

export function MetricCard({ label, value, detail, tone = "text-slate-950", icon }: Props) {
  return (
    <article className="surface-card min-w-0 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium leading-relaxed text-slate-500 sm:text-sm">{label}</p>
        {icon ? <span className={`shrink-0 ${tone}`}>{icon}</span> : null}
      </div>
      <p className={`mt-2 text-3xl font-bold tracking-tight tabular-nums ${tone}`}>{value}</p>
      {detail ? <p className="card-description">{detail}</p> : null}
    </article>
  );
}
