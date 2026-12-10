import test from 'node:test';
import assert from 'node:assert/strict';
import { privacyInvitation, invitationTarget, studentNames, invitationText, invitationKey, sendInvitationOnce, invitationReceipt, settleInvitations } from './invitations.mjs';

const phone = '34000000006', group = '123@g.us', code = 'Abcdefghijklmnopqrstuv';
const response = () => ({ status: '403', jid: `${phone}@s.whatsapp.net`, content: {
  tag: 'participant', attrs: { jid: `${phone}@s.whatsapp.net`, error: '403' },
  content: [{ tag: 'add_request', attrs: { code, expiration: '2000000000' } }],
} });
const now = 1900000000000;

test('403 confirmado permite una invitación normal, incluso histórico; nunca se deduce una causa ni se repite',()=>{
  const state={mappings:{'escuela-lx':group}},job={key:`escuela-lx:${phone}`,status:'revisar',reason:'WhatsApp no confirmó el alta (403)'};
  assert.equal(invitationTarget(job,state),group);
  assert.equal(invitationTarget({...job,reason:'Error de conexión'},state),null);
  assert.equal(invitationTarget({...job,lastAddStatus:'403',reason:'Alta rechazada'},state),group);
  assert.equal(invitationTarget(job,{...state,invitations:{[invitationKey(group,phone)]:{status:'revisar'}}}),null);
  assert.equal(invitationTarget({...job,key:'escuela-lx:34000000003'},state),null);
  assert.equal(invitationTarget(job,{mappings:{}}),null);
});

test('solo la respuesta de invitación individual vigente permite invitar', () => {
  assert.equal(privacyInvitation(response(), phone, {}, phone, now), true);
  for (const result of [{ status: '403' }, { ...response(), status: '401' }, { ...response(), content: { tag: 'participant', content: [] } }])
    assert.equal(privacyInvitation(result, phone, {}, phone, now), false);
  assert.equal(privacyInvitation(response(), phone, {}, '34999999999', now), false);
  assert.equal(privacyInvitation(response(), phone, { isCommunity: true }, phone, now), false);
  assert.equal(privacyInvitation(response(), phone, { isCommunityAnnounce: true }, phone, now), false);
  assert.equal(privacyInvitation(response(), phone, {}, phone, 2100000000000), false);
});

test('nombres de la categoría elegida, varios hijos sin duplicados y protegidos excluidos', () => {
  const roster = { grupos: [
    { id: 'escuela-lx', contactos: [{ telefono: phone, asignaciones: [{ alumno: 'Alejandra Hidalgo Manzano' }, { alumno: 'Leire Rello' }, { alumno: 'Alejandra Hidalgo Manzano' }] },
      { telefono: '34000000003', asignaciones: [{ alumno: 'Nombre' }] }] },
    { id: 'temporada', contactos: [{ telefono: phone, asignaciones: [{ alumno: 'Otro grupo' }] }] },
  ] };
  assert.deepEqual(studentNames(roster, 'escuela-lx', phone), ['Alejandra Hidalgo Manzano', 'Leire Rello']);
  assert.deepEqual(studentNames(roster, 'escuela-lx', '34000000003'), []);
  assert.deepEqual(studentNames(roster, 'escuela-v', phone), []);
  const text = invitationText(studentNames(roster, 'escuela-lx', phone), code);
  assert.match(text, /Alejandra Hidalgo Manzano y Leire Rello:/);
  assert.match(text, /https:\/\/chat.whatsapp.com\/Abcdefghijklmnopqrstuv/);
  assert.match(text, /No es necesario responder/);
  assert.doesNotMatch(text, /PRUEBA AcroStella|Ayudante, este es un mensaje de prueba/);
  assert.throws(() => invitationText([], code));
  assert.throws(() => invitationText(['Ana'], 'https://otro.invalid'));
});

test('el registro se sincroniza antes del envío y bloquea duplicados tras reinicio', async () => {
  const state = {}, key = invitationKey(group, phone), order = [];
  const args = { state, key, group, phone, now, messageId: 'ID', text: invitationText(['Alejandra'], code),
    save: async () => { order.push('save'); },
    send: async (jid, content, options) => {
      assert.equal(order[0], 'save'); assert.equal(jid, `${phone}@s.whatsapp.net`);
      assert.equal(content.linkPreview, null); assert.equal(options.messageId, 'ID');
      order.push('send'); return { key: { id: 'ID' } };
    } };
  assert.equal((await sendInvitationOnce(args)).status, 'enviado');
  assert.deepEqual(order, ['save', 'send', 'save']);
  const restarted = JSON.parse(JSON.stringify(state));
  assert.equal((await sendInvitationOnce({ ...args, state: restarted, now: now + 120000 })).duplicate, true);
  assert.equal(order.filter(v => v === 'send').length, 1);
  assert.equal(JSON.stringify(state).includes(code), false);
  assert.notEqual(invitationKey(group, phone, true), key);
});

test('un fallo de disco no envía; un timeout de envío nunca se reintenta automáticamente', async () => {
  let sends = 0;
  const args = { key: 'key', group, phone, messageId: 'ID', now, text: 'mensaje', send: async () => { sends++; throw new Error('timeout'); } };
  await assert.rejects(sendInvitationOnce({ ...args, state: {}, save: async () => { throw new Error('disco'); } }));
  assert.equal(sends, 0);
  const state = {};
  assert.equal((await sendInvitationOnce({ ...args, state, save: async () => {} })).status, 'revisar');
  await sendInvitationOnce({ ...args, state: JSON.parse(JSON.stringify(state)), now: now + 120000, save: async () => {} });
  assert.equal(sends, 1);
});

test('confirmación y entrega son distintas; un ERROR durante el envío se conserva', async () => {
  const state = {};
  const args = { state, key: 'key', group, phone, messageId: 'ID', now, text: 'mensaje', save: async () => {},
    send: async () => { invitationReceipt(state, 'ID', 0); return { key: { id: 'ID' } }; } };
  assert.equal((await sendInvitationOnce(args)).status, 'revisar');
  assert.equal(invitationReceipt(state, 'unrelated', 3), false);
  assert.equal(invitationReceipt(state, 'ID', 2), true);
  assert.equal(state.invitations.key.status, 'confirmado');
  assert.equal(state.invitations.key.ack, 2);
  invitationReceipt(state, 'ID', 3);
  invitationReceipt(state, 'ID', 1);
  assert.equal(state.invitations.key.ack, 3);
});

test('invitaciones respetan el minuto compartido con las altas', async () => {
  const state = { lastAttemptAt: now - 1000 };
  await assert.rejects(sendInvitationOnce({ state, key: 'key', group, phone, messageId: 'ID', now,
    save: async () => {}, send: async () => { assert.fail('no debe enviar'); } }), /Espera un minuto/);
  assert.equal(state.invitations.key, undefined);
});

test('un reinicio entre envío y actualización del pendiente restaura el estado sin reenviar', () => {
  const key = invitationKey(group, phone);
  for (const status of ['reservado', 'enviado', 'confirmado', 'revisar']) {
    const state = { pending: [{ key: `escuela-lx:${phone}`, status: 'revisar', privacyGroup: group, privacyUntil: now }],
      invitations: { [key]: { status, ack: status === 'confirmado' ? 3 : 0 } } };
    settleInvitations(state);
    assert.equal(state.pending[0].privacyGroup, undefined);
    assert.equal(state.pending[0].privacyUntil, undefined);
    assert.match(state.pending[0].reason, status === 'reservado' || status === 'revisar' ? /sin confirmación/ : /pendiente de que el tutor se una/);
  }
});
