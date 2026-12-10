"use client";
import {useAcceso} from '@/components/auth/PermisosProvider';
import {puede} from '@/lib/autorizacion/permisos';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { PageHeader } from '@/components/ui/PageHeader';
import { AppIcon } from '@/components/ui/AppIcon';
import { IconButton } from '@/components/ui/IconButton';
import { MetricCard } from '@/components/ui/MetricCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ModalAnimado } from '@/components/ui/ModalAnimado';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { GlassInputGroup } from '@/components/ui/input-group-glass';
import { VerificationReview } from './VerificationReview';
import { cachedPreview } from '@/lib/whatsapp/cached-preview';
import { currentAdditions } from '@/lib/whatsapp/review-state';
import { WHATSAPP_CATEGORIES, type PanelSnapshot, type PanelProfile, type PanelContact, type WhatsAppCategory, type VerificationApproval } from '@/lib/whatsapp/panel-types';

const FILTERS = [{value:'todos',label:'Todos'},{value:'presentes',label:'Presentes'},{value:'faltan',label:'Faltan'},{value:'extras',label:'Extras'},{value:'protegidos',label:'Protegidos'}] as const;
type Filter = typeof FILTERS[number]['value'];
const GROUP_BUTTON_LABELS: Record<WhatsAppCategory,string> = {
  'escuela-mj':'Escuela M&J', 'escuela-lx':'Escuela L&X', 'escuela-v':'Escuela V', temporada:'Club',
};
const pendingReason = (reason: string) => reason.includes('(403)')
  ? 'WhatsApp rechazó el alta (403). Se tramitará una única invitación con el enlace del grupo, sin repetir el intento de alta.'
  : reason;
const time = (value?: string | null) => value ? new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'}).format(new Date(value)) : 'pendiente';
const phoneLabel = (phone: string) => /^34\d{9}$/.test(phone) ? '+34 '+phone.slice(2,5)+' '+phone.slice(5,8)+' '+phone.slice(8) : '+'+phone;
const initialLetters = (name: string) => name.split(' ').filter(Boolean).slice(0,2).map(p=>p[0]).join('');

