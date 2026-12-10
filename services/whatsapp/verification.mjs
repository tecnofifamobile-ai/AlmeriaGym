import { createHash } from 'node:crypto';
import { CONTACTOS_PROTEGIDOS } from './exportacion.ts';
import { CATEGORIES } from './sync.mjs';
import { contactScope } from './contact-scope.mjs';
import { membershipBlock, observeMembership } from './membership.mjs';

const normalizeJid = jid => typeof jid === 'string' ? jid.replace(/:\d+(?=@)/, '') : null;
const canonical = value => Array.isArray(value) ? value.map(canonical).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])) : value;
const hash = value => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
const protectedPhone = phone => CONTACTOS_PROTEGIDOS.some(c=>c.telefono===phone);
export const rosterFingerprint = roster => hash({ grupos:roster.grupos, conservados:roster.conservados, matriculas:roster.matriculas, perfiles:(roster.perfiles || []).map(({id,telefono,telefonoSecundario,activo,grupos})=>({id,telefono,telefonoSecundario,activo,grupos})), sinTelefono:roster.sinTelefono || [], sinClasificar:roster.sinClasificar, avisos:roster.avisos });
const membersFingerprint = reading => hash(reading.members.map(({phone,jid,admin})=>({phone,jid,admin:Boolean(admin)})));
const departuresFingerprint = (state,target,except) => hash({left:Object.fromEntries(Object.entries(state.membership?.[target]?.left || {}).filter(([phone])=>phone!==except)),unresolved:state.membership?.[target]?.unresolved});
export const appendVerification = (plans,plan) => [...(plans || []).filter(p=>p.id!==plan.id).slice(-19),plan];

export function isOperatorAdmin(metadata, user) {
  const identities = [user?.id, user?.lid].map(normalizeJid).filter(Boolean);
  return Boolean(metadata?.participants?.some(p => ['admin', 'superadmin'].includes(p.admin) &&
    [p.id, p.phoneNumber].map(normalizeJid).some(id => identities.includes(id))));
}

export function assertCompleteReading(reading) {
  if (!reading?.complete || reading.unresolved || !Array.isArray(reading.members) || !Array.isArray(reading.phones) ||
      reading.members.some(m=>!/^\d{8,15}$/.test(m.phone) || !/^\d+(?:@s\.whatsapp\.net|@lid)$/.test(m.jid)) ||
      new Set(reading.members.map(m=>m.phone)).size !== reading.members.length || new Set(reading.members.map(m=>m.jid)).size !== reading.members.length ||
      reading.members.length !== reading.phones.length || reading.members.some(m=>!reading.phones.includes(m.phone)) ||
      (reading.total != null && reading.total !== reading.members.length)) throw new Error('Lectura incompleta o identidades ambiguas: cambios bloqueados');
}

export function removalCandidates(roster, category, reading) {
  assertCompleteReading(reading);
  if (!CATEGORIES.includes(category) || roster.sinClasificar.length || roster.sinTelefono?.length) throw new Error('Hay fichas sin teléfono o matrículas sin clasificar: retiradas bloqueadas');
  if (!roster.grupos.some(g=>g.id===category)) throw new Error('Grupo sin datos de AcroStella');
  // Los traslados acreditados se revisan; nunca producen retiradas automáticas desde el listado.
  const keep = new Set([...roster.grupos.flatMap(g=>g.contactos.map(c=>c.telefono)), ...(roster.conservados || []).filter(g=>g.id===category).flatMap(g=>g.contactos.map(c=>c.telefono)), ...CONTACTOS_PROTEGIDOS.map(c=>c.telefono),
    ...(roster.perfiles || []).flatMap(p=>[p.telefono,p.telefonoSecundario]).filter(Boolean)]);
  return reading.members.filter(m=>(!keep.has(m.phone) || contactScope(roster,category,m.phone).otherGroup) && !protectedPhone(m.phone) && !m.admin && !roster.avisos.some(a=>a.includes(m.phone)))
    .map(m=>({phone:m.phone,jid:m.jid,kind:'remove',status:'propuesto',reason:contactScope(roster,category,m.phone).otherGroup
      ? 'Matriculado en otro grupo. Comprueba el traslado y que este teléfono ya no corresponda a este WhatsApp antes de seleccionar.'
      : 'Sin ficha relacionada. Puede ser otro tutor no registrado: compruébalo antes de seleccionar.'}));
}

