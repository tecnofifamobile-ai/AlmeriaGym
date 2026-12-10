import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, desiredKeys, reconcile, reconcileMissing, participantPhone, configureTargets, nextJob } from './sync.mjs';
import { readFileSync } from 'node:fs';
import { compareGroup } from './analyze.mjs';
import { CONTACTOS_PROTEGIDOS, prepararExportacionWhatsApp } from './exportacion.ts';
import { refreshSignal } from './refresh.mjs';
import { observeMembership, captureMembershipEvent, membershipBlock } from './membership.mjs';
import { invitationTarget } from './invitations.mjs';

test('events arriving during a refresh remain pending; five minutes recover lost notifications', () => {
  let now = 1000;
  const signal = refreshSignal(() => now);
  assert.equal(signal.due(), true);
  const ticket = signal.begin(); signal.request(); signal.done(ticket);
  assert.equal(signal.due(), true);
  signal.done(signal.begin()); assert.equal(signal.due(), false);
  now += 299999; assert.equal(signal.due(), false);
  now++; assert.equal(signal.due(), true);
});

const payload = phones => ({ grupos: CATEGORIES.map(id => ({ id, telefonos: phones[id] || [] })) });
const empty = { baseline: null, pending: [] };
test('existing enrollment gets both phones automatically; replacing a phone leaves the old one as an extra without removing it', () => {
  const primary='34600111222', secondary='34600333444', replacement='34600555666';
  const roster=(phone,other)=>prepararExportacionWhatsApp([{id:'school',nombre:'Escuela M&J',gimnastas:[{gimnasta:{id:'student',nombre:'Alumno',telefono:phone,telefono_secundario:other,activo:true}}]}],'2026-10-15',true);
  const keys=r=>desiredKeys({grupos:r.grupos.map(g=>({id:g.id,telefonos:g.contactos.filter(c=>c.altaAutomatica!==false).map(c=>c.telefono)}))});
  const initial=reconcile(empty,keys(roster(null,null)),1);
  const both=roster(primary,secondary);
  const added=reconcile(initial,keys(both),2);
  assert.deepEqual(added.pending.map(j=>j.key),[`escuela-mj:${primary}`,`escuela-mj:${secondary}`]);
  const reading={phones:[primary,secondary],complete:true,unresolved:0,total:2};
  const present=compareGroup(both,'escuela-mj',reading);
  assert.deepEqual(present.extras,[]);
  assert.equal(present.presentes.filter(c=>!c.comun).length,2);
  const changed=roster(replacement,secondary);
  const next=reconcile({...added,pending:[]},keys(changed),3);
  assert.deepEqual(next.pending.map(j=>j.key),[`escuela-mj:${replacement}`]);
  assert.ok(next.pending.every(j=>j.status==='pendiente' && !j.kind));
  const report=compareGroup(changed,'escuela-mj',reading);
  assert.deepEqual(report.extras.map(c=>c.telefono),[primary]);
  assert.deepEqual(report.faltan.filter(c=>!c.comun).map(c=>c.telefono),[replacement]);
  assert.ok(report.presentes.some(c=>c.telefono===secondary));
});
test('initial activation is a baseline, subsequent additions persist until confirmed', () => {
  const keys = desiredKeys(payload({ temporada: ['34000000002'] }));
  const first = reconcile(empty, keys);
  assert.deepEqual(first.pending, []);
  const next = reconcile(first, [...keys, 'escuela-mj:34600111222']);
  assert.equal(next.pending.length, 1);
  assert.equal(reconcile(next, next.baseline).pending.length, 1);
  assert.equal(reconcile(next, keys).pending.length, 0);
});
test('club and school memberships are distinct even for a shared telephone', () => {
  const first = reconcile(empty, ['temporada:34600111222']);
  assert.deepEqual(reconcile(first, ['temporada:34600111222', 'escuela-lx:34600111222']).pending.map(j => j.key), ['escuela-lx:34600111222']);
});
test('partial or malformed upstream responses cannot overwrite the baseline', () => {
  assert.throws(() => desiredKeys({ grupos: [] }));
  assert.throws(() => desiredKeys(payload({ temporada: ['123@lid'] })));
  const duplicate = payload({}); duplicate.grupos[1] = duplicate.grupos[0];
  assert.throws(() => desiredKeys(duplicate));
});
test('opaque LIDs never become telephone numbers', () => {
  assert.equal(participantPhone({ id: '123456789@lid' }), null);
  assert.equal(participantPhone({ id: '123@lid', phoneNumber: '34600111222@s.whatsapp.net' }), '34600111222');
});

