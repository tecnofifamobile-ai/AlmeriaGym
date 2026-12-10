import { CONTACTOS_PROTEGIDOS } from './exportacion.ts';
import { automaticAdditionAllowed } from './membership.mjs';

// Responsable authorized a normal one-off invitation after a rejected addition.
// A 403 is not described as proof of privacy; invite() revalidates admin, roster and link.
export function invitationTarget(job,state) {
  const [category,phone]=job.key.split(':');
  const target=state.mappings[category];
  const rejected=String(job.lastAddStatus)==='403' || /^WhatsApp no confirmó el alta \(403\)$/.test(job.reason || '');
  if(job.status!=='revisar' || !rejected || !target?.endsWith('@g.us') || !/^\d{8,15}$/.test(phone) || !automaticAdditionAllowed(state,category,phone) ||
    CONTACTOS_PROTEGIDOS.some(c=>c.telefono===phone) || (job.privacyGroup && job.privacyGroup!==target) || state.invitations?.[invitationKey(target,phone)]) return null;
  return target;
}

// A generic 403 is insufficient. Require the participant-specific invitation
// response from a normal group; community/admin errors must remain for review.
export function privacyInvitation(result, phone, metadata, resolvedPhone, now = Date.now()) {
  const node = result?.content;
  const request = Array.isArray(node?.content) && node.content.find(c => c.tag === 'add_request');
  return Boolean(!metadata.isCommunity && !metadata.isCommunityAnnounce &&
    String(result?.status) === '403' && resolvedPhone === phone &&
    node?.tag === 'participant' && node.attrs?.jid === result.jid &&
    String(node.attrs?.error) === '403' &&
    typeof request?.attrs?.code === 'string' && /^[A-Za-z0-9_-]{16,256}$/.test(request.attrs.code) &&
    /^\d+$/.test(String(request.attrs.expiration)) && Number(request.attrs.expiration) * 1000 > now);
}

export function studentNames(roster, category, phone) {
  const contact = roster.grupos.find(g => g.id === category)?.contactos.find(c => c.telefono === phone);
  if (!contact || contact.comun || CONTACTOS_PROTEGIDOS.some(c => c.telefono === phone)) return [];
  const names = contact.asignaciones.map(a => a.alumno?.trim()).filter(Boolean);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'es'));
}

export function invitationText(names, code) {
  if (!Array.isArray(names) || !names.length || names.some(n => typeof n !== 'string' || !n.trim() || /[\r\n]/.test(n))) throw new Error('Falta identificar al gimnasta');
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{16,256}$/.test(code)) throw new Error('Enlace de grupo no válido');
  const students = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
  return `Estimado/a tutor/a de ${students}:\n\nCon el fin de recibir avisos e información sobre los entrenamientos de su hijo/a, es importante que forme parte del grupo de WhatsApp correspondiente al CD Stella Maris.\n\nPuede unirse desde el enlace adjunto:\nhttps://chat.whatsapp.com/${code}\n\nNo es necesario responder a este mensaje; basta con abrir el enlace y pulsar «Unirme al grupo».\n\nMuchas gracias.\nSección de Gimnasia Acrobática · CD Stella Maris`;
}

export function invitationKey(group, phone, test = false) {
  // Second, separately authorized test on 15 October; preserve the old test-v1 journal.
  return `${test ? 'test-20261015-v2:' : ''}${group}:${phone}`;
}

export function settleInvitations(state) {
  for (const job of state.pending) {
    if (!job.privacyGroup) continue;
    const record = state.invitations?.[invitationKey(job.privacyGroup, job.key.split(':')[1])];
    if (!record) continue;
    job.reason = record.status === 'reservado' || record.status === 'revisar'
      ? 'Invitación sin confirmación; revisa antes de volver a enviar'
      : record.ack >= 3 ? 'Invitación entregada; pendiente de que el tutor se una'
        : 'Invitación enviada; pendiente de que el tutor se una';
    delete job.privacyGroup; delete job.privacyUntil;
  }
}

// Persist before sending. Even ambiguous outcomes never trigger an automatic
// second send after a restart. Keep the journal when an enrollment is removed.
export async function sendInvitationOnce({ state, save, key, group, phone, text, messageId, send, now = Date.now() }) {
  state.invitations ||= {};
  if (state.invitations[key]) return { duplicate: true, ...state.invitations[key] };
  if (now - (state.lastAttemptAt || 0) < 60000) throw new Error('Espera un minuto desde la última operación');
  const record = { group, phone, messageId, date: new Date(now).toISOString(), status: 'reservado', ack: 0 };
  state.invitations[key] = record;
  state.lastAttemptAt = now;
  await save();
  try {
    const sent = await send(`${phone}@s.whatsapp.net`, { text, linkPreview: null }, { messageId });
    if (sent?.key?.id !== messageId) throw new Error('Envío sin identificador confirmado');
    record.status = record.ack >= 2 ? 'confirmado' : record.failed ? 'revisar' : 'enviado';
  } catch {
    record.status = record.ack >= 2 ? 'confirmado' : 'revisar';
    // No raw error, message body, invite token or URL in persisted/public data.
  }
  await save();
  return record;
}

export function invitationReceipt(state, id, ack) {
  if (!id || !Number.isInteger(ack) || ack < 0 || ack > 5) return false;
  const record = Object.values(state.invitations || {}).find(r => r.messageId === id);
  if (!record) return false;
  if (ack === 0 && record.ack === 0) { record.status = 'revisar'; record.failed = true; }
  else if (ack > record.ack) {
    record.ack = ack;
    if (ack >= 2) record.status = 'confirmado';
  } else return false;
  return true;
}