export function createVerification(command, target, roster, metadata, reading, user, now=Date.now(), readingAt=now, pending=[], state={}) {
  if (command.action !== 'preview' || !CATEGORIES.includes(command.category) || !command.id || command.target !== target || metadata.id !== target ||
      !target?.endsWith('@g.us') || !Number.isFinite(Date.parse(command.created_at)) || now-Date.parse(command.created_at)>180000 || Date.parse(command.created_at)>now+60000) throw new Error('Solicitud caducada o destino cambiado');
  assertCompleteReading(reading);
  const selected = roster.grupos.find(g=>g.id===command.category);
  if (!selected) throw new Error('Grupo sin datos');
  const actual = new Set(reading.phones);
  const additions = selected.contactos.filter(c=>!c.comun && !protectedPhone(c.telefono) && !actual.has(c.telefono)).map(c=>{
    const previous = pending.find(j=>j.key===`${command.category}:${c.telefono}`);
    const departure=membershipBlock(state,target,c.telefono);
    const blocked = roster.avisos.some(a=>a.includes(c.telefono)) ? 'Revisa el prefijo antes de añadir' : !departure && previous?.status==='revisar' ? previous.reason || 'Alta anterior sin confirmar; requiere revisión' : undefined;
    return {phone:c.telefono,jid:`${c.telefono}@s.whatsapp.net`,kind:'add',status:'propuesto',blocked,
      ...(departure?{manual:true,returnId:departure.id}:{}),reason:blocked || departure?.reason || 'Teléfono de una matrícula vigente: alta automática'};
  });
  let jobs=[], removalBlock;
  try { jobs=removalCandidates(roster,command.category,reading); } catch(error) { removalBlock=error.message; }
  const block = now-readingAt>300000 || readingAt>now+60000 ? 'Lectura guardada antigua: hay que leer de nuevo antes de aplicar'
    : !isOperatorAdmin(metadata,user) ? 'Administración pendiente de comprobar en WhatsApp'
      : metadata.isCommunity || metadata.isCommunityAnnounce ? 'Comunidades: cambios bloqueados' : undefined;
  const known = new Set(selected.contactos.map(c=>c.telefono));
  const preserved = reading.members.filter(m=>!known.has(m.phone) && !jobs.some(j=>j.phone===m.phone)).map(m=>({phone:m.phone,reason:protectedPhone(m.phone)?'Equipo protegido':m.admin?'Administrador': 'Contacto registrado o retirada bloqueada'}));
  const plan = {version:3,id:command.id,category:command.category,target,requestedAt:command.created_at,expiresAt:now+1200000,
    departuresHash:departuresFingerprint(state,target),
    readingAt,rosterHash:rosterFingerprint(roster),members:reading.members.map(m=>({...m})),membersHash:membersFingerprint(reading),
    jobs,additions,preserved,block,removalBlock,removalLimit:Math.min(3,Math.max(1,Math.floor(reading.members.length*.1))),status:'preview'};
  plan.fingerprint=hash(plan);
  return plan;
}

export function approveVerification(state, command, roster, metadata, reading, user, now=Date.now()) {
  const input=command.payload;
  const batch=state.verifications?.find(b=>b.version===3 && b.id===input?.planId);
  if (state.inspectionOnly || !state.enabled || command.action!=='apply' || !batch || batch.status!=='preview' || batch.block ||
      command.category!==batch.category || command.target!==batch.target || input.fingerprint!==batch.fingerprint || batch.expiresAt<=now ||
      now-Date.parse(command.created_at)>180000 || Date.parse(command.created_at)>now+60000 || !Number.isFinite(Date.parse(command.created_at))) throw new Error('Plan no disponible o caducado; vuelve a verificar');
  validateSnapshot(state,batch,roster,metadata,reading,user,now);
  const adds=input.additions, removes=input.removals;
  if (!Array.isArray(adds) || !Array.isArray(removes) || !removes.length && !adds.length || adds.length+removes.length>3 || removes.length>batch.removalLimit ||
      new Set([...adds,...removes]).size!==adds.length+removes.length || (adds.length && input.confirmAdditions!==true) ||
      (removes.length && (input.confirmRemovals!==true || batch.removalBlock))) throw new Error('Selección no válida o falta confirmación');
  if(adds.some(p=>!batch.additions.some(j=>j.phone===p && j.manual && j.returnId===membershipBlock(state,batch.target,p)?.id))) throw new Error('Solo se pueden aprobar reincorporaciones verificadas');
  for (const [phones,options] of [[adds,batch.additions],[removes,batch.jobs]]) if (phones.some(p=>!options.some(j=>j.phone===p && !j.blocked))) throw new Error('La selección no pertenece al plan revisado');
  batch.approval={commandId:command.id,approvedAt:now,additions:[...adds],removals:[...removes]};
  for (const job of [...batch.additions,...batch.jobs]) job.status=(job.kind==='add'?adds:removes).includes(job.phone)?'pendiente':'omitido';
  batch.status='pendiente';
  return batch;
}

function validateSnapshot(state,batch,roster,metadata,reading,user,now=Date.now()) {
  assertCompleteReading(reading);
  if (batch.expiresAt<=now || (state.targets || state.mappings)[batch.category]!==batch.target || metadata.id!==batch.target ||
      metadata.isCommunity || metadata.isCommunityAnnounce || !isOperatorAdmin(metadata,user) || rosterFingerprint(roster)!==batch.rosterHash || membersFingerprint(reading)!==batch.membersHash ||
      departuresFingerprint(state,batch.target)!==batch.departuresHash) throw new Error('Han cambiado las fichas, participantes, salidas, permisos o destino; vuelve a verificar');
}