function Person({profile,contact}: {profile?: PanelProfile;contact:PanelContact}) {
  const name = profile?.nombre || contact.referencia?.split(' — ')[0] || 'Sin identificar en AcroStella';
  const assignments = profile?.asignaciones || contact.asignaciones;
  return <div className="flex min-w-0 items-start gap-3">
    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-sm font-medium text-slate-500">
      {initialLetters(name)}
      {profile?.foto ? <Image unoptimized width={44} height={44} src={profile.foto} alt={name} loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full rounded-full object-cover" onLoad={event=>{event.currentTarget.hidden=false;}} onError={event=>{event.currentTarget.hidden=true;}} /> : null}
    </span>
    <div className="min-w-0 flex-1">
      <p className="break-words font-semibold text-slate-900">{name}</p>
      {contact.comun ? <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{contact.referencia?.split(' — ')[1] || 'Equipo del club'}</p> : assignments.length ? assignments.map((a,index)=><p key={index} className="mt-0.5 text-xs leading-relaxed text-slate-500"><span className="font-medium text-slate-600">{a.grupo}</span> · {a.horario.map(h=>`${h.dia} ${h.inicio}–${h.fin}`).join(', ')}</p>) : <p className="mt-0.5 text-xs text-slate-500">Sin matrícula actual relacionada</p>}
      {profile?.activo === false ? <p className="mt-1 text-xs text-amber-700">Gimnasta inactivo</p> : null}
    </div>
  </div>;
}

export function WhatsAppPanel({initial}: {initial:PanelSnapshot}) {
  const acceso=useAcceso();
  const [snapshot,setSnapshot] = useState(initial);
  const [category,setCategory] = useState<WhatsAppCategory>('escuela-mj');
  const [filter,setFilter] = useState<Filter>('todos');
  const [search,setSearch] = useState('');
  const [settings,setSettings] = useState(false);
  const [reviewOpen,setReviewOpen] = useState(false);
  const [reviewId,setReviewId] = useState<string | null>(null);
  const [reviewStartedAt,setReviewStartedAt] = useState(0);
  const [sending,setSending] = useState(false);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [now,setNow] = useState(()=>Date.now());

  const load = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch('/api/whatsapp/panel',{cache:'no-store',signal});
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'No se pudo actualizar el panel.');
    setSnapshot(data); setNow(Date.now()); setError('');
  },[]);
  useEffect(()=>{
    const controller = new AbortController();
    const update = () => {
      setNow(Date.now());
      if (!document.hidden) load(controller.signal).catch(e=>{if(e.name!=='AbortError') setError('No se pudo actualizar. Se conserva la última lectura.');});
    };
    const interval = setInterval(update,15000);
    document.addEventListener('visibilitychange',update);
    return ()=>{controller.abort();clearInterval(interval);document.removeEventListener('visibilitychange',update);};
  },[load]);
  const reviewReady=Boolean(snapshot.status.verifications?.some(v=>v.id===reviewId));
  useEffect(()=>{
    if(!reviewOpen || reviewReady) return;
    const controller=new AbortController();
    const timer=setInterval(()=>{
      if(Date.now()-reviewStartedAt<60000 && !document.hidden) load(controller.signal).catch(()=>{});
    },2000);
    return ()=>{clearInterval(timer);controller.abort();};
  },[load,reviewOpen,reviewReady,reviewStartedAt]);
  async function request(action:'refresh'|'connect'|'preview'|'apply',payload?:VerificationApproval) {
    setSending(true);setError('');setNotice('');
    if(action==='preview') {setReviewId(null);setReviewStartedAt(Date.now());setReviewOpen(true);}
    try {
      const response = await fetch('/api/whatsapp/panel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(['preview','apply'].includes(action)?{category}:{}),...(payload?{payload}:{})})});
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'No se pudo enviar la solicitud.');
      if(action==='preview') {setReviewId(data.id || null);setReviewOpen(true);}
      if(action==='apply') setReviewOpen(false);
      setNotice(action==='preview' ? 'Preparando una propuesta. No se ha aplicado ningún cambio.' : action==='apply' ? 'Selección enviada. El servicio volverá a validar cada cambio antes de aplicarlo.' : action==='refresh' ? 'Actualización de datos solicitada.' : 'Vinculación solicitada.');
      await load();
    } catch(e) {setError(e instanceof Error ? e.message : 'No se pudo completar la solicitud.');}
    finally {setSending(false);}
  }

  const status = snapshot.status;
  const live = Boolean(snapshot.heartbeat && now-new Date(snapshot.heartbeat).getTime()<120000);
  const connected = live && status.connected;
  const report = snapshot.reports[category];
  const profilesByPhone = useMemo(()=>{
    const map = new Map<string,PanelProfile[]>();
    for (const profile of snapshot.profiles) for (const phone of new Set([profile.telefono,profile.telefonoSecundario].filter((p):p is string=>Boolean(p)))) map.set(phone,[...(map.get(phone)||[]),profile]);
    return map;
  },[snapshot.profiles]);
  const contacts = useMemo(()=>{
    if (!report) return [];
    const rows = filter==='todos' ? [...report.presentes.map(c=>({...c,state:'Presente'})),...report.extras.map(c=>({...c,state:'Extra'})),...(report.faltan||[]).map(c=>({...c,state:'Falta'}))]
      : filter==='protegidos' ? report.protegidos.map(c=>({...c,state:c.presente ? 'Presente':'Falta'}))
      : (report[filter] || []).map(c=>({...c,state:filter==='faltan'?'Falta':filter==='extras'?'Extra':'Presente'}));
    const term = search.toLocaleLowerCase('es').trim();
    return rows.filter(c=>(filter==='protegidos' || !c.comun) && (!term || [c.telefono,phoneLabel(c.telefono),c.referencia,...(profilesByPhone.get(c.telefono)||[]).map(p=>p.nombre),...c.asignaciones.map(a=>a.grupo)].join(' ').toLocaleLowerCase('es').includes(term)))
      .sort((a,b)=>(profilesByPhone.get(a.telefono)?.[0]?.nombre||a.referencia||a.telefono).localeCompare(profilesByPhone.get(b.telefono)?.[0]?.nombre||b.referencia||b.telefono,'es'));
  },[report,filter,search,profilesByPhone]);
  const protectedPhones = new Set(report?.protegidos.map(contact => contact.telefono));
  const groupPending = status.pending.filter(job => job.key.startsWith(category+':') && !protectedPhones.has(job.key.split(':')[1]));
  const groupResults = status.results.filter(result => result.key.startsWith(category+':') && !protectedPhones.has(result.key.split(':')[1]));
  const qr = live && status.qrAt && now-new Date(status.qrAt).getTime()<60000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(status.qr || '') ? status.qr : null;
  const permission = (id: WhatsAppCategory) => {
    const checked = status.permissions?.[id];
    return connected && checked && checked.target === status.targets[id] && now-Date.parse(checked.checkedAt)<360000 ? checked.admin : null;
  };
  const permissionLabel = (id: WhatsAppCategory) => !status.targets[id] ? 'Sin vincular' : permission(id) === true ? 'Administrador confirmado' : permission(id) === false ? 'Sin permisos de administrador' : 'Permisos por comprobar';
  const groupActive = !status.inspectionOnly && connected && status.enabled && permission(category) === true;
  const verification = status.verifications?.filter(v=>v.category===category).at(-1);
  const verifying = verification?.status==='pendiente' || snapshot.commands.some(c=>['preview','apply'].includes(c.action) && c.category===category && ['pending','processing'].includes(c.status));
  const reviewPlan = status.verifications?.find(v=>v.id===reviewId && v.category===category);
  const displayedPlan=reviewPlan || cachedPreview(snapshot,category);
  const reviewNames = new Map([...profilesByPhone].map(([phone,profiles])=>[phone,profiles.map(p=>p.nombre).join(', ')]));
  const latestCommand=snapshot.commands.find(c=>c.category===category);

  return <div className="animate-panel-in space-y-5 sm:space-y-6">
    <PageHeader eyebrow="Grupos" title="WhatsApp" description="Participantes, teléfonos y horarios del club." icon="groups" backHref="/grupos" actions={<div className="flex items-center gap-2">
      <span className={`rounded-full px-3 py-1.5 text-xs font-medium ${connected?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-800'}`}>{connected?'WhatsApp conectado':!live?'Última lectura guardada':'WhatsApp desconectado'}</span>
      <IconButton icon="settings" label="Ajustes de WhatsApp" onClick={()=>setSettings(true)} />
    </div>} />

    <nav aria-label="Grupos de WhatsApp" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {(Object.entries(WHATSAPP_CATEGORIES) as [WhatsAppCategory,string][]).map(([id])=><button type="button" key={id} aria-pressed={id===category} onClick={()=>{setCategory(id);setFilter('todos');setSearch('');}} className={`glass-tile min-h-16 rounded-2xl border px-4 py-3 text-left text-sm transition-colors ${category===id?'text-emerald-900':'text-slate-600'}`}>
        <span className="block font-semibold">{GROUP_BUTTON_LABELS[id]}</span><span className="mt-1 block text-xs font-normal opacity-80">{permissionLabel(id)}</span>
      </button>)}
    </nav>

    <div key={category} className="animate-panel-in space-y-5 sm:space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h2 className="sr-only">{WHATSAPP_CATEGORIES[category]}</h2>
        <p className="text-xs leading-relaxed text-slate-500">{groupActive?'Altas automáticas activas':`Altas pausadas · ${permissionLabel(category)}`} · Lectura {time(report?.whatsappAt || report?.fecha)}</p>
      </div>
      <div className="flex gap-2"><button type="button" className="secondary-action" disabled={!puede(acceso,'whatsapp.verificar') || sending || !live || status.safetyVersion!==3 || verifying || !status.targets[category]} onClick={()=>request('preview')}><AppIcon name="check" className="h-4 w-4" />{verifying?'Preparando…':sending?'Solicitando…':'Verificar'}</button></div>
    </div>
    <p className="text-sm leading-relaxed text-slate-600">Quien sale del WhatsApp no vuelve automáticamente. Si sigue matriculado aquí, aparece en Faltan y puedes seleccionar su reincorporación en Verificar. Los traslados respetan el grupo de destino. Eliminar una ficha o retirar su matrícula tramita la baja si no comparte el teléfono con otra matrícula; marcar inactivo conserva los contactos.</p>
    {status.inspectionOnly ? <p role="status" className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm text-amber-900">Modo de revisión seguro. Todas las altas, bajas e invitaciones están pausadas; los participantes proceden de la última lectura guardada.</p>:null}
    {!status.inspectionOnly && status.invitationsEnabled===false ? <p role="status" className="rounded-xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-900">Las altas automáticas siguen activas. Las invitaciones por 403 están preparadas y pausadas hasta aprobar la prueba.</p>:null}
    {verification ? <p role="status" className="text-xs text-slate-600">{verification.status==='pendiente'?'Verificación en curso':'Última verificación'} · {verification.jobs.filter(j=>j.status==='retirado').length} retirados · {verification.jobs.filter(j=>['pendiente','intentando'].includes(j.status)).length} pendientes · {verification.jobs.filter(j=>j.status==='revisar').length} para revisar{verification.reason ? ` · ${verification.reason}` : ''}</p> : null}
    {latestCommand?.status==='error' ? <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{latestCommand.error}</p>:null}
    {error ? <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : notice ? <p role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
    {!live || report?.stale ? <p className="text-sm text-amber-800">Se muestra la última lectura guardada. Se actualizará al recuperar la conexión.</p> : null}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricCard label="En WhatsApp" value={report ? report.total-report.protegidos.filter(c=>c.presente).length : '—'} />
      <MetricCard label="Coinciden" value={report?.presentes.filter(c=>!c.comun).length ?? '—'} tone="text-emerald-700" />
      <MetricCard label="Faltan" value={report?.faltan?.filter(c=>!c.comun).length ?? '—'} tone="text-amber-700" />
      <MetricCard label="Extras" value={report?.extras.length ?? '—'} tone="text-slate-700" />
    </div>

    <section className="surface-card overflow-hidden" aria-label="Participantes del grupo">
      <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div className="min-w-0 max-w-full"><SegmentedControl value={filter} options={FILTERS} onChange={setFilter} size="sm" ariaLabel="Filtrar participantes" /></div>
          <GlassInputGroup label="Buscar teléfono o gimnasta" icon="search" containerClassName="min-w-0 flex-1 basis-60" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Teléfono o gimnasta…" />
        </div>
        <p className="text-xs text-slate-500">{contacts.length} contactos · {report?.complete?'Lectura completa':report?'Lectura incompleta':'Lectura pendiente'}</p>
      </div>
      {!report ? <EmptyState icon="groups" title="Lectura pendiente" description="Los participantes aparecerán cuando el servicio termine de consultar este grupo." />
        : !report.complete && filter==='faltan' ? <EmptyState icon="alert" title="Faltantes sin verificar" description="Hay participantes cuyo teléfono no se ha podido resolver. No se declaran faltantes hasta completar la lectura." />
        : !contacts.length ? <EmptyState icon="check" title="Sin contactos en esta sección" description={search?'No hay coincidencias con tu búsqueda.':'Este grupo no tiene contactos con este estado.'} />
        : <div className="divide-y divide-slate-100">{contacts.map(contact=>{
          const people = contact.comun ? [] : profilesByPhone.get(contact.telefono)||[];
          const job = status.pending.find(j=>j.key===category+':'+contact.telefono);
          const caption = contact.state==='Extra' && contact.retiradaBloqueada ? contact.retiradaBloqueada : contact.state==='Extra' && contact.otroGrupo ? 'Extra · otro grupo' : contact.state==='Falta' && contact.reincorporacionManual ? 'Falta · reincorporación manual' : contact.state==='Falta' && contact.altaAutomatica===false ? 'Secundario · alta manual' : contact.state==='Falta' && !report.complete ? 'Sin verificar' : contact.state==='Falta' && job ? job.status==='revisar'?'Revisar':status.inspectionOnly?'Pausado':permission(category)!==true?'Permisos por comprobar':'En cola' : contact.comun?'Protegido':contact.state;
          return <article key={contact.telefono} className="data-row grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-5">
            <div className="min-w-0 space-y-3">{people.length ? people.map(profile=><Person key={profile.id} profile={profile} contact={contact} />) : <Person contact={contact} />}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:pl-14"><a href={`https://wa.me/${contact.telefono}`} target="_blank" rel="noopener noreferrer" aria-label={`Abrir WhatsApp de ${phoneLabel(contact.telefono)}`} className="text-sm font-medium text-slate-700 hover:text-emerald-700">{phoneLabel(contact.telefono)}</a><span className="text-xs text-slate-400">{contact.comun?'Equipo del club':people.length||contact.asignaciones.length?'Tutor o contacto registrado':'Contacto de WhatsApp'}</span></div>
              {job?.reason && contact.state==='Falta' ? <p className="sm:pl-14 text-xs leading-relaxed text-amber-800">{pendingReason(job.reason)}</p> : null}
            </div>
            <span className={`w-fit self-start rounded-full px-2.5 py-1 text-xs font-medium sm:ml-0 ${contact.comun?'bg-sky-50 text-sky-700':contact.state==='Falta'?'bg-amber-50 text-amber-800':contact.state==='Extra'?'bg-rose-50 text-rose-700':'bg-emerald-50 text-emerald-700'}`}>{caption}</span>
          </article>;
        })}</div>}
      <p className="border-t border-slate-100 px-4 py-3 text-xs leading-relaxed text-slate-500 sm:px-5">El teléfono puede ser del tutor o del gimnasta. Un extra no significa que deba retirarse: puede ser otro progenitor sin registrar. Las retiradas requieren selección y confirmación individual.</p>
    </section>

    <details className="surface-card p-4 sm:p-5"><summary className="cursor-pointer text-sm font-semibold text-slate-800">Actividad y pendientes</summary>
      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        {status.departures?.some(d=>d.category===category) ? <div><h3 className="text-sm font-medium text-slate-700">Bajas desde la plataforma</h3><ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-500">{status.departures.filter(d=>d.category===category && d.phone && !protectedPhones.has(d.phone)).map(d=><li key={d.id}><a href={`https://wa.me/${d.phone}`} target="_blank" rel="noopener noreferrer" className="text-emerald-800">{phoneLabel(d.phone!)}</a> · {d.reason} · {time(d.date)}</li>)}</ul></div>:null}
        <div><h3 className="text-sm font-medium text-slate-700">Pendientes de este grupo</h3><ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-500">{groupPending.map(j=><li key={j.key}>{phoneLabel(j.key.split(':')[1])} · {j.reason ? pendingReason(j.reason) : (!status.mappings[category]?'Pendiente de permisos de administrador':'En cola')}</li>)}{!groupPending.length ? <li>No hay incorporaciones pendientes.</li> : null}</ul></div>
        <div><h3 className="text-sm font-medium text-slate-700">Últimas incorporaciones confirmadas</h3><ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-500">{groupResults.slice(0,10).map(r=><li key={r.key+r.date}>{profilesByPhone.get(r.key.split(':')[1])?.map(p=>p.nombre).join(', ') || phoneLabel(r.key.split(':')[1])} · {time(r.date)}</li>)}{!groupResults.length ? <li>No hay incorporaciones confirmadas todavía.</li> : null}</ul></div>
        {verification?.jobs.length ? <div><h3 className="text-sm font-medium text-slate-700">Retiradas de la última revisión</h3><ul className="mt-2 space-y-2 text-xs text-slate-500">{verification.jobs.map(j=><li key={j.phone}><a href={`https://wa.me/${j.phone}`} target="_blank" rel="noopener noreferrer" className="text-emerald-800">{phoneLabel(j.phone)}</a> · {j.status==='retirado'?'Retirado':j.reason || (j.status==='pendiente'?'En cola':'Propuesto; sin aplicar')}</li>)}</ul></div> : null}
      </div>
    </details>
    </div>

    <ModalAnimado abierto={reviewOpen} onCerrar={()=>setReviewOpen(false)} etiqueta="Revisar cambios de WhatsApp" tamano="lg">{error ? <p role="alert" className="p-5 text-sm text-rose-800">{error}</p>:null}{snapshot.commands.find(c=>c.id===reviewId)?.status==='error' ? <p role="alert" className="p-5 text-sm text-rose-800">{snapshot.commands.find(c=>c.id===reviewId)?.error}</p>:null}{!reviewPlan && now-reviewStartedAt>15000 ? <div className="p-5 text-sm text-amber-800">La comprobación está tardando. La lista guardada sigue disponible y no se ha autorizado ninguna retirada.<button type="button" className="secondary-action mt-2" disabled={sending} onClick={()=>request('preview')}>Volver a comprobar</button></div>:null}<VerificationReview key={displayedPlan?.id || 'loading'} plan={displayedPlan ? {...displayedPlan,additions:currentAdditions(displayedPlan,snapshot,category),preserved:displayedPlan.preserved?.filter(p=>!protectedPhones.has(p.phone))}:undefined} title={GROUP_BUTTON_LABELS[category]} paused={Boolean(status.inspectionOnly)} canApply={puede(acceso,'whatsapp.aplicar')} sending={sending || (!reviewReady && verifying)} now={now} names={reviewNames} onClose={()=>setReviewOpen(false)} onApply={payload=>request('apply',payload)} onRefresh={()=>request('preview')}/></ModalAnimado>

    <ModalAnimado abierto={settings} onCerrar={()=>setSettings(false)} etiqueta="Ajustes de WhatsApp" tamano="md">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5"><h2 className="card-title">Conexión con WhatsApp</h2><IconButton icon="close" label="Cerrar ajustes" onClick={()=>setSettings(false)} /></div>
      <div className="space-y-5 p-5">
        <div className="settings-row rounded-xl bg-slate-50 p-4"><p className="font-semibold text-slate-800">{connected?'WhatsApp conectado':!live?'Servicio sin actualización reciente':'WhatsApp desconectado'}</p><p className="mt-1 text-sm leading-relaxed text-slate-500">La conexión continúa en Google Cloud aunque cierres AcroStella o apagues el ordenador.</p><p className="mt-2 text-xs text-slate-500">Actualización automática cada cinco minutos y al guardar cambios. Último estado: {time(snapshot.heartbeat)}.</p></div>
        {status.error ? <p role="alert" className="text-sm text-amber-800">{status.error}</p> : null}
        {snapshot.commands[0]?.status==='error' ? <p role="alert" className="text-sm text-rose-700">{snapshot.commands[0].error}</p> : null}
        {!connected && !status.inspectionOnly ? <div className="space-y-3">
          <button type="button" className="primary-action w-full" disabled={!puede(acceso,'whatsapp.vincular') || sending || !live} onClick={()=>request('connect')}>{sending?'Solicitando…':'Vincular WhatsApp'}</button>
          {qr ? <div className="space-y-2 text-center"><Image unoptimized width={256} height={256} src={qr} alt="QR para vincular WhatsApp" className="mx-auto aspect-square w-64 max-w-full" /><p className="text-sm text-slate-600">En tu teléfono: WhatsApp → Dispositivos vinculados → Vincular un dispositivo.</p></div> : <p className="text-sm leading-relaxed text-slate-500">Pulsa Vincular WhatsApp para mostrar el QR. No necesitas abrir una ventana local.</p>}
        </div> : null}
        <div className="divide-y divide-slate-100">{(Object.entries(WHATSAPP_CATEGORIES) as [WhatsAppCategory,string][]).map(([id,name])=><div key={id} className="py-3"><p className="text-sm font-semibold text-slate-800">{name}</p><p className="mt-1 break-words text-xs text-slate-500">{snapshot.reports[id]?.whatsapp || 'Sin vincular'} · {permissionLabel(id)}</p><p className="mt-1 text-xs text-slate-400">Comprobado en WhatsApp: {time(status.permissions?.[id]?.checkedAt)}</p></div>)}</div>
      </div>
    </ModalAnimado>
  </div>;
}
