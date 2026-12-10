import {
  comprobarElegibilidadFIG,
  formatearRangoFIG,
  type ElementoLista,
  type RequisitosVariante,
} from "@/lib/requisitosCompeticion";

interface MiembroEdad {
  nombre: string;
  apellidos: string;
  edad: number;
}

interface Props {
  categoriaId: string;
  esGrupo: boolean; // trío o cuarteto
  miembros: MiembroEdad[];
}

function ListaItems({
  titulo,
  items,
  variante,
}: {
  titulo: string;
  items: ElementoLista[];
  variante: "minimos" | "requisitos";
}) {
  if (items.length === 0) return null;
  const esMinimos = variante === "minimos";
  return (
    <div>
      <h4
        className={`text-xs font-semibold tracking-[0.03em] ${
          esMinimos ? "text-slate-900" : "text-slate-500"
        }`}
      >
        {titulo}
      </h4>
      <ul className="mt-2 space-y-2.5">
        {items.map((item) => (
          <li key={item.texto}>
            <div className="flex gap-2 text-sm text-slate-700">
              <span
                className={`mt-px shrink-0 ${esMinimos ? "text-green-600" : "text-slate-400"}`}
              >
                {esMinimos ? "✓" : "•"}
              </span>
              <span className="font-medium">{item.texto}</span>
            </div>
            {item.subpuntos && item.subpuntos.length > 0 && (
              <ul className="ml-6 mt-1 space-y-1">
                {item.subpuntos.map((sub) => (
                  <li key={sub} className="flex gap-2 text-sm text-slate-500">
                    <span className="shrink-0">–</span>
                    <span>{sub}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function NotaATenerEnCuenta({ nota }: { nota: string | string[] }) {
  return (
    <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-200 text-xs font-semibold text-amber-800">
          !
        </span>
        <h3 className="text-xs font-semibold tracking-[0.03em] text-amber-700">
          A tener en cuenta
        </h3>
      </div>
      {Array.isArray(nota) ? (
        <ul className="mt-2 space-y-1.5">
          {nota.map((linea) => (
            <li key={linea} className="flex gap-2 text-sm text-amber-900">
              <span className="mt-px shrink-0 text-amber-600">•</span>
              <span>{linea}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-amber-900">{nota}</p>
      )}
    </div>
  );
}

export function RequisitosCompeticion({
  categoriaId,
  esGrupo,
  miembros,
}: Props) {
  const elegibilidad = comprobarElegibilidadFIG(categoriaId, miembros);

  if (!elegibilidad.aplica || !elegibilidad.requisitos) {
    return (
      <div className="surface-card p-5 sm:p-6">
        <h2 className="card-title">
          Requisitos de competición
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Los requisitos detallados están disponibles para las categorías Base
          Júnior y Base Sénior (RFEG) y para Juvenil, Pre-Júnior, Júnior y
          Sénior de la vía Absoluto (FIG). Para el resto de categorías Base
          (Alevín, Infantil, Cadete) aplica el Programa Técnico nacional de la
          RFEG con ejercicio combinado.
        </p>
      </div>
    );
  }

  const { requisitos } = elegibilidad;
  const esBase = requisitos.via === "base";
  const fig = elegibilidad.elegibilidadFIG;

  return (
    <div className="space-y-6">
      {esBase ? (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <p className="text-sm font-semibold text-blue-900">
            Campeonato Nacional Base (RFEG)
          </p>
          <p className="mt-1 text-sm text-blue-800">
            {requisitos.nombreFIG} se rige por el Programa Técnico nacional de
            la RFEG (edades {formatearRangoFIG(requisitos.rangoFIG)}),
            complementado por la normativa FIG indicada en el reglamento. No
            confundir con la categoría {requisitos.nombreFIG.replace("Base ", "")}{" "}
            de la vía Absoluto.
          </p>
        </div>
      ) : fig?.internacional ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
          <p className="text-sm font-semibold text-green-800">
            Apto para competición internacional (FIG)
          </p>
          <p className="mt-1 text-sm text-green-700">
            Todos los gimnastas están dentro del rango de edad FIG{" "}
            {requisitos.nombreFIG} ({formatearRangoFIG(requisitos.rangoFIG)}).
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm font-semibold text-amber-900">
            Solo competición nacional (RFEG)
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Este conjunto puede competir a nivel nacional, pero no
            internacionalmente: hay gimnastas fuera del rango de edad FIG{" "}
            {requisitos.nombreFIG} ({formatearRangoFIG(requisitos.rangoFIG)}).
          </p>
          <ul className="mt-2 space-y-1">
            {fig?.fueraDeRango.map((g) => (
              <li key={g.nombre} className="text-sm text-amber-800">
                • {g.nombre} — {g.edad} años
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Reglas generales (al principio) */}
      <div className="surface-card p-5 sm:p-6">
        <h2 className="card-title">Reglas generales</h2>

        <div className="mt-4 space-y-3">
          {requisitos.nota && <NotaATenerEnCuenta nota={requisitos.nota} />}

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                i
              </span>
              <h3 className="text-xs font-semibold tracking-[0.03em] text-slate-500">
                Elementos individuales
              </h3>
            </div>
            <p className="mt-2 text-sm text-slate-700">{requisitos.individuales}</p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-semibold text-orange-700">
                D
              </span>
              <h3 className="text-xs font-semibold tracking-[0.03em] text-slate-500">
                Dificultad (DV)
              </h3>
            </div>
            <ul className="mt-2 space-y-1.5">
              {requisitos.dificultad.map((linea) => (
                <li key={linea} className="flex gap-2 text-sm text-slate-700">
                  <span className="mt-px shrink-0 text-orange-400">•</span>
                  <span>{linea}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
          Fuente: {requisitos.fuente}
        </p>
      </div>

      {/* Ejercicios: elementos mínimos primero, requisitos después */}
      {requisitos.ejercicios.map((ej) => {
        const variante: RequisitosVariante = esGrupo ? ej.grupo : ej.pareja;
        return (
          <div
            key={`${ej.ejercicio}-${ej.fase}`}
            className="surface-card p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card-title">
                Ejercicio {ej.ejercicio}
              </h2>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                  {ej.fase}
                </span>
                {ej.duracionMax && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-medium text-slate-600">
                    máx. {ej.duracionMax}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-5">
              <ListaItems
                titulo="Elementos mínimos"
                items={variante.minimos}
                variante="minimos"
              />
              <ListaItems
                titulo="Requisitos"
                items={variante.requisitos}
                variante="requisitos"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
