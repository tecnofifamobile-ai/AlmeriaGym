import { CONTACTOS_PROTEGIDOS } from './exportacion.ts';
import { automaticAdditionAllowed, membershipBlock } from './membership.mjs';
export const CATEGORIES = ['escuela-mj', 'escuela-lx', 'escuela-v', 'temporada'];
const protectedKey = key => CONTACTOS_PROTEGIDOS.some(c => key.split(':')[1] === c.telefono);

export function desiredKeys(payload) {
  if (!payload || !Array.isArray(payload.grupos) || payload.grupos.length !== 4) throw new Error('Respuesta de AcroStella incompleta');
  const ids = new Set();
  const keys = [];
  for (const group of payload.grupos) {
    if (!CATEGORIES.includes(group.id) || ids.has(group.id) || !Array.isArray(group.telefonos) || group.telefonos.length > 1000) throw new Error('Grupos no válidos');
    ids.add(group.id);
    for (const phone of group.telefonos) {
      if (typeof phone !== 'string' || !/^\d{8,15}$/.test(phone)) throw new Error('Teléfono no válido');
      keys.push(`${group.id}:${phone}`);
    }
  }
  return [...new Set(keys)];
}

export function reconcile(state, keys, now = Date.now()) {
  const desired = new Set(keys);
  // Cancel stale pending additions. Never remove anyone from WhatsApp.
  const pending = state.pending.filter(job => desired.has(job.key) && !protectedKey(job.key));
  for (const job of pending) {
    const [category,phone]=job.key.split(':');
    const block=membershipBlock(state,(state.targets || state.mappings || {})[category],phone);
    if(block) {job.status='revisar';job.reason=block.reason;delete job.privacyGroup;delete job.privacyUntil;}
  }
  const previous = new Set(state.baseline || []);
  if (state.baseline !== null) {
    for (const key of keys) {
      if (!protectedKey(key) && !previous.has(key) && !pending.some(job => job.key === key)) {
        const [category,phone]=key.split(':');
        const block=membershipBlock(state,(state.targets || state.mappings || {})[category],phone);
        pending.push({ key, attempts: 0, nextAt: now, status: block?'revisar':'pendiente',...(block?{reason:block.reason}:{}) });
      }
    }
  }
  return { ...state, baseline: keys, pending };
}

export function reconcileMissing(state, report, now = Date.now()) {
  if (!state.syncMissing || !report.complete) return state;
  const present = new Set(report.presentes.map(c => `${report.category}:${c.telefono}`));
  const pending = state.pending.filter(j => !present.has(j.key) && !protectedKey(j.key));
  for (const contact of report.faltan) {
    if (contact.altaAutomatica === false) continue;
    const key = `${report.category}:${contact.telefono}`;
    if (protectedKey(key)) continue;
    if (pending.some(j => j.key === key)) continue;
    const uncertain = report.avisos.some(a => a.includes(contact.telefono));
    const previouslyAdded = state.results?.some(r => r.key === key && r.status === 'Confirmado');
    const block=membershipBlock(state,(state.targets || state.mappings || {})[report.category],contact.telefono);
    pending.push({ key, attempts: 0, nextAt: now, status: uncertain || previouslyAdded || block ? 'revisar' : 'pendiente',
      ...(block ? {reason:block.reason} : uncertain ? { reason: 'Confirma el prefijo del teléfono antes de añadirlo' }
        : previouslyAdded ? { reason: 'Ya se añadió y ahora no está: revisa antes de volver a incorporarlo' } : {}) });
  }
  return { ...state, pending };
}

export function participantPhone(participant) {
  // LIDs are opaque. Only explicit phone-number JIDs are interpreted as phones.
  for (const jid of [participant.phoneNumber, participant.id]) {
    if (typeof jid === 'string' && /^\d+(?::\d+)?@s\.whatsapp\.net$/.test(jid)) return jid.split('@')[0].split(':')[0];
  }
  return null;
}

export function configureTargets(state, keys, targets, mappings) {
  const previous = state.targets || state.mappings;
  const changed = CATEGORIES.filter(id => previous[id] !== targets[id]);
  // Reassigning one category must not discard another category's pending jobs.
  const baseline = state.baseline === null ? keys : [
    ...state.baseline.filter(key => !changed.includes(key.split(':')[0])),
    ...keys.filter(key => changed.includes(key.split(':')[0])),
  ];
  return reconcile({ ...state, targets, mappings, baseline,
    ...(state.departureBindings ? {departureBindings:{...state.departureBindings,...Object.fromEntries(changed.map(id=>[id,{target:targets[id],since:Date.now()}]))}} : {}),
    pending: state.pending.filter(job => !changed.includes(job.key.split(':')[0])) }, keys);
}

export function nextJob(state, now = Date.now()) {
  return state.pending.find(j => !protectedKey(j.key) && state.mappings[j.key.split(':')[0]] && automaticAdditionAllowed(state,...j.key.split(':')) && j.nextAt <= now && j.status === 'pendiente');
}
