export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-label="Cargando contenido" role="status">
      <span className="sr-only">Cargando…</span>
      <div className="space-y-3">
        <div className="h-3 w-28 rounded-full bg-emerald-100" />
        <div className="h-9 w-56 rounded-xl bg-slate-200" />
        <div className="h-4 w-full max-w-md rounded-lg bg-slate-100" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="surface-card min-h-40 space-y-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-11 w-11 rounded-2xl bg-slate-100" />
              <div className="h-6 w-20 rounded-full bg-slate-100" />
            </div>
            <div className="space-y-2">
              <div className="h-5 w-2/3 rounded-lg bg-slate-200" />
              <div className="h-3 w-1/2 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
