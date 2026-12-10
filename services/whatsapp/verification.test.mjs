import test from 'node:test';
import assert from 'node:assert/strict';
import { isOperatorAdmin, removalCandidates, createVerification, appendVerification, approveVerification, nextApprovedChange, executeApprovedChange, holdsCategory } from './verification.mjs';
import { prepararExportacionWhatsApp } from './exportacion.ts';
import { compareGroup } from './analyze.mjs';
import { reconcileMissing } from './sync.mjs';
import { verificationSnapshot } from './read-deadline.mjs';
import { recordMembershipRemoval, observeMembership, captureMembershipEvent } from './membership.mjs';

test('cada verificación consulta WhatsApp otra vez aunque tenga una lectura guardada reciente',async()=>{
  const target='example@g.us', old='34600111222', current='34600333444';
  const cached={report:{fecha:new Date().toISOString()},metadata:{id:target,participants:[{id:`${old}@s.whatsapp.net`}]},reading:{phones:[old]}};
  let reads=0;
  const sock={groupMetadata:async id=>{assert.equal(id,target);reads++;return {id:target,participants:[{id:`${current}@s.whatsapp.net`}]};}};
  for(let n=0;n<2;n++) {
    const before=Date.now();
    const fresh=await verificationSnapshot({inspectionOnly:false,target,cached,sock,readRoster:async()=>({fresh:true})});
    assert.deepEqual(fresh.reading.phones,[current]);assert.equal(fresh.roster.fresh,true);assert.ok(fresh.readingAt>=before);
  }
  assert.equal(reads,2);
});

test('inspección solo devuelve la lectura guardada con su fecha original, sin acceso a WhatsApp',async()=>{
  const cached={report:{fecha:'2026-10-15T19:00:00Z'},reading:{phones:['34600111222']}};
  const saved=await verificationSnapshot({inspectionOnly:true,target:'example@g.us',cached,readRoster:async()=>({})});
  assert.equal(saved.reading,cached.reading);assert.equal(saved.readingAt,Date.parse(cached.report.fecha));
});

const target='123-456@g.us', phone='34699999999', parent='34612345678';
const user={id:'34000000002:7@s.whatsapp.net',lid:'111:7@lid'};
const member=p=>({phone:p,jid:`${p}@s.whatsapp.net`,admin:false});
const metadata={id:target,participants:[{id:'111@lid',phoneNumber:'34000000002@s.whatsapp.net',admin:'admin'}]};
const roster={grupos:[{id:'escuela-lx',contactos:[{telefono:parent}]}],perfiles:[{telefono:parent,telefonoSecundario:'34687654321'}],sinClasificar:[],sinTelefono:[],avisos:[]};
const reading={phones:[phone],members:[member(phone)],total:1,complete:true,unresolved:0};
const command=()=>({id:crypto.randomUUID(),action:'preview',category:'escuela-lx',target,created_at:new Date().toISOString()});
const build=(r=roster,read=reading)=>createVerification(command(),target,r,metadata,read,user);
const makeState=batch=>({enabled:true,inspectionOnly:false,mappings:{'escuela-lx':target},pending:[],results:[],verifications:[batch]});
const approval=(batch,patch={})=>({...command(),action:'apply',payload:{planId:batch.id,fingerprint:batch.fingerprint,additions:[],removals:[phone],confirmRemovals:true,...patch}});
const approve=(batch,state=makeState(batch),patch={})=>{approveVerification(state,approval(batch,patch),roster,metadata,reading,user);return state;};
test('preparar otro grupo conserva las propuestas abiertas de los anteriores',()=>{
  let plans=appendVerification([],{id:'mj',category:'escuela-mj',status:'preview'});
  plans=appendVerification(plans,{id:'lx',category:'escuela-lx',status:'preview'});
  plans=appendVerification(plans,{id:'v',category:'escuela-v',status:'preview'});
  assert.deepEqual(plans.map(p=>p.id),['mj','lx','v']);
});
const snapshot=async()=>({roster,metadata,reading,user});

test('administración real por PN/LID; perder permisos no se supone ni ignora',()=>{
  assert.equal(isOperatorAdmin(metadata,user),true);
  assert.equal(isOperatorAdmin({...metadata,participants:[{id:'111@lid',admin:null}]},user),false);
  assert.equal(isOperatorAdmin({...metadata,participants:[{id:'222@lid',admin:'admin'}]},user),false);
});

