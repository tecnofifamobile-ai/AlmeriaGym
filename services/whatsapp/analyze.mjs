import { CONTACTOS_PROTEGIDOS } from './exportacion.ts';
import { participantPhone } from './sync.mjs';
import { contactScope } from './contact-scope.mjs';
import { membershipBlock } from './membership.mjs';

export async function readGroupPhones(sock, metadata) {
  const phones = new Set();
  const members = [];
  let unresolved = 0;
  for (const p of metadata.participants) {
    const phone = participantPhone(p) || participantPhone({ phoneNumber: await sock.signalRepository.lidMapping.getPNForLID(p.id) });
    if (phone) { phones.add(phone); members.push({ phone, jid: p.id, admin: Boolean(p.admin) }); } else unresolved++;
  }
  return { phones: [...phones], members, unresolved,
    complete: unresolved === 0 && (metadata.size == null || metadata.size === metadata.participants.length), total: metadata.size ?? metadata.participants.length };
}

export function compareGroup(roster, category, reading, state={}) {
  const selected = roster.grupos.find(g => g.id === category);
  if (!selected) throw new Error('Grupo no válido');
  const expected = new Map(selected.contactos.map(c => [c.telefono, c]));
  const actual = new Set(reading.phones);
  const protectedPhones = new Set(CONTACTOS_PROTEGIDOS.map(c => c.telefono));
  const contact = phone => {
    const scope = contactScope(roster, category, phone);
    return { telefono: phone, comun: protectedPhones.has(phone),
    ...(membershipBlock(state,(state.targets || state.mappings || {})[category],phone) ? {reincorporacionManual:true} : {}),
    otroGrupo: scope.otherGroup,
    altaAutomatica: expected.get(phone)?.altaAutomatica,
    ...(reading.members?.some(m => m.phone === phone && m.admin) ? { retiradaBloqueada: 'Administrador · conservado' }
      : scope.registered && !scope.otherGroup ? { retiradaBloqueada: 'Contacto registrado · conservado' } : {}),
    referencia: expected.get(phone)?.referencia,
    asignaciones: roster.grupos.flatMap(g => (g.contactos.find(c => c.telefono === phone)?.asignaciones || []).map(a => ({ ...a, categoria: g.nombre }))) };
  };
  return { category, fecha: new Date().toISOString(), complete: reading.complete, unresolved: reading.unresolved, total: reading.total,
    presentes: [...actual].filter(p => expected.has(p)).map(contact),
    extras: [...actual].filter(p => !expected.has(p) && !protectedPhones.has(p)).map(contact),
    faltan: reading.complete ? [...expected.keys()].filter(p => !actual.has(p)).map(contact) : null,
    protegidos: CONTACTOS_PROTEGIDOS.map(c => ({ ...contact(c.telefono), referencia: `${c.nombre} — ${c.cargo}`, presente: actual.has(c.telefono) })),
    sinTelefono: roster.sinTelefono || [],
    avisos: [...roster.avisos, ...(roster.sinClasificar.length ? ['Hay matrículas sin categoría reconocida; revisa los extras antes de actuar.'] : [])] };
}