test('Club waiting for admin never blocks School and preserves queued changes on activation', () => {
  const targets = Object.fromEntries(CATEGORIES.map(id => [id, id+'@g.us']));
  const mappings = { ...targets, temporada: null };
  const first = configureTargets({ ...empty, mappings: {} }, [], targets, mappings);
  const updated = reconcile(first, ['temporada:34600111222','escuela-mj:34600999888'], 1);
  assert.equal(nextJob(updated, 1).key, 'escuela-mj:34600999888');
  const activated = configureTargets(updated, updated.baseline, targets, targets);
  assert.equal(nextJob(activated, 1).key, 'temporada:34600111222');
  const reassigned = configureTargets(updated, updated.baseline, { ...targets, 'escuela-mj': 'new@g.us' }, mappings);
  assert.deepEqual(reassigned.pending.map(j => j.key), ['temporada:34600111222']);
});

test('worker roster classification is exactly the application source', () => {
  assert.equal(readFileSync(new URL('./exportacion.ts', import.meta.url),'utf8'),
    readFileSync(new URL('../../src/lib/whatsapp/exportacion.ts', import.meta.url),'utf8'));
});

test('protected staff is never extra and changing the protected list creates no automatic additions', () => {
  const roster = prepararExportacionWhatsApp([], '2026-10-09');
  const report = compareGroup(roster, 'escuela-mj', { phones: ['34000000004','34000000005','34600111222'], complete:true, unresolved:0, total:3 });
  assert.deepEqual(report.extras.map(c=>c.telefono), ['34600111222']);
  assert.equal(report.protegidos.length, CONTACTOS_PROTEGIDOS.length);
  assert.equal(report.protegidos.find(c=>c.telefono==='34000000005').presente,true);
  assert.equal(reconcile({ baseline:[], pending:[] }, ['escuela-mj:34000000004']).pending.length, 0);
  assert.equal(compareGroup(roster,'escuela-mj',{phones:[],complete:false,unresolved:1,total:1}).faltan,null);
});

test('authorized full sync fills existing gaps, preserves review decisions and never queues extras', () => {
  const state = { baseline: [], pending: [], syncMissing: true, results: [], mappings: { 'escuela-mj': 'school@g.us', temporada: null } };
  const report = { category: 'escuela-mj', complete: true, avisos: ['Confirma el prefijo de 3023764435'], presentes: [{telefono:'34600111222'}],
    faltan: [{telefono:'34600999888'}, {telefono:'34000000004'}, {telefono:'3023764435'}], extras:[{telefono:'34600111999'}] };
  const queued = reconcileMissing(state, report, 1);
  assert.equal(queued.pending.length, 2);
  assert.equal(nextJob(queued,1).key, 'escuela-mj:34600999888');
  assert.equal(queued.pending[1].status,'revisar');
  assert.equal(reconcileMissing(queued,report,2).pending.length,2);
  assert.deepEqual(reconcileMissing(state,{...report,complete:false}),state);
  const after = reconcileMissing({...state,results:[{key:'escuela-mj:34600999888',status:'Confirmado'}]},report,1);
  assert.equal(after.pending[0].status,'revisar');
  assert.equal(reconcileMissing(queued,{...report,presentes:report.faltan,faltan:[]},3).pending.length,0);
  assert.equal(reconcile(queued, queued.pending.map(j=>j.key)).pending.length,2);
});

test('protected contacts are never added, including full sync and persisted old jobs', () => {
  for (const {telefono} of CONTACTOS_PROTEGIDOS) {
  const key = `escuela-mj:${telefono}`;
  const state = {baseline:[],pending:[{key,status:'pendiente',nextAt:1}],syncMissing:true,mappings:{'escuela-mj':'school@g.us'}};
  assert.equal(nextJob(state,1),undefined);
  assert.deepEqual(reconcile(state,[key],1).pending,[]);
  assert.deepEqual(reconcileMissing(state,{category:'escuela-mj',complete:true,presentes:[],faltan:[{telefono}],avisos:[]},1).pending,[]);
  }
});

