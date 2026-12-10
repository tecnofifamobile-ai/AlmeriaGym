"use client";
import {Puede} from '@/components/auth/PermisosProvider';


import { useRouter, useSearchParams } from "next/navigation";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import "./expediente.css";
import Link from "next/link";
import type { Route } from "next";
import { GimnastaAvatar } from "./GimnastaAvatar";
import { EnlaceFichaAlumno, VolverExpediente } from "./EnlaceFichaAlumno";
import { ObservacionesExpediente } from "./ObservacionesExpediente";
import { DescargarFichaPdf } from "./DescargarFichaPdf";
import { edadCronologica, resumenAsistencia } from "@/lib/expediente";
import { ETIQUETAS_ROL } from "@/lib/dominio";
import type {
  ExpedienteGimnastaDTO,
  EventoExpediente,
  SeccionExpediente,
} from "@/types/expediente";

const fecha = (valor: string, hora = false) =>
  new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    ...(hora ? { timeStyle: "short" as const } : {}),
    timeZone: "Europe/Madrid",
  }).format(new Date(valor.length === 10 ? `${valor}T12:00:00Z` : valor));
const rol = (valor: string | null) =>
  valor && valor in ETIQUETAS_ROL
    ? ETIQUETAS_ROL[valor as keyof typeof ETIQUETAS_ROL]
    : "Sin rol";
const enlace =
  "inline-flex min-h-10 items-center rounded-xl text-sm font-semibold text-emerald-700 underline-offset-4 hover:underline";
function Bloque({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="surface-card min-w-0 p-5 sm:p-6">
      <h2 className="mb-4 text-lg font-bold text-slate-950">{titulo}</h2>
      {children}
    </section>
  );
}
function Dato({
  nombre,
  children,
}: {
  nombre: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{nombre}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-slate-800">
        {children}
      </dd>
    </div>
  );
}
function detalleEvento(evento: EventoExpediente) {
  const d = evento.detalle;
  if (evento.tipo === "ficha_creada") return "Ficha creada";
  if (evento.tipo === "matricula_creada")
    return `Matrícula añadida · ${d.grupo_nombre ?? "Grupo"}`;
  if (evento.tipo === "matricula_retirada")
    return `Matrícula retirada · ${d.grupo_nombre ?? "Grupo"}`;
  if (evento.tipo === "horario_o_grupo")
    return `Cambio de grupo u horario · ${d.grupo_anterior_nombre ?? ""} → ${d.grupo_nombre ?? "Grupo"}`;
  return (
    Object.entries(d)
      .map(([campo, valor]) => {
        if (campo === "activo") return valor ? "Activado" : "Inactivado";
        if (campo === "matricula_realizada")
          return valor ? "Matrícula realizada" : "Matrícula pendiente";
        if (campo === "en_prueba")
          return valor ? "Inicio de prueba" : "Fin de prueba";
        if (campo === "notas_actualizadas")
          return "Notas generales actualizadas";
        if (campo === "rol")
          return `Rol: ${rol(typeof valor === "string" ? valor : null)}`;
        return "Datos actualizados";
      })
      .join(" · ") || "Datos actualizados"
  );
}

