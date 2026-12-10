"use client";
export default function ErrorFicha({ reset }: { reset: () => void }) {
  return <div role="alert" className="surface-card p-6"><h2 className="text-lg font-bold">No se pudo cargar el expediente</h2><p className="my-3 text-sm text-slate-500">Revisa tu conexión y vuelve a intentarlo.</p><button type="button" className="primary-action" onClick={reset}>Reintentar</button></div>;
}
