import Link from "next/link";
import type { Route } from "next";

export type CategoriaAlerta =
  | "dias-prueba"
  | "falta-telefono"
  | "falta-fecha"
  | "falta-grupo";

export interface Alerta {
  id: string;
  categoria: CategoriaAlerta;
  tipo: "peligro" | "advertencia" | "info";
  titulo: string;
  mensaje: string;
  link?: string;
  fecha?: string;
}

interface Props {
  alertas: Alerta[];
}

const CATEGORIAS: Array<{
  id: CategoriaAlerta;
  etiqueta: string;
  clases: string;
  cabecera: string;
}> = [
  { id: "dias-prueba", etiqueta: "DÍAS DE PRUEBA", clases: "border-violet-200 bg-violet-50 text-violet-800", cabecera: "text-violet-800" },
  { id: "falta-telefono", etiqueta: "FALTA TELÉFONO", clases: "border-sky-200 bg-sky-50 text-sky-800", cabecera: "text-sky-800" },
  { id: "falta-fecha", etiqueta: "FALTA FECHA", clases: "border-rose-200 bg-rose-50 text-rose-800", cabecera: "text-rose-800" },
  { id: "falta-grupo", etiqueta: "FALTA GRUPO", clases: "border-teal-200 bg-teal-50 text-teal-800", cabecera: "text-teal-800" },
];

function IconoAlerta({ tipo }: { tipo: Alerta["tipo"] }) {
  if (tipo === "peligro") {
    return (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    );
  }

  if (tipo === "advertencia") {
    return (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  }

  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

export function CentroAlertas({ alertas }: Props) {
  if (alertas.length === 0) {
    return (
      <div className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-emerald-50 p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-emerald-900">¡Todo al día!</h3>
            <p className="mt-1 text-xs text-emerald-700">No hay notificaciones administrativas pendientes.</p>
          </div>
        </div>
      </div>
    );
  }

  const secciones = CATEGORIAS.map((categoria) => ({
    ...categoria,
    alertas: alertas.filter((alerta) => alerta.categoria === categoria.id),
  }));

  return (
    <section className="surface-card min-w-0 overflow-hidden">
      <div className="flex items-center gap-3 border-b border-slate-100/50 bg-slate-50 px-5 py-5 sm:px-7">
        <div className="relative flex h-3 w-3" aria-hidden="true"><span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" /><span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" /></div>
        <h2 className="card-title">Centro de notificaciones</h2>
        <span className="ml-auto rounded-full bg-slate-200 px-2 py-1 text-xs font-medium text-slate-700">{alertas.length}</span>
      </div>

      <div className="max-h-[560px] overflow-y-auto">
        {secciones.filter((seccion) => seccion.alertas.length > 0).map((seccion) => (
          <section key={seccion.id} aria-labelledby={`alertas-${seccion.id}`}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-y border-slate-100 bg-white px-5 py-3 sm:px-6">
              <h3 id={`alertas-${seccion.id}`} className={`text-xs font-semibold tracking-wider ${seccion.cabecera}`}>
                {seccion.etiqueta}
              </h3>
              <span className="text-xs font-semibold tabular-nums text-slate-500">{seccion.alertas.length}</span>
            </div>

            <div className="divide-y divide-slate-100/70">
              {seccion.alertas.slice(0, 10).map((alerta) => (
                <div key={alerta.id} className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 p-4 transition-colors hover:bg-slate-50 sm:px-6">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    alerta.tipo === "peligro"
                      ? "bg-red-100 text-red-600"
                      : alerta.tipo === "advertencia"
                        ? "bg-amber-100 text-amber-600"
                        : "bg-blue-100 text-blue-600"
                  }`}>
                    <IconoAlerta tipo={alerta.tipo} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-slate-900">{alerta.titulo}</p>
                    <p className="mt-0.5 break-words text-xs text-slate-500">{alerta.mensaje}</p>
                  </div>

                  {alerta.link ? (
                    <Link
                      href={alerta.link as Route}
                      className="col-start-2 inline-flex min-h-11 w-fit items-center rounded-lg px-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
                    >
                      Solucionar
                    </Link>
                  ) : null}
                </div>
              ))}
              {seccion.alertas.length > 10 && (
                <div className="p-3 text-center text-xs font-semibold text-slate-500 bg-slate-50">
                  + {seccion.alertas.length - 10} notificaciones más
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
