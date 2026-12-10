import { CONTACTOS_PROTEGIDOS, normalizarTelefono, prepararExportacionWhatsApp } from './exportacion.ts';
import { assertCompleteReading, isOperatorAdmin } from './verification.mjs';

const madridDate = value => new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));

export function departureDecision(event,state,roster,now=Date.now()) {
  const phone=normalizarTelefono(event.phone);
  if (!['unenroll','transfer','delete-profile'].includes(event.reason) || !phone || !Array.isArray(event.groups_snapshot) || event.groups_snapshot.length>16) return {status:'review',reason:'Baja sin evidencia válida'};
  if (CONTACTOS_PROTEGIDOS.some(c=>c.telefono===phone)) return {status:'cancelled',phone,reason:'Equipo protegido; conservado'};
  const occurred=Date.parse(event.created_at);
  if(!Number.isFinite(occurred) || occurred>now+60000 || now-occurred>86400000) return {status:'review',phone,reason:'Baja antigua o fecha no válida; revisión manual'};
  const groups=event.groups_snapshot.map(g=>({...g,gimnastas:g.id===event.group_id?[{gimnasta:{id:event.student_id,telefono:event.phone,activo:true}}]:[]}));
  const before=prepararExportacionWhatsApp(groups,madridDate(occurred));
  const categories=before.grupos.filter(g=>g.contactos.some(c=>c.telefono===phone && c.asignaciones.length));
  if(categories.length!==1 || before.sinClasificar.length || before.avisos.length) return {status:'review',phone,reason:'Grupo de origen o prefijo sin confirmar'};
  const category=categories[0].id, binding=state.departureBindings?.[category];
  const target=(state.targets || state.mappings)[category];
  if(!binding || !target || binding.target!==target || occurred<binding.since) return {status:'review',phone,category,reason:'Vinculación cambiada o baja anterior a su activación'};
  if(!Array.isArray(roster.conservados) || !Array.isArray(roster.matriculas)) return {status:'review',phone,category,reason:'Matrículas actuales sin lectura completa'};
  // Inactive profiles still own their memberships. Archiving never authorizes removal.
  const retained=roster.conservados.filter(g=>(state.targets || state.mappings)[g.id]===target).some(g=>g.contactos.some(c=>c.telefono===phone));
  const reenrolled=roster.matriculas.some(m=>m.gimnastaId===event.student_id && m.grupoId===event.group_id);
  if(retained || reenrolled) return {status:'cancelled',phone,category,reason:'Sigue asociado a una matrícula en este WhatsApp; conservado'};
  if(roster.sinClasificar.length) return {status:'review',phone,category,reason:'Hay matrículas sin clasificar; revisar antes de retirar'};
  return {phone,category,target};
}

export async function executeDeparture({event,state,save,snapshot,claim,finish,mutate,readAfter,now=Date.now()}) {
  if(state.inspectionOnly || !state.enabled || now-(state.lastAttemptAt || 0)<60000) return;
  let claimed=false;
  try {
    let current=await snapshot();
    let decision=departureDecision(event,state,current.roster);
    if(decision.status) {await finish(decision.status,decision.reason,decision);return;}
    assertCompleteReading(current.reading);
    if(current.metadata.id!==decision.target || current.metadata.isCommunity || current.metadata.isCommunityAnnounce || !isOperatorAdmin(current.metadata,current.user)) throw new Error('Sin administración confirmada; no se retira');
    const member=current.reading.members.find(m=>m.phone===decision.phone);
    if(!member) {await finish('completed','El teléfono ya no estaba en el grupo',decision);return;}
    if(member.admin) {await finish('cancelled','Administrador protegido; conservado',decision);return;}
    // Reserve the global minute and the durable event BEFORE any participant mutation.
    state.lastAttemptAt=Date.now();await save();
    claimed=await claim();if(!claimed) return;
    // A coach can undo the removal/re-enrol while the event waits: re-read after reservation.
    current=await snapshot();decision=departureDecision(event,state,current.roster);
    if(decision.status) {await finish(decision.status,decision.reason,decision);return;}
    assertCompleteReading(current.reading);
    if(state.inspectionOnly || !state.enabled || current.metadata.id!==decision.target || current.metadata.isCommunity || current.metadata.isCommunityAnnounce || !isOperatorAdmin(current.metadata,current.user)) throw new Error('Permisos o activación cambiados; no se retira');
    const finalMember=current.reading.members.find(m=>m.phone===decision.phone);
    if(!finalMember || finalMember.admin || finalMember.jid!==member.jid) {await finish('cancelled','Participante o identidad cambiados; conservado',decision);return;}
    const result=await mutate(decision.target,finalMember.jid);
    const after=await readAfter();assertCompleteReading(after);
    if(String(result?.status)!=='200' || after.phones.includes(decision.phone)) throw new Error('WhatsApp no confirmó la retirada; no se repetirá automáticamente');
    await finish('completed','Retirado por baja expresa de la plataforma',decision);
  } catch(error) {
    // Even an uncertain response is terminal. A sending row left by a crash is also never replayed.
    await finish('review',(claimed?'Operación sin confirmar. ':'')+error.message);
  }
}

export function departureQueue(sql) {
  const write=fn=>sql.begin('read write',fn);
  return {
    list:()=>sql`select id,student_id,group_id,phone,reason,groups_snapshot,created_at from acrostella_internal.whatsapp_departures where status='pending' order by created_at,id limit 20`,
    claim:id=>write(async tx=>Boolean((await tx`update acrostella_internal.whatsapp_departures set status='sending' where id=${id} and status='pending' returning id`).length)),
    finish:(id,status,result)=>write(tx=>tx`update acrostella_internal.whatsapp_departures set status=${status},result=${result},finished_at=now() where id=${id} and status in ('pending','sending')`),
    recover:()=>write(tx=>tx`update acrostella_internal.whatsapp_departures set status='review',result='Reinicio con retirada sin confirmar; no se repite',finished_at=now() where status='sending'`),
  };
}