test('verificar solo crea una propuesta, sin operaciones ejecutables ni aprobación implícita',()=>{
  const batch=build(),state=makeState(batch);
  assert.equal(batch.status,'preview');assert.equal(batch.jobs[0].status,'propuesto');
  assert.equal(batch.additions[0].phone,parent);assert.equal(nextApprovedChange(state),undefined);
  assert.equal(holdsCategory(state,'escuela-lx'),false);
  assert.throws(()=>createVerification({...command(),action:'verify'},target,roster,metadata,reading,user));
  assert.throws(()=>approveVerification(state,approval(batch,{removals:[],additions:[]}),roster,metadata,reading,user));
});

test('números primarios, secundarios, equipo y administradores nunca son retirables, tampoco en otra categoría',()=>{
  const members=[member(phone),member(parent),member('34687654321'),member('34000000001'),member('34000000005'),{...member('34655555555'),admin:true}];
  const read={...reading,members,phones:members.map(m=>m.phone),total:members.length};
  assert.deepEqual(removalCandidates(roster,'escuela-lx',read).map(m=>m.phone),[phone]);
  assert.throws(()=>removalCandidates({...roster,sinTelefono:[{grupo:'Escuela L&X'}]},'escuela-lx',read));
  assert.throws(()=>removalCandidates({...roster,sinClasificar:[{}]},'escuela-lx',read));
});

test('un traslado acreditado se muestra como extra y solo se propone para revisión; ambos teléfonos y los compartidos tienen las mismas garantías',async()=>{
  const phones=['34600111222','34600333444'];
  const contact=p=>({telefono:p,asignaciones:[{grupo:'Escuela M&J',alumno:'Alumno de prueba'}]});
  const destination={id:'escuela-mj',nombre:'Escuela M&J',contactos:phones.map(contact)};
  const origin={id:'temporada',nombre:'Club',contactos:[]};
  const moved={grupos:[origin,destination],conservados:[origin,destination],matriculas:[{gimnastaId:'alumno',grupoId:'mj'}],
    perfiles:[{id:'alumno',nombre:'Alumno de prueba',activo:true,telefono:phones[0],telefonoSecundario:phones[1]}],sinTelefono:[],sinClasificar:[],avisos:[]};
  const read={phones,members:phones.map(member),complete:true,unresolved:0,total:2};
  const report=compareGroup(moved,'temporada',read);
  assert.equal(report.extras.length,2);
  assert.ok(report.extras.every(c=>c.otroGrupo && !c.retiradaBloqueada));
  assert.ok(report.protegidos.every(c=>!phones.includes(c.telefono)));
  assert.deepEqual(removalCandidates(moved,'temporada',read).map(c=>c.phone),phones);
  assert.deepEqual(removalCandidates(moved,'escuela-mj',read),[]);
  const batch=createVerification({...command(),category:'temporada'},target,moved,metadata,read,user);
  assert.ok(batch.jobs.every(j=>j.status==='propuesto' && j.reason.includes('otro grupo')));
  assert.equal(nextApprovedChange({...makeState(batch),mappings:{temporada:target}}),undefined);
  const shared={...moved,conservados:[{...origin,contactos:phones.map(contact)},destination]};
  assert.deepEqual(removalCandidates(shared,'temporada',read),[],'otra matrícula vigente o inactiva en origen conserva ambos números');
  assert.deepEqual(removalCandidates({...moved,perfiles:[{...moved.perfiles[0],activo:false}]},'temporada',read),[]);
  assert.deepEqual(removalCandidates({...moved,conservados:undefined},'temporada',read),[],'una lectura sin evidencia completa conserva los contactos');
  assert.deepEqual(removalCandidates({...moved,matriculas:[]},'temporada',read),[],'no se deducen traslados de fichas sin matrícula');
  assert.deepEqual(removalCandidates(moved,'temporada',{...read,members:read.members.map(m=>({...m,admin:true}))}),[]);
  const state={...makeState(batch),mappings:{temporada:target}};
  approveVerification(state,{...command(),category:'temporada',action:'apply',payload:{planId:batch.id,fingerprint:batch.fingerprint,additions:[],removals:[phones[0]],confirmRemovals:true}},moved,metadata,read,user);
  let mutations=0;
  await executeApprovedChange({state,batch,job:batch.jobs[0],save:async()=>{},snapshot:async()=>({roster:shared,metadata,reading:read,user}),mutate:async()=>{mutations++;},readAfter:async()=>read});
  assert.equal(mutations,0,'una matrícula compartida que reaparece después de revisar invalida el plan');
});