export function holdsCategory(state,category,now=Date.now()) {
  return (state.verifications || []).some(b=>b.version===3 && b.category===category && b.expiresAt>now && b.status==='pendiente');
}

export function nextApprovedChange(state,now=Date.now()) {
  for (const batch of state.verifications || []) {
    // Legacy automatic-removal batches are never executable after this update.
    if (batch.version!==3 || !batch.approval) { if(batch.status==='pendiente') {batch.status='cancelado';batch.reason='Plan antiguo cancelado: vuelve a verificar';} continue; }
    if (batch.status!=='pendiente') continue;
    if (batch.expiresAt<=now || (state.targets || state.mappings)[batch.category]!==batch.target) { batch.status='revisar';batch.reason='Plan caducado o destino cambiado';continue; }
    const jobs=[...batch.additions,...batch.jobs];
    if (jobs.some(j=>j.status==='intentando')) { batch.status='revisar';batch.reason='Operación sin confirmar: no se repite ni continúa';continue; }
    if (jobs.some(j=>j.status==='revisar')) {batch.status='revisar';continue;}
    const job=jobs.find(j=>j.status==='pendiente');
    if (job) return {batch,job};
    batch.status='completado';
  }
}

export async function executeApprovedChange({state,batch,job,save,snapshot,mutate,readAfter,now=Date.now()}) {
  const approved=batch.approval?.[job.kind==='add'?'additions':'removals'];
  if (state.inspectionOnly || !state.enabled || !state.verifications?.includes(batch) || batch.version!==3 || batch.status!=='pendiente' ||
      job.status!=='pendiente' || !approved?.includes(job.phone) || ![...batch.jobs,...batch.additions].includes(job)) throw new Error('No hay aprobación individual vigente');
  if (now-(state.lastAttemptAt || 0)<60000) return;
  try {
    const {roster,metadata,reading,user}=await snapshot();
    validateSnapshot(state,batch,roster,metadata,reading,user);
    if (state.inspectionOnly || !state.enabled || protectedPhone(job.phone)) throw new Error('Operación bloqueada');
    if (job.kind==='remove' && !removalCandidates(roster,batch.category,reading).some(m=>m.phone===job.phone && m.jid===job.jid)) throw new Error('Ya no es retirable');
    if(job.kind==='add' && (!job.manual || job.returnId!==membershipBlock(state,batch.target,job.phone)?.id ||
        !roster.grupos.find(g=>g.id===batch.category)?.contactos.some(c=>c.telefono===job.phone && !c.comun) ||
        roster.avisos.some(a=>a.includes(job.phone)) || reading.phones.includes(job.phone))) throw new Error('Reincorporación ya no válida');
    const unrelatedDepartures=departuresFingerprint(state,batch.target,job.phone);
    job.status='intentando';state.lastAttemptAt=Date.now();await save();
    if(state.inspectionOnly || !state.enabled || departuresFingerprint(state,batch.target)!==batch.departuresHash) throw new Error('Operación pausada o nueva salida antes de enviar');
    const result=await mutate(batch.target,job.jid,job.kind);
    const after=await readAfter();assertCompleteReading(after);
    const expected=job.kind==='add' ? [...batch.members,{phone:job.phone,jid:job.jid,admin:false}] : batch.members.filter(m=>m.phone!==job.phone);
    const expectedPhones=expected.map(m=>m.phone).sort();
    if (String(result?.status)!=='200' || JSON.stringify([...after.phones].sort())!==JSON.stringify(expectedPhones) ||
        batch.members.some(m=>m.phone!==job.phone && !after.members.some(a=>a.phone===m.phone && a.jid===m.jid && Boolean(a.admin)===Boolean(m.admin)))) throw new Error('Resultado ambiguo; detener y revisar');
    if(departuresFingerprint(state,batch.target,job.phone)!==unrelatedDepartures) throw new Error('Otra salida durante la operación: vuelve a verificar');
    if(job.kind==='add' && departuresFingerprint(state,batch.target)!==batch.departuresHash) throw new Error('Nueva salida durante la reincorporación: vuelve a verificar');
    // Account only for the approved, confirmed membership change, never another departure.
    observeMembership(state,batch.target,after);
    batch.departuresHash=departuresFingerprint(state,batch.target);
    job.status=job.kind==='add'?'añadido':'retirado';job.date=new Date().toISOString();batch.members=after.members;batch.membersHash=membersFingerprint(after);
    if(job.kind==='add') {
      state.pending=state.pending.filter(j=>j.key!==`${batch.category}:${job.phone}`);
      state.results=[{key:`${batch.category}:${job.phone}`,date:job.date,status:'Confirmado'},...state.results].slice(0,50);
    }
  } catch(error) {
    job.status='revisar';job.reason=error.message;batch.status='revisar';batch.reason='Se detuvo el plan. Revisa y prepara uno nuevo.';
    const pending=state.pending.find(j=>j.key===`${batch.category}:${job.phone}`);
    if(pending) {pending.status='revisar';pending.reason='Operación manual sin confirmar; no se reintenta';delete pending.privacyGroup;delete pending.privacyUntil;}
  }
  await save();
}
