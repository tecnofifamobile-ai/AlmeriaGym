import test from 'node:test';
import assert from 'node:assert/strict';
import { cachedPreview } from '../src/lib/whatsapp/cached-preview';
import { currentAdditions, reviewTiming } from '../src/lib/whatsapp/review-state';
import type { PanelSnapshot, VerificationPlan } from '../src/lib/whatsapp/panel-types';

const snapshot = {status:{pending:[{key:'escuela-lx:34612345678',reason:'WhatsApp no confirmó el alta (403)'}]},reports:{'escuela-lx':{
  fecha:'2026-10-15T20:00:00Z',whatsappAt:'2026-10-15T19:59:00Z',faltan:[{telefono:'34612345678',comun:false}],
  extras:[{telefono:'34687654321',comun:false,retiradaBloqueada:'Contacto registrado · conservado'},{telefono:'34611111111',comun:false}],
}}} as unknown as PanelSnapshot;

test('la lista se muestra inmediatamente, pero una copia guardada nunca puede autorizar retiradas',()=>{
  const plan=cachedPreview(snapshot,'escuela-lx')!;
  assert.equal(plan.status,'loading');assert.equal(plan.fingerprint,undefined);assert.equal(plan.removalLimit,0);
  assert.equal(plan.readingAt,Date.parse('2026-10-15T19:59:00Z'));
  assert.deepEqual(plan.jobs.map(j=>j.phone),['34611111111']);
  assert.deepEqual(plan.preserved?.map(j=>j.phone),['34687654321']);
  assert.match(plan.additions![0].reason!,/403/);
});
test('la copia de un grupo no utiliza teléfonos de otro',()=>{
  assert.equal(cachedPreview(snapshot,'escuela-mj'),undefined);
  assert.equal(cachedPreview(snapshot,'escuela-v'),undefined);
});

test('la fecha guardada no inventa caducidad; una propuesta envejece y no vuelve a mostrar veinte minutos',()=>{
  const now=2000000000000;
  assert.deepEqual(reviewTiming(cachedPreview(snapshot,'escuela-lx'),now),{loading:true,expired:false,stale:false,remainingMinutes:undefined});
  const plan={status:'preview',readingAt:now,expiresAt:now+1200000} as VerificationPlan;
  assert.equal(reviewTiming(plan,now).remainingMinutes,20);
  assert.equal(reviewTiming(plan,now+120000).remainingMinutes,18);
  assert.equal(reviewTiming(plan,now+300001).stale,true);
  assert.equal(reviewTiming(plan,now+1200000).expired,true);
  assert.equal(reviewTiming({...plan,readingAt:undefined},now).stale,true);
});

test('las invitaciones entregadas se reflejan en una propuesta abierta y un contacto incorporado desaparece de faltantes',()=>{
  const saved=cachedPreview(snapshot,'escuela-lx')!;
  const updated=structuredClone(snapshot);
  updated.reports['escuela-lx']!.presentes=[];
  updated.status.pending[0].reason='Invitación entregada; pendiente de que el tutor se una';
  assert.match(currentAdditions(saved,updated,'escuela-lx')[0].reason!,/Invitación entregada/);
  assert.match(saved.additions![0].reason!,/403/);
  updated.reports['escuela-lx']!.presentes=[{telefono:'34612345678',comun:false,asignaciones:[]}];
  assert.deepEqual(currentAdditions(saved,updated,'escuela-lx'),[]);
});

test('una salida muestra reincorporación manual en la copia, pero no permite autorizar sin propuesta comprobada',()=>{
  const updated=structuredClone(snapshot);
  updated.reports['escuela-lx']!.faltan![0].reincorporacionManual=true;
  const plan=cachedPreview(updated,'escuela-lx')!;
  assert.equal(plan.additions![0].manual,true);assert.equal(plan.fingerprint,undefined);
  updated.reports['escuela-lx']!.presentes=[];
  assert.equal(currentAdditions(plan,updated,'escuela-lx')[0].manual,true);
});
