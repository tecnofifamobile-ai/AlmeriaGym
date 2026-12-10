"use client";
import {useAcceso} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';
import {Puede} from '@/components/auth/PermisosProvider';


import { SettingsSwitch } from "@/components/ui/SettingsSwitch";

import { useState, useTransition, type FormEvent } from "react";
import { guardarEdicionAsignacion, eliminarAsignacion } from "../actions";
import { IconButton } from "@/components/ui/IconButton";
import { ModalAnimado } from "@/components/ui/ModalAnimado";
import { SelectorHorarioDias, type Horarios } from "@/components/ui/SelectorHorarioDias";
import type { CambioHorarioGuardado, GrupoDestinoHorario } from "@/lib/grupos/cambiosHorario";

type Props = {
  id: string; grupoId: string; gimnastaNombre: string; horariosActuales: Horarios;
  noAsisteOctubre: boolean; observacionesActuales: Record<string, string>;
  destinos: GrupoDestinoHorario[]; cambioPendiente?: CambioHorarioGuardado; hoy: string;
};

export function BotonConfiguracionAsignacion({ id, grupoId, gimnastaNombre, horariosActuales, noAsisteOctubre, observacionesActuales, destinos, cambioPendiente, hoy }: Props) {
  const acceso=useAcceso();
  const puedeHorario=puede(acceso,'grupos.horarios');
  const puedeCobro=puede(acceso,'cobros.editar');
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [editando, setEditando] = useState(false);
  const [seleccionado, setSeleccionado] = useState(noAsisteOctubre);
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [observaciones, setObservaciones] = useState(observacionesActuales);
  const [programar, setProgramar] = useState(Boolean(cambioPendiente));
  const [destinoId, setDestinoId] = useState(cambioPendiente?.grupo_destino_id || grupoId);
  const [fecha, setFecha] = useState(cambioPendiente?.fecha_inicio || hoy);
  const [destinoModificado, setDestinoModificado] = useState(false);
  const destino = destinos.find(grupo => grupo.id === destinoId);
  const horarioInicial = destinoModificado ? destino?.horarios || {} : cambioPendiente?.horario_nuevo || horariosActuales;
  const abrir = () => {
    setSeleccionado(noAsisteOctubre); setObservaciones(observacionesActuales); setMes(hoy.slice(0, 7));
    setProgramar(Boolean(cambioPendiente)); setDestinoId(cambioPendiente?.grupo_destino_id || grupoId);
    setFecha(cambioPendiente?.fecha_inicio || hoy); setDestinoModificado(false); setError(""); setEditando(true);
  };
  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if(!puedeCobro) {formData.set('observacion',observacionesActuales[mes] || '');if(noAsisteOctubre) formData.set('no_asiste','on');else formData.delete('no_asiste');}
    if(!puedeHorario) formData.delete('programar_cambio');
    setError("");
    startTransition(async () => {
      try {
        const resultado = await guardarEdicionAsignacion(id, grupoId, formData);
        if (resultado.error) setError(resultado.error);
        else setEditando(false);
      }
      catch { setError("No se pudo confirmar el guardado. Los datos del formulario se conservan; comprueba la conexión antes de reintentarlo."); }
    });
  };
  const retirar = () => {
    if (!confirm(`¿Quieres retirar a ${gimnastaNombre} de este grupo? Su historial de asistencia se conservará.`)) return;
    setError("");
    startTransition(async () => {
      try { await eliminarAsignacion(id, grupoId); setEditando(false); }
      catch { setError("No se pudo retirar al gimnasta."); }
    });
  };
  const campo = "form-control min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500";
  return <>
    <IconButton icon="edit" label={`Editar matrícula de ${gimnastaNombre}`} onClick={abrir} disabled={isPending} aria-haspopup="dialog" />
    <ModalAnimado abierto={editando} onCerrar={() => { if (!isPending) setEditando(false); }} etiqueta={`Editar matrícula de ${gimnastaNombre}`} tamano={programar ? "lg" : "md"}>
      <form onSubmit={guardar}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
          <div className="min-w-0"><p className="mb-1 text-xs text-slate-500">Editar matrícula</p><h2 className="text-lg font-semibold text-slate-900">{gimnastaNombre}</h2></div>
          <IconButton icon="close" label="Cerrar" disabled={isPending} onClick={() => setEditando(false)} />
        </div>
        <fieldset disabled={isPending} className="min-w-0 space-y-4 p-5">
          <section className="form-section space-y-3" aria-label="Cobros">
            <h3 className="text-sm font-semibold text-slate-900">Cobros</h3>
            <SettingsSwitch name="no_asiste" disabled={!puedeCobro} checked={seleccionado} onChange={e => setSeleccionado(e.target.checked)} label="No asistirá en octubre" description="Octubre de 2026 · Aparecerá con * en el control de septiembre." />
          </section>
          <section className="form-section space-y-3" aria-label="Observaciones del control de cobros">
            <label htmlFor={`obs-${id}`} className="block text-sm font-semibold text-slate-900">Observaciones para el Excel</label>
            <label className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-2 text-sm text-slate-600 sm:max-w-xs">Mes<input aria-label="Mes de las observaciones" type="month" name="mes_observacion" value={mes} onChange={e => setMes(e.target.value)} required className={campo} /></label>
            <textarea id={`obs-${id}`} name="observacion" readOnly={!puedeCobro} value={observaciones[mes] || ""} onChange={e => setObservaciones(prev => ({ ...prev, [mes]: e.target.value }))} maxLength={8000} rows={3} placeholder="Añade una observación si es necesario…" className={`${campo} resize-y`} />
            <p className="text-xs leading-relaxed text-slate-500">Se añadirá a las observaciones del mes seleccionado.</p>
          </section>
          <section className="form-section space-y-4">
            <SettingsSwitch name="programar_cambio" disabled={!puedeHorario} checked={puedeHorario && programar} onChange={e => setProgramar(e.target.checked)} label="Cambiar horario o grupo" description="Programa el cambio a partir de una fecha." />
            {cambioPendiente?.ultimo_error ? <p role="alert" className="text-sm text-amber-700">{cambioPendiente.ultimo_error}. Revisa el destino y guarda de nuevo.</p> : null}
            {puedeHorario && programar ? <div className="space-y-4 rounded-2xl border border-emerald-100 bg-emerald-50/30 p-4">
              <div className="form-fields grid gap-4 sm:grid-cols-2">
                <label className="space-y-2 text-sm text-slate-700"><span className="block">Fecha de inicio</span><input name="fecha_inicio" type="date" value={fecha} onChange={e => setFecha(e.target.value)} required className={campo} /></label>
                <label className="space-y-2 text-sm text-slate-700"><span className="block">Grupo de destino</span><select name="grupo_destino_id" value={destinoId} onChange={e => { setDestinoId(e.target.value); setDestinoModificado(true); }} required className={campo}>{destinos.map(grupo => <option key={grupo.id} value={grupo.id}>{grupo.nombre}{grupo.id === grupoId ? " (actual)" : ""}</option>)}</select></label>
              </div>
              <p className="text-xs leading-relaxed text-slate-500">El horario actual se mantiene hasta esa fecha. El cambio quedará reflejado en las observaciones del mes correspondiente.</p>
              <input type="hidden" name="modo_horario" value="personalizado" />
              <SelectorHorarioDias key={`${destinoId}-${destinoModificado}`} diasDisponibles={destino?.dias} diasDefecto={Object.keys(horarioInicial)} horariosDefecto={horarioInicial} />
            </div> : cambioPendiente ? <p className="text-xs text-slate-500">{puedeHorario?'Al guardar se cancelará el cambio pendiente.':'El cambio de horario pendiente se conserva.'}</p> : null}
          </section>
        </fieldset>
        <div className="sticky bottom-0 space-y-3 border-t border-slate-100 bg-white p-5">
          {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
          <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-between">
            <button type="submit" disabled={isPending} className="primary-action disabled:opacity-50 sm:min-w-32">{isPending ? "Guardando…" : "Guardar"}</button>
            <Puede permiso="grupos.matriculas"><button type="button" onClick={retirar} disabled={isPending} className="min-h-11 rounded-xl border border-red-100 px-4 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">Retirar del grupo</button></Puede>
          </div>
        </div>
      </form>
    </ModalAnimado>
  </>;
}