test('una salida de alguien que entró por otra vía persiste sin depender de las 50 altas recientes',()=>{
  const phone='34600111222',target='school@g.us',key=`escuela-mj:${phone}`;
  let state={baseline:[key],pending:[],results:[],syncMissing:true,mappings:{'escuela-mj':target}};
  const member={phone,jid:'1234@lid',admin:false};
  observeMembership(state,target,{complete:true,phones:[phone],members:[member]},[],1);
  assert.equal(captureMembershipEvent(state,{id:target,action:'remove',participants:[{id:'1234@lid'}]},{members:[member]},2),true);
  const report={category:'escuela-mj',complete:true,presentes:[],faltan:[{telefono:phone}],avisos:[]};
  state=reconcileMissing(JSON.parse(JSON.stringify(state)),report,3);
  assert.equal(state.pending[0].status,'revisar');assert.equal(nextJob(state,3),undefined);
  assert.ok(membershipBlock(state,target,phone));
  const first=membershipBlock(state,target,phone).id;
  captureMembershipEvent(state,{id:target,action:'remove',participants:[`${phone}@s.whatsapp.net`]},undefined,3);
  assert.equal(membershipBlock(state,target,phone).id,first,'un evento de salida repetido no inventa otra salida');
  captureMembershipEvent(state,{id:target,action:'add',participants:[`${phone}@s.whatsapp.net`]},undefined,4);
  captureMembershipEvent(state,{id:target,action:'remove',participants:[`${phone}@s.whatsapp.net`]},undefined,5);
  assert.notEqual(membershipBlock(state,target,phone).id,first,'volver y salir otra vez exige una autorización nueva');
  // A deleted/recreated enrollment, a stale queued job or a 403 invitation cannot override the departure.
  state=reconcile({...state,baseline:[],pending:[{key,status:'pendiente',nextAt:1,lastAddStatus:'403'}]},[key],4);
  assert.equal(state.pending[0].status,'revisar');assert.equal(invitationTarget(state.pending[0],state),null);
  assert.equal(nextJob({...state,pending:[{key,status:'pendiente',nextAt:1}]},4),undefined);
});

test('lecturas completas recuperan salidas offline; lecturas parciales nunca inventan bajas',()=>{
  const phone='34600111222',other='34600333444',target='origin@g.us',state={};
  observeMembership(state,target,{complete:true,phones:[phone,other]},[],1);
  observeMembership(state,target,{complete:false,phones:[]},[],2);
  assert.equal(membershipBlock(state,target,phone),undefined);
  observeMembership(state,target,{complete:true,phones:[other]},[],3);
  assert.ok(membershipBlock(state,target,phone));assert.equal(membershipBlock(state,target,other),undefined);
  const token=membershipBlock(state,target,phone).id;
  observeMembership(state,target,{complete:true,phones:[other]},[],4);
  assert.equal(membershipBlock(state,target,phone).id,token,'una nueva lectura no renueva la salida ni invalida la revisión');
});

test('salir de Club no bloquea Escuela; volver a vincular el mismo destino no borra la salida',()=>{
  const phone='34600111222',origin='club@g.us',destination='school@g.us';
  let state={baseline:[],pending:[],results:[],syncMissing:true,mappings:{temporada:origin,'escuela-mj':destination}};
  captureMembershipEvent(state,{id:origin,action:'remove',participants:[`${phone}@s.whatsapp.net`]},undefined,1);
  state=reconcile(state,[`escuela-mj:${phone}`],2);
  assert.equal(nextJob(state,2).key,`escuela-mj:${phone}`);
  state=configureTargets(state,[`temporada:${phone}`],{temporada:origin,'escuela-mj':destination},{temporada:origin,'escuela-mj':destination});
  assert.ok(membershipBlock(state,origin,phone));assert.equal(nextJob(state),undefined);
});

test('identidad opaca no se inventa; bloquea altas e invitaciones solo en el WhatsApp afectado',()=>{
  const target='school@g.us',phone='34600111222';
  let state={baseline:[],pending:[],syncMissing:true,mappings:{'escuela-mj':target,'escuela-lx':'other@g.us'}};
  captureMembershipEvent(state,{id:target,action:'remove',participants:[{id:'999@lid'}]},undefined,1);
  state=reconcile(state,[`escuela-mj:${phone}`,`escuela-lx:${phone}`],2);
  assert.equal(state.pending[0].status,'revisar');assert.equal(nextJob(state,2).key,`escuela-lx:${phone}`);
  assert.equal(captureMembershipEvent(state,{id:'unlinked@g.us',action:'remove',participants:[`${phone}@s.whatsapp.net`]},undefined),false);
  assert.equal(captureMembershipEvent(state,{id:target,action:'promote',participants:[`${phone}@s.whatsapp.net`]},undefined),false);
});