export function FichaAlumno({
  dto,
  origen,
  hoy,
  mes,
  pagina,
}: {
  dto: ExpedienteGimnastaDTO;
  origen: string;
  hoy: string;
  mes: string;
  pagina: number;
}) {
  const router = useRouter();
  const query = useSearchParams();
  const seleccion = query.get("seccion");
  const seccion: SeccionExpediente =
    seleccion === "seguimiento" || seleccion === "historial"
      ? seleccion
      : "resumen";
  const { alumno: a } = dto;
  const ficha = `/gimnastas/${a.id}?origen=${encodeURIComponent(origen)}`;
  const url = (s: SeccionExpediente, p = 1) =>
    `${ficha}&seccion=${s}&mes=${mes}&pagina=${p}` as Route;
  function cambiarSeccion(siguiente: SeccionExpediente) {
    if (siguiente === seccion) return;
    if (pagina !== 1) router.push(url(siguiente), { scroll: false });
    else window.history.pushState(null, "", url(siguiente));
  }
  const resumen = resumenAsistencia(dto.asistencias);
  const pendientes = dto.cambios.filter(
    (c) => c.estado === "pendiente" || c.estado === "bloqueado",
  );
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-8">
      <VolverExpediente origen={origen} />
      <header className="surface-card grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-5 sm:flex sm:flex-wrap sm:gap-6 sm:p-7">
        <GimnastaAvatar
          nombre={a.nombre}
          apellidos={a.apellidos}
          urlFoto={a.urlFotoFull}
          urlFotoFull={a.urlFotoFull}
          size="xl"
          className="max-sm:h-20 max-sm:w-20"
        />
        <div className="order-3 col-span-2 min-w-0 flex-1 basis-40 sm:order-none">
          <p className="mb-1 text-xs font-semibold tracking-wide text-emerald-700">
            Expediente del alumno
          </p>
          <h1 className="break-words text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            {a.nombre} {a.apellidos}
          </h1>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
            <span
              className={`rounded-full px-3 py-1 ${a.activo ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}
            >
              {a.activo ? "Activo" : "Inactivo"}
            </span>
            {a.en_prueba && (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">
                En prueba
              </span>
            )}
            <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-800">
              {a.matricula_realizada
                ? "Matrícula realizada"
                : "Matrícula pendiente"}
            </span>
          </div>
          {!a.activo && a.fecha_inactivacion && (
            <p className="mt-2 text-xs text-slate-500">
              Inactivo desde {fecha(a.fecha_inactivacion)}
            </p>
          )}
        </div>
        <div className="order-2 flex shrink-0 flex-wrap justify-end gap-2 justify-self-end sm:order-none">
          <Puede permiso="expedientes.exportar"><DescargarFichaPdf
            id={a.id}
            nombre={a.nombre}
            apellidos={a.apellidos}
          /></Puede>
          <Puede permiso="gimnastas.editar"><Link
            href={
              `/gimnastas/${a.id}/editar?origen=${encodeURIComponent(origen)}` as Route
            }
            className="primary-action"
          >
            Editar
          </Link></Puede>
        </div>
      </header>
      <div className="expediente-tabs">
        <SegmentedControl<SeccionExpediente>
          value={seccion}
          onChange={cambiarSeccion}
          ariaLabel="Secciones del expediente"
          options={[
            { value: "resumen", label: "Resumen" },
            { value: "seguimiento", label: "Seguimiento" },
            { value: "historial", label: "Historial" },
          ]}
        />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
        <aside
          className={`space-y-5 ${seccion === "resumen" ? "" : "hidden lg:block"}`}
        >
          <Bloque titulo="Datos personales">
            <dl className="grid grid-cols-2 gap-5 lg:grid-cols-1">
              <Dato nombre="Fecha de nacimiento">
                {fecha(a.fecha_nacimiento)}
              </Dato>
              <Dato nombre="Edad actual">
                {edadCronologica(a.fecha_nacimiento, hoy)} años
              </Dato>
              <Dato nombre="Género">
                {a.genero === "F" ? "Femenino" : "Masculino"}
              </Dato>
              <Dato nombre="Rol preferido">{rol(a.rol_preferido)}</Dato>
            </dl>
          </Bloque>
          <Bloque titulo="Contactos">
            <div className="space-y-4">
              {[a.telefono, a.telefono_secundario].map((telefono, i) => {
                const digitos = telefono?.replace(/\D/g, "") ?? "";
                const internacional =
                  digitos.length === 9 ? `34${digitos}` : digitos;
                return (
                  <div key={i}>
                    <p className="text-xs text-slate-500">Contacto {i + 1}</p>
                    {telefono ? (
                      <>
                        <a
                          className="mt-1 block text-base font-semibold text-slate-900"
                          href={`tel:+${internacional}`}
                        >
                          {telefono}
                        </a>
                        <a
                          className={enlace}
                          href={`https://wa.me/${internacional}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Abrir WhatsApp ↗
                        </a>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-slate-400">
                        Sin teléfono registrado
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Bloque>
        </aside>
        <div className="min-w-0">
          <div
            hidden={seccion !== "resumen"}
            role="tabpanel"
            aria-label="Resumen"
            className="expediente-panel space-y-5"
          >
            <Bloque titulo="Grupos y horarios">
              {!dto.grupos.length && (
                <p className="text-sm text-slate-500">
                  No tiene matrículas de grupo registradas.
                </p>
              )}
              <div className="space-y-4">
                {dto.grupos.map((g) => (
                  <article
                    key={g.id}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        {g.padre && (
                          <p className="text-xs text-slate-500">{g.padre}</p>
                        )}
                        <Link
                          href={`/grupos/${g.id}` as Route}
                          className={enlace}
                        >
                          {g.nombre} ↗
                        </Link>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                        {g.estado === "conservada"
                          ? "Matrícula conservada"
                          : g.estado === "histórico"
                            ? "Fuera del periodo actual"
                            : "Vigente"}
                      </span>
                    </div>
                    {(g.sede || g.entrenador) && (
                      <p className="mb-3 text-xs text-slate-500">
                        {[g.sede, g.entrenador].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    <ul className="space-y-1.5 text-sm text-slate-700">
                      {g.horarios.map((h) => (
                        <li
                          key={h.dia}
                          className="flex flex-wrap justify-between gap-x-4"
                        >
                          <span>{h.dia}</span>
                          <span className="font-medium tabular-nums">
                            {h.inicio && h.fin
                              ? `${h.inicio} – ${h.fin}`
                              : "Horario no registrado"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
              {pendientes.length > 0 && (
                <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                  <h3 className="font-semibold">Cambios pendientes</h3>
                  {pendientes.map((c) => (
                    <p key={c.id} className="mt-2">
                      {fecha(c.fecha_inicio)} · {c.grupo_origen_nombre} →{" "}
                      {c.grupo_destino_nombre} ·{" "}
                      {c.estado === "bloqueado"
                        ? "Bloqueado"
                        : c.fecha_inicio <= hoy
                          ? "Pendiente de aplicación"
                          : "Programado"}
                    </p>
                  ))}
                </div>
              )}
            </Bloque>
            <Bloque titulo="Conjuntos">
              <div className="space-y-3">
                {dto.conjuntos.map((c) => (
                  <article key={c.id} className="rounded-2xl bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/conjuntos/${c.id}` as Route}
                        className={enlace}
                      >
                        {c.codigo} · {c.modalidad}
                      </Link>
                      <span className="text-xs font-medium text-slate-500">
                        {rol(c.rol)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500">
                      {c.categoria} · {c.via === "base" ? "Base" : "Absoluto"} ·{" "}
                      {c.temporada}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">Compañeros</p>
                    <ul className="mt-1 space-y-1 text-sm text-slate-700">
                      {c.companeros.map((m) => (
                        <li key={m.id}>
                          <EnlaceFichaAlumno id={m.id}>
                            {m.nombre}
                          </EnlaceFichaAlumno>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
              {!dto.conjuntos.length && (
                <p className="text-sm text-slate-500">
                  No pertenece a ningún conjunto.
                </p>
              )}
            </Bloque>
            <Bloque titulo="Notas generales">
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                {a.notas || "No hay notas generales."}
              </p>
              <p className="mt-4 text-xs text-slate-500">
                Información vigente de la ficha. Puedes actualizarla en Editar.
              </p>
              <button
                type="button"
                onClick={() => cambiarSeccion("seguimiento")}
                className={enlace}
              >
                Ir a las observaciones del equipo →
              </button>
            </Bloque>
          </div>
          <div
            hidden={seccion !== "seguimiento"}
            role="tabpanel"
            aria-label="Seguimiento"
            className="expediente-panel space-y-5"
          >
            <ObservacionesExpediente
              key={dto.observaciones
                .map((n) => `${n.id}:${n.version}`)
                .join("|")}
              alumnoId={a.id}
              notas={dto.observaciones}
              usuarioId={dto.usuarioId}
              firma={dto.firma}
            />
            {(pagina > 1 || dto.masObservaciones) && (
              <div className="flex items-center justify-between gap-4 text-sm">
                {pagina > 1 ? (
                  <Link href={url(seccion, pagina - 1)}>← Más recientes</Link>
                ) : (
                  <span />
                )}
                <span className="text-slate-500">Página {pagina}</span>
                {dto.masObservaciones ? (
                  <Link href={url(seccion, pagina + 1)}>Anteriores →</Link>
                ) : (
                  <span />
                )}
              </div>
            )}
            <Bloque titulo="Asistencia">
              <form
                method="get"
                className="mb-4 flex flex-wrap items-end gap-3"
              >
                <input type="hidden" name="seccion" value="seguimiento" />
                <input type="hidden" name="origen" value={origen} />
                <label className="text-sm font-medium">
                  Periodo
                  <input
                    type="month"
                    name="mes"
                    defaultValue={mes}
                    className="form-control mt-1 block max-w-full"
                  />
                </label>
                <button type="submit" className="secondary-action min-h-11">
                  Consultar
                </button>
              </form>
              <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["Registros", resumen.total],
                  ["Presentes", resumen.presentes],
                  ["Ausentes", resumen.ausentes],
                  ["Justificados", resumen.justificados],
                ].map(([etiqueta, numero]) => (
                  <div key={etiqueta} className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">{etiqueta}</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">
                      {numero}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-500">
                Sesiones registradas por grupo y fecha. Los días sin registro no
                cuentan como faltas; los festivos quedan fuera del resumen.
              </p>
              <ul className="space-y-3">
                {dto.asistencias.map((r) => (
                  <li
                    key={r.id}
                    className="rounded-xl border border-slate-200 p-3"
                  >
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span className="font-medium">
                        {fecha(r.fecha)} · {r.grupo}
                      </span>
                      <span className="capitalize text-slate-600">
                        {r.estado}
                      </span>
                    </div>
                    {r.observaciones && (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-500">
                        {r.observaciones}
                      </p>
                    )}
                    {r.festivo && (
                      <p className="mt-1 text-xs text-amber-800">
                        Registro en festivo: {r.festivo}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {!dto.asistencias.length && (
                <p className="text-sm text-slate-500">
                  No hay asistencias registradas en este periodo.
                </p>
              )}
            </Bloque>
          </div>
          <div
            hidden={seccion !== "historial"}
            role="tabpanel"
            aria-label="Historial"
            className="expediente-panel space-y-5"
          >
            <Bloque titulo="Cambios de grupo y horario">
              <ul className="space-y-3">
                {dto.cambios.map((c) => (
                  <li key={c.id} className="rounded-xl bg-slate-50 p-4">
                    <p className="text-sm font-semibold">
                      {c.grupo_origen_nombre} → {c.grupo_destino_nombre}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {fecha(c.fecha_inicio)} ·{" "}
                      {c.estado === "pendiente" && c.fecha_inicio <= hoy
                        ? "Pendiente de aplicación"
                        : c.estado}
                    </p>
                  </li>
                ))}
              </ul>
              {!dto.cambios.length && (
                <p className="text-sm text-slate-500">
                  No hay cambios programados o aplicados registrados.
                </p>
              )}
            </Bloque>
            <Bloque titulo="Actividad del expediente">
              <p className="mb-4 text-xs leading-relaxed text-slate-500">
                Eventos registrados desde la puesta en marcha del expediente.
                Los cambios anteriores solo aparecen cuando existe un registro
                que los acredita.
              </p>
              <ul className="space-y-4">
                {dto.eventos.map((e) => (
                  <li key={e.id} className="border-l-2 border-emerald-200 pl-4">
                    <p className="text-sm font-medium text-slate-800">
                      {detalleEvento(e)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {fecha(e.created_at, true)} · {e.actor_nombre}
                    </p>
                  </li>
                ))}
              </ul>
              {!dto.eventos.length && (
                <p className="text-sm text-slate-500">
                  Todavía no se han registrado eventos nuevos.
                </p>
              )}
              <div className="mt-4 flex justify-between gap-3 text-sm">
                {pagina > 1 && (
                  <Link href={url(seccion, pagina - 1)} className={enlace}>
                    ← Más recientes
                  </Link>
                )}
                {dto.masEventos && (
                  <Link href={url(seccion, pagina + 1)} className={enlace}>
                    Anteriores →
                  </Link>
                )}
              </div>
            </Bloque>
          </div>
        </div>
      </div>
    </div>
  );
}