test('solo los números seleccionados y confirmados; rechaza inventados, duplicados, reenvíos y retiradas masivas',()=>{
  for(const patch of [{confirmRemovals:false},{removals:['34666666666']},{removals:[phone,phone]},{removals:[phone,'34666666666','34677777777','34688888888']}]) assert.throws(()=>approve(build(),undefined,patch));
  const batch=build(),state=approve(batch);
  assert.equal(batch.jobs[0].status,'pendiente');assert.equal(batch.additions[0].status,'omitido');
  assert.throws(()=>approveVerification(state,approval(batch),roster,metadata,reading,user));
});

test('datos, destino, identidades, administración y fecha distintos invalidan el plan antes de actuar',async()=>{
  for(const patch of [
    {roster:{...roster,perfiles:[...roster.perfiles,{telefono:phone}]}},
    {reading:{...reading,complete:false}},
    {reading:{...reading,phones:[phone,phone],members:[member(phone),member(phone)],total:2}},
    {metadata:{...metadata,participants:[]}},
    {metadata:{...metadata,id:'999@g.us'}},
    {reading:{...reading,members:[{...member(phone),jid:'999@lid'}]}},
  ]) {
    const batch=build(),state=approve(batch);let calls=0;
    await executeApprovedChange({state,batch,job:batch.jobs[0],save:async()=>{},snapshot:async()=>({...await snapshot(),...patch}),mutate:async()=>{calls++;},readAfter:async()=>reading});
    assert.equal(calls,0);assert.equal(batch.status,'revisar');
  }
  const batch=build(),state=makeState(batch);batch.expiresAt=Date.now()-1;
  assert.throws(()=>approveVerification(state,approval(batch),roster,metadata,reading,user));
});

test('modo inspección no permite aprobar ni enviar; colas antiguas nunca se reactivan',async()=>{
  const batch=build(),state=makeState(batch);state.inspectionOnly=true;
  assert.throws(()=>approveVerification(state,approval(batch),roster,metadata,reading,user));
  const old={...build(),version:undefined,status:'pendiente'};
  assert.equal(nextApprovedChange({...state,verifications:[old]}),undefined);assert.equal(old.status,'cancelado');
  state.inspectionOnly=false;approve(batch,state);state.inspectionOnly=true;
  await assert.rejects(executeApprovedChange({state,batch,job:batch.jobs[0],snapshot:async()=>assert.fail('sin consulta'),mutate:async()=>assert.fail('sin retirada')}));
});

test('persistencia previa, límite compartido y retirada confirmada sin repetir al reiniciar',async()=>{
  const batch=build(),state=approve(batch),order=[];
  state.lastAttemptAt=Date.now();
  await executeApprovedChange({state,batch,job:batch.jobs[0],snapshot:async()=>assert.fail('debe esperar')});
  state.lastAttemptAt=0;
  await executeApprovedChange({state,batch,job:batch.jobs[0],snapshot,save:async()=>order.push('save'),
    mutate:async(group,jid,kind)=>{assert.equal(order[0],'save');assert.equal(group,target);assert.equal(jid,member(phone).jid);assert.equal(kind,'remove');order.push('remove');return {status:200};},
    readAfter:async()=>({...reading,phones:[],members:[],total:0})});
  assert.equal(batch.jobs[0].status,'retirado');assert.deepEqual(order,['save','remove','save']);
  assert.equal(nextApprovedChange(JSON.parse(JSON.stringify(state))),undefined);
});

test('timeout/resultado ambiguo detiene el lote entero; no reintenta después de reiniciar',async()=>{
  const batch=build(),state=approve(batch);let calls=0;
  await executeApprovedChange({state,batch,job:batch.jobs[0],snapshot,save:async()=>{},mutate:async()=>{calls++;throw new Error('timeout');}});
  assert.equal(calls,1);assert.equal(nextApprovedChange(JSON.parse(JSON.stringify(state))),undefined);assert.equal(batch.status,'revisar');
  const crash=build(),s=approve(crash);crash.jobs[0].status='intentando';
  assert.equal(nextApprovedChange(s),undefined);assert.equal(crash.status,'revisar');
});

