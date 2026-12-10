import { randomUUID } from 'node:crypto';

// Destination + phone, independent of enrollment and the bounded activity list.
// Never clear a departure merely because the profile, category or session changes.
const groupState = (state, target) => (state.membership ||= {})[target] ||= { present: [], left: {} };
export function membershipBlock(state, target, phone) {
  const group = state.membership?.[target];
  const left = group?.left[phone];
  return left || group?.unresolved;
}

export function recordMembershipRemoval(state, target, phone, now=Date.now()) {
  if (!target?.endsWith('@g.us')) throw new Error('Destino no válido');
  const group = groupState(state, target);
  const record = { id: randomUUID(), date: new Date(now).toISOString(),
    reason: phone ? 'Salida del WhatsApp detectada: reincorporación solo mediante verificación y confirmación.'
      : 'Salida con identidad incompleta: las incorporaciones requieren verificación y confirmación.' };
  if (phone) {
    if (!/^\d{8,15}$/.test(phone)) throw new Error('Teléfono no válido');
    group.left[phone] = record;
    group.present = group.present.filter(p=>p!==phone);
  } else group.unresolved = record;
  return record;
}

export function captureMembershipEvent(state,event,reading,now=Date.now()) {
  if(!['add','remove'].includes(event.action) || !Object.values(state.targets || state.mappings || {}).includes(event.id)) return false;
  for(const participant of event.participants?.length?event.participants:[null]) {
    const p=typeof participant==='string'?{id:participant}:participant;
    const phone=[p?.phoneNumber,p?.id].find(jid=>/^\d+(?::\d+)?@s\.whatsapp\.net$/.test(jid || ''))?.split('@')[0].split(':')[0]
      || reading?.members?.find(m=>m.jid===p?.id)?.phone;
    const group=groupState(state,event.id);
    if(event.action==='add') {
      if(phone && !group.present.includes(phone)) group.present.push(phone);
    } else if(!phone || !group.left[phone] || group.present.includes(phone)) recordMembershipRemoval(state,event.id,phone,now);
  }
  return true;
}

// Complete snapshots also catch departures missed while disconnected or offline.
// Incomplete readings must never replace the last known membership.
export function observeMembership(state, target, reading, confirmed=[], now=Date.now()) {
  if (!reading.complete) return;
  const group = groupState(state, target);
  const current = new Set(reading.phones);
  for (const phone of group.present) if (!current.has(phone)) recordMembershipRemoval(state,target,phone,now);
  for (const phone of confirmed) if (!current.has(phone) && !group.left[phone]) recordMembershipRemoval(state,target,phone,now);
  group.present = [...current];
}

export function automaticAdditionAllowed(state, category, phone) {
  return !membershipBlock(state,(state.targets || state.mappings || {})[category],phone);
}
