"use client";

import { useState } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import type { VerificationApproval, VerificationJob, VerificationPlan } from '@/lib/whatsapp/panel-types';
import { reviewTiming } from '@/lib/whatsapp/review-state';

export function VerificationReview({plan,title,paused,sending,now,names,onClose,onApply,onRefresh,canApply=true}: {
  plan?:VerificationPlan;title:string;paused:boolean;sending:boolean;now:number;
  names:Map<string,string>;onClose:()=>void;onApply:(approval:VerificationApproval)=>void;onRefresh:()=>void;
  canApply?:boolean;
}) {
  const [removals,setRemovals]=useState<string[]>([]);
  const [additions,setAdditions]=useState<string[]>([]);
  const [confirmed,setConfirmed]=useState(false);
  const [confirmedAdditions,setConfirmedAdditions]=useState(false);
  const {loading,expired,stale,remainingMinutes}=reviewTiming(plan,now);
  const blocked=!canApply || paused || expired || stale || Boolean(plan?.block) || plan?.status!=='preview';
  const limit=plan?.removalLimit || 0;
  const toggle=(phone:string,kind:'add'|'remove')=>{
    if(kind==='remove') {setRemovals(old=>old.includes(phone)?old.filter(p=>p!==phone):[...old,phone]);setConfirmed(false);}
    else {setAdditions(old=>old.includes(phone)?old.filter(p=>p!==phone):[...old,phone]);setConfirmedAdditions(false);}
  };
  const manual=(plan?.additions || []).filter(j=>j.manual);
  const automatic=(plan?.additions || []).filter(j=>!j.manual);
  // A live poll may remove an already-present contact from the displayed proposal.
  const selectedAdditions=additions.filter(p=>manual.some(j=>j.phone===p && !j.blocked));
  const rows=(jobs:VerificationJob[],kind:'add'|'remove')=>jobs.map(job=>{
    const checked=(kind==='remove'?removals:additions).includes(job.phone);
    return <div key={job.phone} className="flex items-start gap-3 border-t border-slate-100 py-3">
      {kind==='remove' || job.manual ? <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-emerald-700" aria-label={`${kind==='remove'?'Retirar':'Reincorporar'} +${job.phone}`} checked={checked}
        disabled={sending || blocked || Boolean(job.blocked) || !checked && removals.length+additions.length>=3 || kind==='remove' && (Boolean(plan?.removalBlock) || !checked && removals.length>=limit)} onChange={()=>toggle(job.phone,kind)} /> : null}
      <div className="min-w-0 space-y-1 text-sm">
        <a href={`https://wa.me/${job.phone}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-800 underline decoration-emerald-200 underline-offset-4">+{job.phone}</a>
        <p className="font-medium text-slate-800">{names.get(job.phone) || 'Sin ficha relacionada'}</p>
        <p className="text-xs leading-relaxed text-slate-500">{kind==='add' ? job.reason?.includes('403') ? 'Alta rechazada: se tramitará una única invitación con el enlace del grupo.' : job.reason || 'Incorporación gestionada automáticamente; no requiere selección en esta revisión.' : job.reason}</p>
      </div>
    </div>;
  });
  return <>
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5"><div><p className="text-xs font-medium text-emerald-700">{title}</p><h2 className="mt-1 text-xl font-semibold">Revisar cambios</h2></div><IconButton icon="close" label="Cerrar revisión" onClick={onClose}/></div>
    <div className="space-y-5 p-5">
      <p className="text-sm leading-relaxed text-slate-600">Selecciona y confirma las reincorporaciones o retiradas que hayas revisado. Quien salió del WhatsApp necesita tu autorización para volver. Las altas nuevas continúan automáticamente.</p>
      {paused ? <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Modo de revisión: altas, bajas e invitaciones pausadas. Puedes consultar los datos guardados, pero no aplicar cambios.</p> : null}
      {!canApply?<p className="text-sm text-slate-500">Tu perfil permite consultar la propuesta, pero no confirmar cambios en WhatsApp.</p>:null}
      {plan ? <>
        <div className="space-y-1 text-xs text-slate-500"><p>{loading?'Última lectura guardada':'Lectura comprobada en WhatsApp'}: {plan.readingAt ? new Date(plan.readingAt).toLocaleString('es-ES',{timeZone:'Europe/Madrid'}):'Sin fecha'}</p>
          {!loading ? <p>Propuesta generada: {new Date(plan.requestedAt).toLocaleString('es-ES',{timeZone:'Europe/Madrid'})}{remainingMinutes!==undefined ? expired?' · Caducada':` · Caduca en ${remainingMinutes} min` : ''}</p>:null}
        </div>
        {plan.block || expired || stale ? <p role={loading?'status':'alert'} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{expired?'Esta propuesta ha caducado. Pulsa «Actualizar propuesta» para comprobar de nuevo.':stale?'Esta lectura es antigua. Pulsa «Actualizar propuesta» antes de seleccionar retiradas.':plan.block}</p>:null}
        {manual.length ? <section><h3 className="font-semibold text-slate-900">Reincorporar · {manual.length}</h3><p className="mt-1 text-xs text-slate-500">Contactos matriculados aquí que requieren autorización para volver al WhatsApp. Máximo tres cambios por revisión.</p>{rows(manual,'add')}</section>:null}
        <section><h3 className="font-semibold text-slate-900">Altas automáticas · {automatic.length}</h3>{rows(automatic,'add')}{!automatic.length?<p className="mt-2 text-sm text-slate-500">No hay altas automáticas pendientes en esta lectura.</p>:null}</section>
        <section><h3 className="font-semibold text-slate-900">Retirar · {plan.jobs.length}</h3><p className="mt-1 text-xs leading-relaxed text-slate-500">Un número sin ficha puede ser el otro progenitor. No lo retires sin identificarlo. Límite por revisión: {limit}.</p>
          {plan.removalBlock?<p className="my-2 text-sm text-amber-800">{plan.removalBlock}</p>:null}{rows(plan.jobs,'remove')}{!plan.jobs.length?<p className="mt-2 text-sm text-slate-500">No hay retiradas habilitadas.</p>:null}</section>
        <details className="rounded-xl border border-slate-100 p-3"><summary className="cursor-pointer text-sm font-medium">Contactos conservados · {plan.preserved?.length || 0}</summary><ul className="mt-3 space-y-3">{plan.preserved?.map(p=><li key={p.phone} className="text-sm"><a href={`https://wa.me/${p.phone}`} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-800">+{p.phone}</a><p>{names.get(p.phone)}</p><p className="text-xs text-slate-500">{p.reason}</p></li>)}</ul></details>
        <p className="text-xs leading-relaxed text-slate-500">Solo se autoriza tu selección. Si cambian una ficha, los participantes, una salida o los permisos, hay que verificar de nuevo.</p>
        {selectedAdditions.length ? <label className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"><input className="mt-1 h-5 w-5 shrink-0 accent-emerald-700" type="checkbox" checked={confirmedAdditions} onChange={e=>setConfirmedAdditions(e.target.checked)} disabled={blocked || sending}/>He comprobado que los contactos seleccionados deben volver a este WhatsApp y confirmo que puedo añadirlos.</label>:null}
        {removals.length ? <label className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"><input className="mt-1 h-5 w-5 shrink-0 accent-rose-700" type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={blocked || sending}/>He identificado los {removals.length} números seleccionados para retirar y confirmo que no corresponden a tutores que deban permanecer.</label>:null}
      </>:<p role="status" className="text-sm text-slate-500">Preparando la propuesta con los datos disponibles…</p>}
    </div>
    <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 p-5"><button type="button" className="secondary-action" onClick={onClose}>Cerrar</button><button type="button" className="secondary-action" disabled={sending} onClick={onRefresh}>{sending?'Comprobando…':'Actualizar propuesta'}</button><button type="button" className="primary-action" disabled={!plan?.fingerprint || sending || blocked || !removals.length && !selectedAdditions.length || Boolean(removals.length && !confirmed) || Boolean(selectedAdditions.length && !confirmedAdditions)} onClick={()=>{
      if(plan?.fingerprint) onApply({planId:plan.id,fingerprint:plan.fingerprint,additions:selectedAdditions,removals,confirmRemovals:confirmed,confirmAdditions:confirmedAdditions});
    }}>{sending?'Solicitando…':'Confirmar selección'}</button></div>
  </>;
}
