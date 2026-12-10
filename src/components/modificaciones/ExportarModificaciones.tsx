"use client";
import {Puede} from '@/components/auth/PermisosProvider';

import { useEffect, useRef, useState } from "react";
import {
  consultarControl,
  prepararControl,
  confirmarControl,
} from "@/features/modificaciones/actions";
import {
  aclaracionTarifaControl,
  horasControl,
  type SituacionControl,
} from "@/lib/modificaciones/control";
import { fechaLocalClub } from "@/lib/grupos/cambiosHorario";
import { mesesDelGrupo } from "@/lib/grupos/periodosExportacion";
import type { VistaControlModificaciones } from "@/types/controlModificaciones";

type Props = {
  grupo: string;
  inicial?: { fecha?: string; mes?: string };
  onBusyChange: (busy: boolean) => void;
};

function Situacion({
  datos,
  mes,
}: {
  datos: SituacionControl | null;
  mes?: string;
}) {
  if (!datos) return <span className="text-slate-400">Sin cuota anterior</span>;
  const nota = mes ? aclaracionTarifaControl(datos, mes) : null;
  const importe =
    datos.importePago !== undefined ? datos.importePago : datos.precio;
  return (
    <>
      <p>
        {datos.grupos} · {horasControl(datos.minutos)} ·{" "}
        <strong className="font-semibold">
          {importe === null
            ? "Importe pendiente"
            : `${importe} €${datos.importePago === undefined ? "/mes" : ""}`}
        </strong>
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        {datos.horario}
      </p>
      {nota && (
        <p className="mt-1 text-xs leading-relaxed text-amber-800">{nota}</p>
      )}
    </>
  );
}

