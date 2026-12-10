import { MetricCard } from "@/components/ui/MetricCard";

const DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;

type HorarioDia = { hora_inicio?: string; hora_fin?: string };
type AsignacionResumen = {
  gimnasta_id?: string;
  horarios?: Record<string, HorarioDia> | null;
  gimnasta?: { id?: string; genero?: "M" | "F" | null } | null;
};

export type UnidadGrupoResumen = {
  id: string;
  nombre: string;
  dias?: string[] | null;
  horarios?: Record<string, HorarioDia> | null;
  gimnastas?: AsignacionResumen[] | null;
};

interface Props { unidades: UnidadGrupoResumen[]; esContenedor: boolean }

function diasDeUnidad(unidad: UnidadGrupoResumen): string[] {
  const diasHorario = Object.keys(unidad.horarios ?? {});
  return diasHorario.length ? diasHorario : unidad.dias ?? [];
}

function diasDeAsignacion(asignacion: AsignacionResumen, unidad: UnidadGrupoResumen): string[] {
  const diasIndividuales = Object.keys(asignacion.horarios ?? {});
  return diasIndividuales.length ? diasIndividuales : diasDeUnidad(unidad);
}

function numeroGimnastas(unidad: UnidadGrupoResumen): number {
  return unidad.gimnastas?.length ?? 0;
}

export function ResumenGrupo({ unidades, esContenedor }: Props) {
  const idsGimnastas = new Set<string>();
  const diasActivos = new Set<string>();
  const actividadPorDia = new Map<string, number>(DIAS_SEMANA.map((dia) => [dia, 0]));
  let sesionesSemanales = 0;
  let femeninas = 0;
  let masculinos = 0;

  for (const unidad of unidades) {
    const diasUnidad = diasDeUnidad(unidad);
    sesionesSemanales += diasUnidad.length;
    diasUnidad.forEach((dia) => diasActivos.add(dia));
    for (const asignacion of unidad.gimnastas ?? []) {
      const id = asignacion.gimnasta_id ?? asignacion.gimnasta?.id;
      if (id) idsGimnastas.add(id);
      if (asignacion.gimnasta?.genero === "F") femeninas += 1;
      if (asignacion.gimnasta?.genero === "M") masculinos += 1;
      for (const dia of diasDeAsignacion(asignacion, unidad)) actividadPorDia.set(dia, (actividadPorDia.get(dia) ?? 0) + 1);
    }
  }

  const totalGimnastas = idsGimnastas.size || unidades.reduce((total, unidad) => total + numeroGimnastas(unidad), 0);
  const maximoDia = Math.max(...actividadPorDia.values(), 1);
  const maximoUnidad = Math.max(...unidades.map(numeroGimnastas), 1);
  const tieneGenero = femeninas + masculinos > 0;
  const indicadores = [
    { etiqueta: "Gimnastas", valor: totalGimnastas, detalle: esContenedor ? "en esta categoría" : "en este grupo" },
    ...(esContenedor ? [{ etiqueta: "Grupos", valor: unidades.length, detalle: "grupos de entrenamiento" }] : []),
    { etiqueta: "Días activos", valor: diasActivos.size, detalle: `${sesionesSemanales} sesiones programadas` },
  ];

  return (
    <section className="space-y-4" aria-labelledby="resumen-grupo-titulo">
      <div>
        <h2 id="resumen-grupo-titulo" className="card-title">Resumen del grupo</h2>
      </div>

      <div className={`grid grid-cols-2 gap-3 ${esContenedor ? "sm:grid-cols-3" : ""}`}>
        {indicadores.map((indicador) => (
          <MetricCard key={indicador.etiqueta} label={indicador.etiqueta} value={indicador.valor} detail={indicador.detalle} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <article className="surface-card p-5">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h3 className="card-title">{esContenedor ? "Distribución por grupo" : "Composición del grupo"}</h3>
              <p className="card-description">{esContenedor ? "Gimnastas por grupo de entrenamiento." : "Datos de los perfiles del grupo."}</p>
            </div>
          </div>

          {esContenedor && unidades.length > 0 ? (
            <div className="space-y-4">
              {unidades.map((unidad) => {
                const cantidad = numeroGimnastas(unidad);
                const ancho = cantidad ? Math.max((cantidad / maximoUnidad) * 100, 6) : 0;
                return (
                  <div key={unidad.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-normal text-slate-700">{unidad.nombre}</span>
                      <span className="font-medium tabular-nums text-slate-900">{cantidad}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-600" style={{ width: `${ancho}%` }} role="img" aria-label={`${unidad.nombre}: ${cantidad} gimnastas`} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : tieneGenero ? (
            <div className="space-y-4">
              {[
                { etiqueta: "Femenino", cantidad: femeninas, color: "from-fuchsia-400 to-violet-500" },
                { etiqueta: "Masculino", cantidad: masculinos, color: "from-blue-400 to-indigo-600" },
              ].map((item) => {
                const ancho = item.cantidad ? Math.max((item.cantidad / Math.max(totalGimnastas, 1)) * 100, 6) : 0;
                return (
                  <div key={item.etiqueta}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-normal text-slate-700">{item.etiqueta}</span>
                      <span className="font-medium tabular-nums text-slate-900">{item.cantidad}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full bg-gradient-to-r ${item.color}`} style={{ width: `${ancho}%` }} role="img" aria-label={`${item.etiqueta}: ${item.cantidad} gimnastas`} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-sm font-normal text-slate-500">La composición aparecerá cuando existan gimnastas con datos disponibles.</p>}
        </article>

        <article className="surface-card p-5">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h3 className="card-title">Actividad semanal</h3>
              <p className="card-description">Gimnastas con entrenamiento programado en cada día.</p>
            </div>
          </div>
          <div className="grid grid-cols-7 items-end gap-2" aria-label="Actividad semanal">
            {DIAS_SEMANA.map((dia) => {
              const cantidad = actividadPorDia.get(dia) ?? 0;
              const altura = cantidad ? Math.max((cantidad / maximoDia) * 100, 14) : 4;
              return (
                <div key={dia} className="flex min-w-0 flex-col items-center gap-2">
                  <span className="text-xs font-medium tabular-nums text-slate-600">{cantidad}</span>
                  <div className="flex h-24 w-full items-end overflow-hidden rounded-md bg-slate-100">
                    <div className={`w-full rounded-t-md ${cantidad ? "bg-gradient-to-t from-blue-600 to-cyan-400" : "bg-slate-200"}`} style={{ height: `${altura}%` }} role="img" aria-label={`${dia}: ${cantidad} gimnastas programados`} />
                  </div>
                  <span className="text-xs font-normal text-slate-500">{dia.slice(0, 2)}</span>
                </div>
              );
            })}
          </div>
        </article>
      </div>
    </section>
  );
}
