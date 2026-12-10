import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { departureDecision,executeDeparture } from './departures.mjs';
import { readDeadline } from './read-deadline.mjs';

const now=Date.now(),phone='34612345678',target='123-456@g.us';
const state=()=>({enabled:true,inspectionOnly:false,targets:{'escuela-lx':target},mappings:{'escuela-lx':target},departureBindings:{'escuela-lx':{target,since:now-60000}}});
const event=()=>({id:'event',student_id:'student',group_id:'school',phone,reason:'unenroll',created_at:new Date(now).toISOString(),groups_snapshot:[{id:'school',nombre:'Escuela L&X'}]});
const roster=()=>({conservados:[{id:'escuela-lx',contactos:[]}],matriculas:[],sinClasificar:[]});
const member={phone,jid:`${phone}@s.whatsapp.net`,admin:false};
const reading={phones:[phone],members:[member],complete:true,unresolved:0,total:1};
const metadata={id:target,participants:[{id:'111@s.whatsapp.net',admin:'admin'}]};
const user={id:'111@s.whatsapp.net'};
const snapshot=async()=>({roster:roster(),reading,metadata,user});

test('solo una baja explícita futura permite retirada; extras, cambios de teléfono e inactivación no',()=>{
  assert.equal(departureDecision(event(),state(),roster()).target,target);
  for(const reason of ['inactive','archive','phone-update','extra','schedule']) assert.equal(departureDecision({...event(),reason},state(),roster()).status,'review');
  const sql=readFileSync(new URL('../../supabase/migrations/20261015204621_whatsapp_explicit_departures.sql',import.meta.url),'utf8');
  assert.match(sql,/whatsapp_explicit_profile_departure before delete on public.gimnastas/);
  assert.doesNotMatch(sql,/before .*update of activo/i);
  assert.match(sql,/new.grupo_id is not distinct from old.grupo_id then return new/);
});
test('conserva contactos compartidos, secundarios y matrículas de perfiles inactivos',()=>{
  const r=roster();r.conservados[0].contactos=[{telefono:phone}];
  assert.equal(departureDecision(event(),state(),r).status,'cancelled');
  const returned=roster();returned.matriculas=[{grupoId:'school',gimnastaId:'student'}];
  assert.equal(departureDecision(event(),state(),returned).status,'cancelled');
  assert.equal(departureDecision({...event(),phone:'+34000000002'},state(),roster()).status,'cancelled');
  assert.equal(departureDecision({...event(),phone:'+34000000005'},state(),roster()).status,'cancelled');
});
test('sin referencia previa, eventos caducados o destino cambiado quedan para revisión',()=>{
  const s=state();s.departureBindings['escuela-lx'].target='999@g.us';
  assert.equal(departureDecision(event(),s,roster()).status,'review');
  assert.equal(departureDecision({...event(),created_at:new Date(now-90000000).toISOString()},state(),roster()).status,'review');
  const fresh=state();fresh.departureBindings['escuela-lx'].since=now+1000;
  assert.equal(departureDecision(event(),fresh,roster()).status,'review');
});
test('baja confirmada con reserva durable y minuto compartido antes de enviar',async()=>{
  const order=[],s=state();
  await executeDeparture({event:event(),state:s,snapshot,save:async()=>order.push('save'),claim:async()=>{order.push('claim');return true;},
    mutate:async(g,jid)=>{assert.deepEqual(order,['save','claim']);assert.equal(g,target);assert.equal(jid,member.jid);order.push('remove');return {status:200};},
    readAfter:async()=>({...reading,phones:[],members:[],total:0}),finish:async(status)=>order.push(status)});
  assert.deepEqual(order,['save','claim','remove','completed']);
  await executeDeparture({event:event(),state:s,snapshot:async()=>assert.fail('respetar minuto')});
});
test('readmisión antes de enviar, pérdida de permisos, admin o lectura incompleta no retiran',async()=>{
  for(const change of [{reading:{...reading,complete:false}},{metadata:{...metadata,participants:[]}},{reading:{...reading,members:[{...member,admin:true}]}}]) {
    await executeDeparture({event:event(),state:state(),snapshot:async()=>({...await snapshot(),...change}),finish:async()=>{},mutate:async()=>assert.fail('no retirar')});
  }
  let reads=0;
  await executeDeparture({event:event(),state:state(),snapshot:async()=>{const data=await snapshot();if(reads++) data.roster.matriculas=[{grupoId:'school',gimnastaId:'student'}];return data;},save:async()=>{},claim:async()=>true,finish:async(s)=>assert.equal(s,'cancelled'),mutate:async()=>assert.fail('readmitido')});
});
test('timeout después de reservar queda para revisión; no se simulan retiradas reales',async()=>{
  const statuses=[];
  await executeDeparture({event:event(),state:state(),snapshot,save:async()=>{},claim:async()=>true,mutate:async()=>{throw new Error('timeout');},finish:async(s)=>statuses.push(s)});
  assert.deepEqual(statuses,['review']);
  await executeDeparture({event:event(),state:{...state(),inspectionOnly:true},snapshot:async()=>assert.fail('pausado')});
});
test('una lectura bloqueada termina con error explícito, sin dejar una propuesta cargando',async()=>{
  await assert.rejects(readDeadline(new Promise(()=>{}),5),/tardó demasiado/);
  assert.equal(await readDeadline(Promise.resolve('lista'),50),'lista');
});