async function descargar(id: string) {
  const respuesta = await fetch(`/api/modificaciones/${id}/excel`);
  if (!respuesta.ok) {
    const detalle = await respuesta.json().catch(() => null);
    throw new Error(
      detalle?.error ||
        "No se pudo descargar el Excel. El control preparado se conserva.",
    );
  }
  if (
    !respuesta.headers
      .get("Content-Type")
      ?.includes(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      )
  )
    throw new Error("La respuesta no contiene un archivo Excel válido.");
  const archivo = await respuesta.blob();
  if (archivo.size < 1000)
    throw new Error(
      "El archivo generado está incompleto. Vuelve a descargarlo.",
    );
  const enlace = document.createElement("a");
  const url = URL.createObjectURL(archivo);
  enlace.href = url;
  enlace.download =
    respuesta.headers
      .get("Content-Disposition")
      ?.match(/filename="([^"]+)"/)?.[1] || "Control-modificaciones.xlsx";
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export default function ExportarModificaciones({
  grupo,
  inicial,
  onBusyChange,
}: Props) {
  const hoy = fechaLocalClub();
  const [fecha, setFecha] = useState(inicial?.fecha ?? hoy);
  const [mes, setMes] = useState(() => {
    if (inicial?.mes) return inicial.mes;
    // Usa la ventana de temporada común, incluido el mes que abre el último jueves.
    const periodo = mesesDelGrupo({}, hoy).at(-1);
    return periodo
      ? `${periodo.year}-${String(periodo.mes).padStart(2, "0")}`
      : hoy.slice(0, 7);
  });
  const [vista, setVista] = useState<{
    clave: string;
    datos: VistaControlModificaciones;
  } | null>(null);
  const [errorCarga, setErrorCarga] = useState<{
    clave: string;
    mensaje: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [reciente, setReciente] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [baseRevisada, setBaseRevisada] = useState(false);
  const operacion = useRef(false);
  const clave = `${grupo}:${fecha}:${mes}:${revision}`;
  const datos = vista?.clave === clave ? vista.datos : null;
  const fallo = errorCarga?.clave === clave ? errorCarga.mensaje : null;

  useEffect(() => {
    let vigente = true;
    const temporizador = window.setTimeout(async () => {
      try {
        const resultado = await consultarControl({ grupo, fecha, mes });
        if (!vigente) return;
        if ("error" in resultado)
          setErrorCarga({ clave, mensaje: resultado.error });
        else setVista({ clave, datos: resultado.datos });
      } catch {
        if (vigente)
          setErrorCarga({
            clave,
            mensaje: "No se pudieron cargar los cambios. Inténtalo de nuevo.",
          });
      }
    }, 180);
    return () => {
      vigente = false;
      window.clearTimeout(temporizador);
    };
  }, [grupo, fecha, mes, clave]);

  async function ejecutar(tarea: () => Promise<void>) {
    if (operacion.current) return;
    operacion.current = true;
    setOcupado(true);
    onBusyChange(true);
    setError("");
    setAviso("");
    try {
      await tarea();
    } catch (fallo) {
      setError(
        fallo instanceof Error
          ? fallo.message
          : "No se pudo completar la operación.",
      );
    } finally {
      operacion.current = false;
      setOcupado(false);
      onBusyChange(false);
    }
  }

  function prepararYDescargar() {
    if (!datos) return;
    void ejecutar(async () => {
      const resultado = await prepararControl({
        grupo,
        base: datos.base?.id ?? null,
        fecha: datos.base ? fecha : "2026-09-16",
        mes: datos.base ? mes : "2026-10",
      });
      if (resultado.error || !resultado.id)
        throw new Error(resultado.error || "No se pudo preparar el control.");
      // Recargar también si falla la descarga: el borrador queda recuperable en el historial.
      setRevision((n) => n + 1);
      if (datos.base) {
        await descargar(resultado.id);
        setReciente(resultado.id);
        setAviso(
          "Excel descargado. Confirma el envío cuando lo hayas entregado a jefatura.",
        );
      } else {
        setBaseRevisada(false);
        setAviso(
          "Referencia inicial guardada. Ya puedes descargar las modificaciones.",
        );
      }
    });
  }

  function aplicar() {
    if (!confirmando) return;
    void ejecutar(async () => {
      const resultado = await confirmarControl(confirmando);
      if (resultado.error) throw new Error(resultado.error);
      setConfirmando(null);
      setReciente(null);
      setRevision((n) => n + 1);
      setAviso(
        "Envío confirmado. El siguiente control partirá de esta referencia.",
      );
    });
  }

  function cambiar(campo: "fecha" | "mes", valor: string) {
    if (ocupado) return;
    if (campo === "fecha") setFecha(valor);
    else setMes(valor);
    setError("");
    setAviso("");
    setConfirmando(null);
    setReciente(null);
  }

  const campo =
    "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 disabled:opacity-50";
  return (
    <section
      className="space-y-3"
      aria-label="Ajustes del control de modificaciones"
      aria-busy={!datos && !fallo}
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0 text-sm font-medium text-slate-700">
          Mes
          <input
            type="month"
            value={mes}
            min="2026-09"
            max="2027-06"
            onChange={(e) => cambiar("mes", e.target.value)}
            disabled={ocupado}
            className={campo}
          />
        </label>
        <label className="min-w-0 text-sm font-medium text-slate-700">
          Cambios hasta
          <input
            type="date"
            value={fecha}
            min="2026-09-16"
            max={hoy}
            onChange={(e) => cambiar("fecha", e.target.value)}
            disabled={ocupado}
            className={campo}
          />
        </label>
      </div>
      {fallo ? (
        <div role="alert" className="text-sm text-red-700">
          {fallo}{" "}
          <button
            type="button"
            onClick={() => setRevision((n) => n + 1)}
            className="min-h-11 font-semibold underline"
          >
            Reintentar
          </button>
        </div>
      ) : !datos ? (
        <p role="status" className="py-3 text-sm text-slate-500">
          Cargando cambios…
        </p>
      ) : (
        <>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
            <p className="font-semibold text-slate-900">
              {datos.base
                ? `${datos.cambios.length} ${datos.cambios.length === 1 ? "modificación pendiente" : "modificaciones pendientes"}`
                : "Revisar referencia inicial"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              {datos.base
                ? `Último control enviado: ${datos.base.referencia.replace(" (base reconstruida)", "")}. Cuota actual mensual.`
                : "Combinado septiembre/octubre de 2026. Revisa la base antes de fijarla."}
            </p>
          </div>
          {!!datos.avisos.length && (
            <div className="text-xs leading-relaxed text-amber-800">
              {datos.avisos.map((a) => (
                <p key={a}>{a}</p>
              ))}
            </div>
          )}
          {!!datos.cambios.length && (
            <details className="rounded-xl border border-slate-200 px-3">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-emerald-700">
                Ver cambios ({datos.cambios.length})
              </summary>
              <div className="max-h-60 space-y-3 overflow-y-auto pb-3">
                {datos.cambios.map((c) => (
                  <article
                    key={c.id}
                    className="border-t border-slate-100 pt-3 text-sm"
                  >
                    <p className="mb-2 flex flex-wrap justify-between gap-1 font-semibold">
                      {c.nombre}
                      <span
                        className={
                          c.tipo === "Baja"
                            ? "text-red-700"
                            : "text-emerald-700"
                        }
                      >
                        {c.tipo}
                      </span>
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 text-xs text-slate-500">Antes</p>
                        <Situacion datos={c.anterior} />
                      </div>
                      <div>
                        <p className="mb-1 text-xs text-slate-500">Ahora</p>
                        {c.actual ? (
                          <Situacion datos={c.actual} mes={mes} />
                        ) : (
                          <span className="text-slate-500">
                            {c.tipo === "Baja"
                              ? "Salida del club"
                              : "Retirada de esta categoría"}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </details>
          )}
          {datos.inicial && (
            <>
              <details className="rounded-xl border border-slate-200 px-3">
                <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
                  Revisar {datos.inicial.length} fichas de referencia
                </summary>
                <ul className="max-h-60 space-y-2 overflow-y-auto pb-3 text-sm">
                  {datos.inicial.map((f) => (
                    <li key={f.id}>
                      <strong className="font-medium">{f.nombre}</strong>
                      <p className="text-xs text-slate-500">
                        {f.grupos} · {horasControl(f.minutos)} ·{" "}
                        {f.prueba
                          ? "Prueba sin cobro"
                          : f.precio === null
                            ? "Precio pendiente"
                            : `${f.precio} €/mes`}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
              <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={baseRevisada}
                  onChange={(e) => setBaseRevisada(e.target.checked)}
                  disabled={ocupado}
                />
                He revisado la referencia inicial.
              </label>
            </>
          )}
          {!!datos.guardados.length && (
            <details className="rounded-xl border border-slate-200 px-3">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
                Controles anteriores ({datos.guardados.length})
              </summary>
              <ul className="max-h-52 space-y-3 overflow-y-auto pb-3 text-sm">
                {datos.guardados.map((c) => (
                  <li key={c.id} className="border-t border-slate-100 pt-2">
                    <p className="font-medium">{c.referencia}</p>
                    <div className="flex flex-wrap items-center gap-x-4 text-xs">
                      <span className="text-slate-500">
                        {c.estado === "aplicado"
                          ? "Enviado a jefatura"
                          : !c.descargable
                            ? "Cálculo anterior"
                            : c.aplicable
                              ? "Preparado"
                              : "Referencia superada"}
                      </span>
                      {c.descargable && (
                        <Puede permiso="cobros.exportar"><button
                          type="button"
                          disabled={ocupado}
                          onClick={() => void ejecutar(() => descargar(c.id))}
                          className="min-h-11 font-semibold text-emerald-700 disabled:opacity-50"
                        >
                          Descargar
                        </button></Puede>
                      )}
                      {c.aplicable && (
                        <Puede permiso="cobros.confirmar"><button
                          type="button"
                          disabled={ocupado}
                          onClick={() => {
                            setError("");
                            setConfirmando(c.id);
                          }}
                          className="min-h-11 font-semibold text-emerald-700 disabled:opacity-50"
                        >
                          Confirmar envío
                        </button></Puede>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      {confirmando && (
        <div
          className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm"
          role="group"
          aria-label="Confirmar envío del control"
        >
          <p className="font-semibold">
            {datos?.guardados.find((c) => c.id === confirmando)?.referencia}
          </p>
          <p className="mt-1">
            Confirma solo si ya has entregado este Excel a jefatura. Será la
            referencia del siguiente control.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Puede permiso="cobros.confirmar"><button
              type="button"
              disabled={ocupado}
              onClick={aplicar}
              className="primary-action min-h-11"
            >
              Sí, ya lo he enviado
            </button></Puede>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setConfirmando(null)}
              className="secondary-action min-h-11"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {aviso && (
        <p role="status" className="text-sm leading-relaxed text-emerald-700">
          {aviso}
        </p>
      )}
      {reciente &&
        datos?.guardados.some((c) => c.id === reciente && c.aplicable) &&
        !confirmando && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => setConfirmando(reciente)}
            className="min-h-11 text-sm font-semibold text-emerald-700"
          >
            Confirmar que he enviado este control
          </button>
        )}
      {error && (
        <p role="alert" className="text-sm leading-relaxed text-red-700">
          {error}
        </p>
      )}
      <div className="border-t border-slate-100 pt-4">
        <Puede permiso="cobros.preparar"><button
          type="button"
          disabled={
            ocupado ||
            !datos ||
            (datos.base ? !datos.cambios.length : !baseRevisada)
          }
          onClick={prepararYDescargar}
          className="primary-action min-h-12 w-full disabled:opacity-50"
        >
          {ocupado
            ? "Procesando…"
            : datos && !datos.base
              ? "Fijar referencia inicial"
              : "Descargar Excel"}
        </button></Puede>
        <p className="mt-2 text-center text-xs text-slate-500">
          La referencia solo cambia al confirmar el envío a jefatura.
        </p>
      </div>
    </section>
  );
}