test('las altas nuevas no requieren ni aceptan selección; un rechazo 403 no autoriza una reincorporación',async()=>{
  const batch=build();
  assert.throws(()=>approve(batch,undefined,{additions:[parent],removals:[],confirmRemovals:false}));
  const blocked=createVerification(command(),target,roster,metadata,reading,user,Date.now(),Date.now(),[{key:`escuela-lx:${parent}`,status:'revisar',reason:'403'}]);
  assert.throws(()=>approveVerification(makeState(blocked),approval(blocked,{additions:[parent],removals:[]}),roster,metadata,reading,user));
});

function returning() {
  const state=makeState({});state.verifications=[];
  recordMembershipRemoval(state,target,parent);
  const batch=createVerification(command(),target,roster,metadata,reading,user,Date.now(),Date.now(),[],state);
  state.verifications=[batch];
  return {state,batch,input:approval(batch,{removals:[],confirmRemovals:false,additions:[parent],confirmAdditions:true})};
}

test('reincorporar exige propuesta nueva, selección y confirmación explícitas; nunca lo hace Verificar solo',async()=>{
  const {state,batch,input}=returning();
  assert.equal(batch.additions[0].manual,true);assert.equal(nextApprovedChange(state),undefined);
  for(const patch of [{confirmAdditions:false},{additions:[parent,parent]},{additions:[phone]}]) {
    assert.throws(()=>approveVerification(state,{...input,payload:{...input.payload,...patch}},roster,metadata,reading,user));
  }
  approveVerification(state,input,roster,metadata,reading,user);
  const job=nextApprovedChange(state).job;assert.equal(job.phone,parent);
  const order=[];
  const after={...reading,phones:[phone,parent],members:[member(phone),member(parent)],total:2};
  await executeApprovedChange({state,batch,job,save:async()=>order.push('save'),snapshot,
    mutate:async(group,jid,kind)=>{assert.equal(kind,'add');assert.equal(group,target);assert.equal(jid,`${parent}@s.whatsapp.net`);assert.equal(order[0],'save');order.push('add');return {status:200};},readAfter:async()=>after});
  assert.equal(job.status,'añadido');assert.deepEqual(order,['save','add','save']);
  observeMembership(state,target,after);
  observeMembership(state,target,reading);
  const pending=reconcileMissing({...state,syncMissing:true,pending:[]},{category:'escuela-lx',complete:true,presentes:[{telefono:phone}],faltan:[{telefono:parent}],avisos:[]});
  assert.equal(pending.pending[0].status,'revisar','si vuelve a salir, no reaparece como alta automática');
});

test('traslado, nueva salida, falta de permisos, lectura parcial o caducidad impiden reincorporar',async()=>{
  for(const type of ['transfer','leave','admin','partial','expired','duringSave']) {
    const {state,batch,input}=returning();approveVerification(state,input,roster,metadata,reading,user);
    const job=nextApprovedChange(state).job;let mutations=0;
    if(type==='leave') recordMembershipRemoval(state,target,parent);
    if(type==='expired') batch.expiresAt=Date.now()-1;
    await executeApprovedChange({state,batch,job,save:async()=>{if(type==='duringSave') recordMembershipRemoval(state,target,parent);},
      snapshot:async()=>({...await snapshot(),...(type==='transfer'?{roster:{...roster,grupos:[{id:'escuela-lx',contactos:[]}]}}:type==='admin'?{metadata:{...metadata,participants:[]}}:type==='partial'?{reading:{...reading,complete:false}}:{})}),
      mutate:async()=>{mutations++;return {status:200};},readAfter:async()=>reading}).catch(error=>{assert.equal(type,'expired');assert.match(error.message,/aprobación/);});
    assert.equal(mutations,0,type);
  }
});

