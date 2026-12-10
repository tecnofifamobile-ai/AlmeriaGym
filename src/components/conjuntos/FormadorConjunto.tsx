"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  ETIQUETAS_ROL,
  ETIQUETAS_VIA,
  type Categoria,
  type Modalidad,
  type RolAcro,
  type Via,
} from "@/lib/dominio";
import {
  calcularEdad,
  categoriasElegibles,
  validarConjunto,
  type GimnastaEnConjunto,
} from "@/lib/validacion";
import { guardarConjuntoAction } from "@/app/(app)/conjuntos/actions";
import { GimnastaAvatar } from "@/components/gimnastas/GimnastaAvatar";

export interface GimnastaOpcion {
  id: string;
  nombre: string;
  apellidos: string;
  fecha_nacimiento: string;
  genero: "M" | "F";
  rol_preferido: RolAcro | null;
  urlFoto?: string | null;
  urlFotoFull?: string | null;
}

interface Props {
  gimnastas: GimnastaOpcion[];
  categorias: Categoria[];
  modalidades: Modalidad[];
  anioCompeticion: number;
  gimnastasAsignados: string[];
}

type Slot = { gimnastaId: string | null; rol: RolAcro | null };

const VIAS: Via[] = ["absoluto", "base"];

export function FormadorConjunto({
  gimnastas,
  categorias,
  modalidades,
  anioCompeticion,
  gimnastasAsignados,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [via, setVia] = useState<Via | null>(null);
  const [modalidadId, setModalidadId] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);

  const modalidad = useMemo(
    () => modalidades.find((m) => m.id === modalidadId) ?? null,
    [modalidades, modalidadId],
  );

  const modalidadesDeVia = useMemo(
    () => (via ? modalidades.filter((m) => m.via === via) : []),
    [modalidades, via],
  );

  const categoriasDeVia = useMemo(
    () => (via ? categorias.filter((c) => c.via === via) : []),
    [categorias, via],
  );

  // Gimnastas seleccionados (resueltos a objetos completos).
  const gimnastasEnConjunto = useMemo<GimnastaEnConjunto[]>(() => {
    return slots
      .filter((s) => s.gimnastaId)
      .map((s) => {
        const g = gimnastas.find((x) => x.id === s.gimnastaId)!;
        return {
          id: g.id,
          nombre: g.nombre,
          fecha_nacimiento: g.fecha_nacimiento,
          genero: g.genero,
          rol: s.rol,
        };
      });
  }, [slots, gimnastas]);

  const elegibles = useMemo(() => {
    if (gimnastasEnConjunto.length === 0) return [];
    return categoriasElegibles(
      gimnastasEnConjunto,
      categoriasDeVia,
      anioCompeticion,
    );
  }, [gimnastasEnConjunto, categoriasDeVia, anioCompeticion]);

  const categoriaSeleccionada = useMemo(
    () => categorias.find((c) => c.id === categoriaId) ?? null,
    [categorias, categoriaId],
  );

  const validacion = useMemo(() => {
    if (!modalidad || !categoriaSeleccionada) return null;
    return validarConjunto(
      gimnastasEnConjunto,
      categoriaSeleccionada,
      modalidad,
      anioCompeticion,
    );
  }, [gimnastasEnConjunto, categoriaSeleccionada, modalidad, anioCompeticion]);

  const todosSlotsLlenos =
    modalidad != null &&
    slots.length === modalidad.num_gimnastas &&
    slots.every((s) => s.gimnastaId != null);

  function elegirVia(v: Via) {
    setVia(v);
    setModalidadId(null);
    setSlots([]);
    setCategoriaId(null);
  }

  function elegirModalidad(id: string) {
    const m = modalidades.find((x) => x.id === id) ?? null;
    setModalidadId(id);
    setCategoriaId(null);
    setSlots(
      m
        ? Array.from({ length: m.num_gimnastas }, () => ({
            gimnastaId: null,
            rol: null,
          }))
        : [],
    );
  }

  // Rol por defecto según modalidad y posición (regla mixta autoaplicada).
  function rolPorDefecto(
    m: Modalidad,
    genero: "M" | "F",
    rolPreferido: RolAcro | null,
  ): RolAcro | null {
    if (m.es_mixta) return genero === "M" ? "portor" : "agil";
    return rolPreferido;
  }

  function asignarGimnasta(indice: number, gimnastaId: string) {
    if (!modalidad) return;
    const g = gimnastas.find((x) => x.id === gimnastaId);
    setSlots((prev) =>
      prev.map((s, i) =>
        i === indice
          ? {
              gimnastaId: gimnastaId || null,
              rol: g
                ? rolPorDefecto(modalidad, g.genero, g.rol_preferido)
                : null,
            }
          : s,
      ),
    );
    setCategoriaId(null);
  }

  function asignarRol(indice: number, rol: RolAcro | null) {
    setSlots((prev) =>
      prev.map((s, i) => (i === indice ? { ...s, rol } : s)),
    );
  }

  function rolesDisponibles(m: Modalidad): RolAcro[] {
    if (m.num_gimnastas === 2) return ["portor", "agil"];
    return ["portor", "medio", "agil"];
  }

  // Gimnastas disponibles para un slot: filtra por género requerido y evita duplicados.
  function opcionesSlot(indice: number): GimnastaOpcion[] {
    const yaUsados = new Set(
      slots
        .filter((_, i) => i !== indice)
        .map((s) => s.gimnastaId)
        .filter(Boolean) as string[],
    );

    return gimnastas.filter((g) => {
      if (yaUsados.has(g.id)) return false;
      if (modalidad?.genero_requerido && g.genero !== modalidad.genero_requerido)
        return false;
      return true;
    });
  }

  function guardar() {
    if (!via || !modalidad || !categoriaSeleccionada) return;
    setErrorGuardado(null);

    const input = {
      via,
      categoriaId: categoriaSeleccionada.id,
      modalidadId: modalidad.id,
      miembros: slots
        .filter((s) => s.gimnastaId)
        .map((s) => ({ gimnastaId: s.gimnastaId!, rol: s.rol })),
    };

    startTransition(async () => {
      const res = await guardarConjuntoAction(input);
      if (res.ok) {
        router.push("/conjuntos");
      } else if (res.errores?.length) {
        setErrorGuardado(res.errores.join(" "));
      } else {
        setErrorGuardado(res.error ?? "No se pudo guardar.");
      }
    });
  }

  const cardClass =
    "form-section";
  const stepLabel =
    "text-xs font-medium text-emerald-700";

  return (
    <div className="space-y-6">
      {/* PASO 1: VÍA */}
      <div className={cardClass}>
        <p className={stepLabel}>Paso 1</p>
        <h2 className="card-title mt-1 mb-4">Vía</h2>
        <div className="flex flex-wrap gap-3">
          {VIAS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => elegirVia(v)}
              className={`btn-interactive cursor-pointer rounded-xl border px-5 py-3 text-sm font-semibold transition-all duration-200 ${
                via === v
                  ? "scale-[1.02] border-slate-950 bg-slate-950 text-white shadow-md"
                  : "border-slate-300 bg-white text-slate-700 hover:border-slate-950 hover:shadow-sm"
              }`}
            >
              {ETIQUETAS_VIA[v]}
            </button>
          ))}
        </div>
      </div>

      {/* PASO 2: MODALIDAD */}
      {via && (
        <div className={`${cardClass} animate-panel-in`}>
          <p className={stepLabel}>Paso 2</p>
          <h2 className="card-title mt-1 mb-4">
            Modalidad
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {modalidadesDeVia.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => elegirModalidad(m.id)}
                className={`btn-interactive cursor-pointer rounded-xl border px-4 py-3 text-left transition-all duration-200 ${
                  modalidadId === m.id
                    ? "scale-[1.01] border-slate-950 bg-slate-50 shadow-md ring-2 ring-slate-950/10"
                    : "border-slate-300 bg-white hover:border-slate-950 hover:shadow-sm"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-950">
                    {m.nombre}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    {m.codigo}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {m.num_gimnastas} gimnastas
                  {m.genero_requerido
                    ? ` · ${m.genero_requerido === "M" ? "masculino" : "femenino"}`
                    : ""}
                  {m.es_mixta ? " · mixta" : ""}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* PASO 3: SLOTS DE GIMNASTAS */}
      {modalidad && (
        <div className={`${cardClass} animate-panel-in`}>
          <p className={stepLabel}>Paso 3</p>
          <h2 className="card-title mt-1 mb-4">
            Gimnastas ({modalidad.num_gimnastas})
          </h2>
          <div className="space-y-4">
            {slots.map((slot, i) => {
              const opciones = opcionesSlot(i);
              const gSel = gimnastas.find((g) => g.id === slot.gimnastaId);
              return (
                <div
                  key={i}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-950 text-sm font-semibold text-white">
                    {i + 1}
                  </span>

                  {gSel && (
                    <GimnastaAvatar
                      nombre={gSel.nombre}
                      apellidos={gSel.apellidos}
                      urlFoto={gSel.urlFoto}
                      urlFotoFull={gSel.urlFotoFull}
                      size="sm"
                    />
                  )}

                  <select
                    value={slot.gimnastaId ?? ""}
                    onChange={(e) => asignarGimnasta(i, e.target.value)}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  >
                    <option value="">Selecciona un gimnasta…</option>
                    {opciones.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.apellidos}, {g.nombre} (
                        {calcularEdad(g.fecha_nacimiento, anioCompeticion)} a,{" "}
                        {g.genero}
                        {gimnastasAsignados.includes(g.id) ? " · ya asignado" : ""}
                        )
                      </option>
                    ))}
                  </select>

                  <select
                    value={slot.rol ?? ""}
                    onChange={(e) =>
                      asignarRol(i, (e.target.value || null) as RolAcro | null)
                    }
                    disabled={modalidad.es_mixta}
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100 disabled:text-slate-500 sm:w-36"
                  >
                    <option value="">Sin rol</option>
                    {rolesDisponibles(modalidad).map((r) => (
                      <option key={r} value={r}>
                        {ETIQUETAS_ROL[r]}
                      </option>
                    ))}
                  </select>

                  {gSel && gimnastasAsignados.includes(gSel.id) && (
                    <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                      Ya está en otro conjunto de la temporada
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {modalidad.es_mixta && (
            <p className="mt-3 text-xs text-slate-500">
              En pareja mixta el rol se asigna automáticamente: hombre = portor,
              mujer = ágil.
            </p>
          )}
        </div>
      )}

      {/* PASO 4: CATEGORÍA DERIVADA */}
      {modalidad && todosSlotsLlenos && (
        <div className={cardClass}>
          <p className={stepLabel}>Paso 4</p>
          <h2 className="card-title mt-1 mb-4">
            Categoría
          </h2>
          {elegibles.length === 0 ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              El grupo no cabe en ninguna categoría de esta vía: las edades son
              demasiado dispares. Revisa los gimnastas seleccionados.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categoriasDeVia.map((c) => {
                const esElegible = elegibles.some((e) => e.id === c.id);
                const rango =
                  c.edad_max == null
                    ? `${c.edad_min}+`
                    : `${c.edad_min}-${c.edad_max}`;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!esElegible}
                    onClick={() => setCategoriaId(c.id)}
                    className={`rounded-xl border px-4 py-3 text-left transition ${
                      categoriaId === c.id
                        ? "border-slate-950 bg-slate-50"
                        : esElegible
                          ? "cursor-pointer border-slate-300 bg-white hover:border-slate-950"
                          : "cursor-not-allowed border-slate-200 bg-slate-50 opacity-50"
                    }`}
                  >
                    <span className="block text-sm font-semibold text-slate-950">
                      {c.nombre}
                    </span>
                    <span className="text-xs text-slate-500">
                      Edad {rango}
                      {!esElegible ? " · fuera de rango" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PASO 5: VALIDACIÓN EN VIVO + GUARDAR */}
      {modalidad && categoriaSeleccionada && validacion && (
        <div className={cardClass}>
          <p className={stepLabel}>Paso 5</p>
          <h2 className="card-title mt-1 mb-4">
            Validación y guardado
          </h2>

          {validacion.valido ? (
            <p className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
              El conjunto cumple la normativa. Listo para guardar.
            </p>
          ) : (
            <ul className="mb-4 space-y-2">
              {validacion.errores.map((e, i) => (
                <li
                  key={i}
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
                >
                  {e}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-sm text-sm text-slate-500">
              Su código de modalidad se asignará automáticamente al guardar.
            </p>

            <button
              type="button"
              onClick={guardar}
              disabled={!validacion.valido || pending}
              className="primary-action cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Guardando…" : "Guardar conjunto"}
            </button>
          </div>

          {errorGuardado && (
            <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorGuardado}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