test('un plan anterior a otra salida y una respuesta ambigua nunca reincorporan al reiniciar',async()=>{
  const {state,batch,input}=returning();
  recordMembershipRemoval(state,target,parent);
  assert.throws(()=>approveVerification(state,input,roster,metadata,reading,user),/salidas/);
  const retry=returning();approveVerification(retry.state,retry.input,roster,metadata,reading,user);
  let calls=0;
  await executeApprovedChange({state:retry.state,batch:retry.batch,job:retry.batch.additions[0],save:async()=>{},snapshot,mutate:async()=>{calls++;throw new Error('timeout');}});
  assert.equal(calls,1);assert.equal(nextApprovedChange(JSON.parse(JSON.stringify(retry.state))),undefined);
});

test('las retiradas propias confirmadas no invalidan las demás selecciones de la misma revisión',async()=>{
  const second='34677777777';
  const members=[member(phone),member(second),...Array.from({length:18},(_,i)=>member(`346888888${String(i).padStart(2,'0')}`))];
  let read={...reading,phones:members.map(m=>m.phone),members,total:20};
  const state={enabled:true,inspectionOnly:false,mappings:{'escuela-lx':target},pending:[],results:[],verifications:[]};
  observeMembership(state,target,read);
  const batch=createVerification(command(),target,roster,metadata,read,user,Date.now(),Date.now(),[],state);state.verifications=[batch];
  approveVerification(state,approval(batch,{removals:[phone,second]}),roster,metadata,read,user);
  for(const removed of [phone,second]) {
    const job=nextApprovedChange(state).job;assert.equal(job.phone,removed);
    await executeApprovedChange({state,batch,job,save:async()=>{},snapshot:async()=>({roster,metadata,reading:read,user}),
      mutate:async()=>{captureMembershipEvent(state,{id:target,action:'remove',participants:[`${removed}@s.whatsapp.net`]},read);return {status:200};},
      readAfter:async()=>{read={...read,phones:read.phones.filter(p=>p!==removed),members:read.members.filter(m=>m.phone!==removed),total:read.total-1};return read;}});
    assert.equal(job.status,'retirado');state.lastAttemptAt=0;
    captureMembershipEvent(state,{id:target,action:'remove',participants:[`${removed}@s.whatsapp.net`]},read);
  }
  assert.equal(nextApprovedChange(state),undefined);assert.equal(batch.status,'completado');
});

test('padre y madre en su grupo son presentes, comparten asignación y nunca son extras',()=>{
  const groups=[{id:'school',nombre:'Escuela L&X',gimnastas:[{gimnasta:{id:'child',nombre:'Ejemplo',telefono:'612345678',telefono_secundario:'687654321',activo:true}}]}];
  const data=prepararExportacionWhatsApp(groups,'2026-10-15',true);
  data.perfiles=[{telefono:parent,telefonoSecundario:'34687654321'}];
  const report=compareGroup(data,'escuela-lx',{phones:[parent,'34687654321'],members:[member(parent),member('34687654321')],complete:true,unresolved:0,total:2});
  assert.deepEqual(report.extras,[]);assert.equal(report.presentes.length,2);assert.equal(report.presentes[1].asignaciones[0].alumno,'Ejemplo');
  const missing=compareGroup(data,'escuela-lx',{phones:[],members:[],complete:true,unresolved:0,total:0});
  const queue=reconcileMissing({syncMissing:true,pending:[],results:[]},missing);
  assert.deepEqual(new Set(queue.pending.map(p=>p.key)),new Set([`escuela-lx:${parent}`,'escuela-lx:34687654321']));
  assert.equal(removalCandidates(data,'escuela-lx',{...reading,phones:[parent,'34687654321'],members:[member(parent),member('34687654321')],total:2}).length,0);
});

test('guardar teléfono de una ficha existente produce el faltante correcto, sin cambiar matrícula',()=>{
  const groups=[{id:'school',nombre:'Escuela M&J',gimnastas:[{gimnasta:{id:'existing',nombre:'Gimnasta de ejemplo',telefono:'+34000000009',activo:true}}]}];
  const report=compareGroup(prepararExportacionWhatsApp(groups,'2026-10-15',true),'escuela-mj',{phones:[],members:[],complete:true,unresolved:0,total:0});
  assert.equal(report.faltan.find(c=>c.telefono==='34000000009').asignaciones[0].alumno,'Gimnasta de ejemplo');
  assert.equal(report.category,'escuela-mj');
});
