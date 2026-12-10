import { setDefaultResultOrder } from 'node:dns';
import { createServer } from 'node:http';
import { mkdir, readFile, open, rename } from 'node:fs/promises';
import { join } from 'node:path';
import makeWASocket, { DisconnectReason, useMultiFileAuthState, jidNormalizedUser, generateMessageIDV2 } from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import { CATEGORIES, desiredKeys, reconcile, reconcileMissing, configureTargets, nextJob } from './sync.mjs';
import { rosterReader } from './roster.mjs';
import { compareGroup, readGroupPhones } from './analyze.mjs';
import { participantPhone } from './sync.mjs';
import { privacyInvitation, invitationTarget, studentNames, invitationText, invitationKey, sendInvitationOnce, invitationReceipt, settleInvitations } from './invitations.mjs';
import { isOperatorAdmin, createVerification, appendVerification, approveVerification, holdsCategory, nextApprovedChange, executeApprovedChange } from './verification.mjs';
import { refreshSignal } from './refresh.mjs';
import { photoAccess } from './photo-access.ts';
import { departureDecision, executeDeparture } from './departures.mjs';
import { verificationSnapshot } from './read-deadline.mjs';
import { automaticAdditionAllowed, observeMembership, captureMembershipEvent } from './membership.mjs';

setDefaultResultOrder('ipv6first');
const root = process.env.STATE_DIR || '/var/lib/acrostella-whatsapp';
await mkdir(root, { recursive: true, mode: 0o700 });
const file = join(root, 'state.json');
const readRoster = rosterReader(process.env.WHATSAPP_DATABASE_URL);
let state;
try {
  state = JSON.parse(await readFile(file, 'utf8'));
  if (state.version !== 1 || !Array.isArray(state.pending) || !state.mappings) throw new Error('Estado no válido');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  state = { version: 1, enabled: false, baseline: null, pending: [], mappings: {}, results: [] };
}
// Fail closed during rollout and maintenance. No WhatsApp socket is opened in this mode.
state.inspectionOnly = process.env.WHATSAPP_INSPECTION_ONLY !== '0';
state.invitationsEnabled = process.env.WHATSAPP_INVITATIONS_ENABLED === '1';
// Establish a destination epoch; old events cannot be replayed against a new mapping.
state.departureBindings ||= Object.fromEntries(CATEGORIES.filter(id=>(state.targets || state.mappings)[id]).map(id=>[id,{target:(state.targets || state.mappings)[id],since:Date.now()}]));
state.departuresPending = true;
nextApprovedChange(state); // Invalidate old batches lacking individual approval, without contacting WhatsApp.
let writes = Promise.resolve();
function save() {
  const content = JSON.stringify(state);
  writes = writes.then(async () => {
    const handle = await open(`${file}.tmp`, 'w', 0o600);
    try { await handle.writeFile(content); await handle.sync(); } finally { await handle.close(); }
    await rename(`${file}.tmp`, file);
    const dir = await open(root, 'r');
    try { await dir.sync(); } finally { await dir.close(); }
  });
  return writes;
}
await save();
await readRoster.departures.recover();
await readRoster.panel.recover();
let sock, qrImage = null, qrAt = null, connected = false, connecting = false, busy = false;
let lastError = '', lastRead = null, groups = [];
const refresh = refreshSignal();
let profiles = [], profilesAt = null, listenerReady = false, wakeTimer;
const reports = new Map();
try {
  const cached = JSON.parse(await readFile(join(root, 'reports.json'), 'utf8'));
  for (const [id, value] of Object.entries(cached)) if (CATEGORIES.includes(id) && value.target === (state.targets || state.mappings)[id]) reports.set(id, value);
} catch (error) { if (error.code !== 'ENOENT') lastError = 'No se pudo restaurar la última lectura'; }
// Seed existing saved readings before opening the socket; never overwrite a newer journal.
for(const [,cached] of reports) if(!state.membership?.[cached.target]) observeMembership(state,cached.target,cached.reading);
await save();
async function saveReports() {
  const handle = await open(join(root, 'reports.json.tmp'), 'w', 0o600);
  try { await handle.writeFile(JSON.stringify(Object.fromEntries(reports))); await handle.sync(); } finally { await handle.close(); }
  await rename(join(root, 'reports.json.tmp'), join(root, 'reports.json'));
}
function wake() {
  refresh.request();
  if (!wakeTimer) wakeTimer = setTimeout(() => { wakeTimer = null; poll().catch(() => { lastError = 'No se pudo actualizar la matrícula'; }); }, 1500);
}
const logger = pino({ level: 'silent' }); // Never log QR, credentials or messages.
let reconnectAttempts = 0;

function statusData() {
  return { connected, enabled: state.enabled, inspectionOnly: state.inspectionOnly, invitationsEnabled:state.invitationsEnabled, safetyVersion: 3, syncMissing: Boolean(state.syncMissing),
    qr: qrAt && Date.now()-new Date(qrAt).getTime() < 60000 ? qrImage : null, qrAt,
    error: lastError, lastRead, profilesAt, listenerReady, mappings: state.mappings,
    targets: state.targets || state.mappings,
    pending: state.pending.map(({ key, attempts, nextAt, status, reason }) => ({ key, attempts, nextAt, status, reason })),
    results: state.results.slice(0,20), permissions: state.permissions || {}, departures: state.departureResults || [],
    verifications: (state.verifications || []).slice(-20).map(({ id, version, category, requestedAt, status, reason, jobs, additions, preserved, fingerprint, expiresAt, readingAt, block, removalBlock, removalLimit }) =>
      ({ id, version, category, requestedAt, status, reason, fingerprint, expiresAt, readingAt, block, removalBlock, removalLimit, preserved,
        additions: additions?.map(({phone,status,reason,date,blocked,manual})=>({phone,status,reason,date,blocked,manual})),
        jobs: jobs.map(({ phone, status, reason, date }) => ({ phone, status, reason, date })) })) };
}
function publishWebPanel() {
  return readRoster.panel.publish(statusData(), { profiles,
    reports: Object.fromEntries([...reports].filter(([id,value]) => (state.targets || state.mappings)[id] === value.target).map(([id,value]) => [id,value.report]))
  }).catch(() => { console.warn('No se pudo actualizar el panel web; se conserva la última lectura.'); });
}
let commandsBusy = false, commandsWaiting = false;
function recordInvitationAck(id, ack) {
  if (!invitationReceipt(state, id, ack)) return;
  const record = Object.values(state.invitations).find(r => r.messageId === id);
  for (const job of state.pending) {
    const [category, phone] = job.key.split(':');
    if (phone === record.phone && (state.targets || state.mappings)[category] === record.group) {
      job.reason = record.status === 'revisar' ? 'Invitación sin confirmación; revisa antes de volver a enviar'
        : record.ack >= 3 ? 'Invitación entregada; pendiente de que el tutor se una'
          : 'Invitación enviada; pendiente de que el tutor se una';
    }
  }
  void save().catch(() => { process.exit(1); });
}
async function processWebCommands() {
  if (commandsBusy) {commandsWaiting=true;return;}
  if (busy) {commandsWaiting=true;return;}
  commandsWaiting=false;
  commandsBusy = true;
  let processed=false;
  try {
    const command = await readRoster.panel.claim();
    if (!command) return;
    processed=true;
    try {
      if (command.action === 'refresh') wake();
      else if (command.action === 'preview') await prepareVerification(command);
      else if (command.action === 'apply') await applyVerification(command);
      else if (command.action === 'verify') throw new Error('Verificación antigua deshabilitada: abre la revisión previa');
      else if (command.action === 'connect') { reconnectAttempts = 0; await connect(true); }
      else throw new Error('Acción no válida');
      await readRoster.panel.finish(command.id);
    } catch (error) { await readRoster.panel.finish(command.id, ['verify','preview','apply'].includes(command.action) ? error.message : 'No se pudo completar la solicitud. Inténtalo de nuevo.'); }
    await publishWebPanel();
  } catch { console.warn('No se pudieron consultar las solicitudes del panel web.'); }
  finally { commandsBusy = false; if(processed || commandsWaiting) {commandsWaiting=false;void processWebCommands();} }
}

async function connect(relink = false) {
  if (state.inspectionOnly) throw new Error('Modo de revisión: conexión y operaciones de WhatsApp pausadas');
  if (connecting || connected) return;
  if (relink && state.loggedOut) {
    // Quarantine invalid credentials; keep group mappings, queue and budget unchanged.
    try { await rename(join(root, 'auth'), join(root, `auth-logged-out-${Date.now()}`)); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    state.loggedOut = false;
    state.resumeAfterRelink = Boolean(state.syncMissing && Object.values(state.mappings).some(Boolean));
    await save();
  }
  connecting = true;
  const { state: auth, saveCreds } = await useMultiFileAuthState(join(root, 'auth'));
  sock = makeWASocket({ auth, logger, syncFullHistory: false, shouldSyncHistoryMessage: () => false,
    markOnlineOnConnect: false, generateHighQualityLinkPreview: false,
    browser: ['AcroStella', 'Chrome', '1.0'], getMessage: async () => undefined });
  sock.ev.on('messages.update', updates => {
    for (const { key, update } of updates) if (key.fromMe) recordInvitationAck(key.id, update.status);
  });
  sock.ws.on('CB:ack,class:message', node => recordInvitationAck(node.attrs.id, node.attrs.error ? 0 : 2));
  sock.ev.on('group-participants.update', event => {
    const cached=[...reports.values()].find(r=>r.target===event.id);
    if(captureMembershipEvent(state,event,cached?.reading)) {
      void save().then(wake).catch(()=>{process.exit(1);});
    } else wake();
  });
  sock.ev.on('groups.update', wake);
  sock.ev.on('creds.update', () => saveCreds().catch(() => { lastError = 'No se pudo guardar la sesión'; sock.end(new Error('Persistencia fallida')); }));
  sock.ev.on('connection.update', async update => {
    if (update.qr) { qrImage = await QRCode.toDataURL(update.qr, { margin: 2, width: 320 }); qrAt = new Date().toISOString(); await publishWebPanel(); }
    if (update.connection === 'open') {
      connected = true; connecting = false; qrImage = null; reconnectAttempts = 0; lastError = '';
      if (state.resumeAfterRelink) { state.enabled = true; state.resumeAfterRelink = false; await save(); }
      wake();
      await publishWebPanel();
    }
    if (update.connection === 'close') {
      connected = false; connecting = false; qrImage = null;
      const code = update.lastDisconnect?.error?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        state.enabled = false; state.loggedOut = true; await save(); lastError = 'Sesión cerrada. Vuelve a vincular WhatsApp.';
      } else if (reconnectAttempts < 6) {
        reconnectAttempts++;
        setTimeout(() => connect().catch(() => { lastError = 'No se pudo reconectar'; }), Math.min(300000, 10000 * 2 ** reconnectAttempts));
      } else lastError = 'Conexión detenida tras varios fallos. Pulsa Vincular WhatsApp.';
      await publishWebPanel();
    }
  });
}

async function fetchRoster() {
  const keys = await readRoster();
  lastRead = new Date().toISOString();
  return keys;
}

function operatorIsAdmin(metadata) {
  return isOperatorAdmin(metadata, sock?.user);
}

function recordPermission(category, metadata) {
  const target = (state.targets || state.mappings)[category];
  const admin = metadata?.id === target ? operatorIsAdmin(metadata) : null;
  state.permissions ||= {};
  state.permissions[category] = { target, admin, checkedAt: new Date().toISOString() };
  state.mappings[category] = admin === true ? target : null;
  return admin === true;
}

const metadataForReview = metadata => ({id:metadata.id,subject:metadata.subject,isCommunity:metadata.isCommunity,isCommunityAnnounce:metadata.isCommunityAnnounce,
  participants:metadata.participants.map(({id,phoneNumber,admin})=>({id,phoneNumber,admin}))});

async function cacheReport(category, target, roster, metadata, reading) {
  observeMembership(state,target,reading,state.results.filter(r=>r.key.startsWith(category+':') && r.status==='Confirmado').map(r=>r.key.split(':')[1]));
  await save();
  const report = compareGroup(roster, category, reading, state);
  report.whatsapp = metadata.subject; report.whatsappAt = report.fecha;
  reports.set(category, { target, at: Date.now(), reading, metadata:metadataForReview(metadata), report });
  await saveReports();
}

async function prepareVerification(command) {
  if (!state.inspectionOnly && (!connected || !state.enabled)) throw new Error('WhatsApp desconectado o sincronización pausada');
  if (state.verifications?.some(b => b.id === command.id)) return; // No replay.
  if (state.verifications?.some(b => b.category === command.category && b.status === 'pendiente')) throw new Error('Este grupo ya tiene una verificación en curso');
  busy = true;
  try {
    const target = (state.targets || state.mappings)[command.category];
    if (!target || target !== command.target) throw new Error('La vinculación cambió; vuelve a verificar');
    const cached = reports.get(command.category);
    const {metadata,roster,reading,readingAt}=await verificationSnapshot({inspectionOnly:state.inspectionOnly,target,
      cached:cached?.target===target?cached:undefined,sock,readRoster});
    if (!state.inspectionOnly) { recordPermission(command.category, metadata); await save(); }
    if (!state.inspectionOnly) await cacheReport(command.category, target, roster, metadata, reading);
    const batch = createVerification(command, target, roster, metadata, reading, sock?.user, Date.now(), readingAt, state.pending, state);
    // Keep previews of OTHER categories: dropping them leaves their open dialog loading forever.
    state.verifications = appendVerification(state.verifications,batch);
    await save(); wake();
  } finally { busy = false; }
}

async function applyVerification(command) {
  if (state.inspectionOnly || !connected || !state.enabled) throw new Error('Operaciones pausadas; no se aplicó ningún cambio');
  busy = true;
  try {
    const metadata = await sock.groupMetadata(command.target);
    const reading = await readGroupPhones(sock, metadata);
    const roster = await readRoster(true);
    approveVerification(state,command,roster,metadata,reading,sock.user);
    await save();
  } finally { busy=false; }
}

function nextInvitation() {
  if(!state.invitationsEnabled) return;
  return state.pending.find(j => j.nextAt <= Date.now() && invitationTarget(j,state));
}

async function invite(roster, category, phone, groupJid, test = false) {
  if(!test && !state.invitationsEnabled) throw new Error('Invitaciones pendientes de aprobación de la prueba');
  if (state.inspectionOnly || !connected || !state.enabled || state.mappings[category] !== groupJid) throw new Error('Grupo no activo');
  if(!test && !automaticAdditionAllowed(state,category,phone)) throw new Error('Salida detectada: requiere reincorporación manual verificada');
  const metadata = await sock.groupMetadata(groupJid);
  recordPermission(category, metadata);
  if (metadata.id !== groupJid || !operatorIsAdmin(metadata) || metadata.isCommunity || metadata.isCommunityAnnounce) throw new Error('Grupo sin permisos para invitar');
  const names = studentNames(roster, category, test ? '34000000006' : phone);
  if (!names.length || roster.avisos.some(a => a.includes(phone))) throw new Error('Revisa la ficha y el teléfono');
  if (!test) {
    const reading = await readGroupPhones(sock, metadata);
    if (!reading.complete) throw new Error('Lectura incompleta; invitación aplazada');
    observeMembership(state,groupJid,reading);
    await save();
    if(!automaticAdditionAllowed(state,category,phone)) throw new Error('Salida detectada: invitación automática bloqueada');
    if (reading.phones.includes(phone)) return { present: true };
  }
  const key = invitationKey(groupJid, phone, test);
  if (state.invitations?.[key]) return { duplicate: true, ...state.invitations[key] };
  // Read the existing link. Never reset it or change group settings.
  const code = await sock.groupInviteCode(groupJid);
  const linkGroup = await sock.groupGetInviteInfo(code);
  if (linkGroup.id !== groupJid) throw new Error('El enlace no corresponde al grupo');
  const currentRoster = await readRoster(true);
  const currentNames = studentNames(currentRoster, category, test ? '34000000006' : phone);
  if (!connected || !state.enabled || state.mappings[category] !== groupJid ||
      currentRoster.avisos.some(a => a.includes(phone)) || !test && !automaticAdditionAllowed(state,category,phone)) throw new Error('La matrícula, la salida o el destino ha cambiado');
  let text = invitationText(currentNames, code);
  if (test) text = '[PRUEBA AcroStella · Escuela L&X]\nTatiana, este es un mensaje de prueba; no necesitas unirte ni responder.\n\n' + text;
  return sendInvitationOnce({ state, save, key, group: groupJid, phone, text,
    messageId: generateMessageIDV2(sock.user.id), send: (...args) => {
      if(!test && !automaticAdditionAllowed(state,category,phone)) throw new Error('Salida detectada antes de invitar');
      return sock.sendMessage(...args);
    } });
}

async function poll() {
  if (busy || commandsBusy) return;
  const scanDue = refresh.due();
  if (!scanDue && (!connected || !state.enabled || (!state.departuresPending && !nextJob(state) && !nextInvitation() && !nextApprovedChange(state)) || Date.now() - (state.lastAttemptAt || 0) < 60000)) return;
  busy = true;
  const ticket = refresh.begin();
  let job;
  try {
    const roster = await readRoster(true);
    lastRead = new Date().toISOString();
    profiles = roster.perfiles; profilesAt = lastRead;
    const keys = desiredKeys({ grupos: roster.grupos.map(g => ({ id: g.id, telefonos: g.contactos.filter(c=>c.altaAutomatica!==false).map(c => c.telefono) })) });
    state = reconcile(state, keys);
    if (scanDue) {
      for (const category of CATEGORIES) {
        const target = (state.targets || state.mappings)[category];
        if (!target) continue;
        try {
          const cached = reports.get(category);
          const metadata = connected ? await sock.groupMetadata(target) : null;
          if (metadata) recordPermission(category, metadata);
          const reading = metadata ? await readGroupPhones(sock, metadata) : cached?.reading;
          if (!reading) continue;
          if(connected) observeMembership(state,target,reading,state.results.filter(r=>r.key.startsWith(category+':') && r.status==='Confirmado').map(r=>r.key.split(':')[1]));
          const report = compareGroup(roster, category, reading, state);
          report.whatsapp = metadata?.subject || cached.report.whatsapp;
          report.whatsappAt = metadata ? report.fecha : cached.report.whatsappAt || cached.report.fecha;
          report.stale = !connected;
          reports.set(category, { target, at: Date.now(), reading, metadata:metadata?metadataForReview(metadata):cached?.metadata, report });
          // Disconnected cached readings are display-only.
          if (connected) state = reconcileMissing(state, report);
          state = reconcile(state,keys);
        } catch { recordPermission(category, null); lastError = `No se pudo actualizar ${category}; se conserva la última lectura`; }
      }
      await saveReports(); refresh.done(ticket);
    }
    // Restore the public job reason if a crash happened after reserving/sending.
    settleInvitations(state);
    // Persist pending jobs before touching WhatsApp. A restart re-checks membership.
    await save();
    const departures = await readRoster.departures.list();
    state.departuresPending = departures.length > 0;
    if(!state.inspectionOnly && connected && state.enabled && Date.now()-(state.lastAttemptAt || 0)>=60000) {
      const event=departures.find(e=>{
        const decision=departureDecision(e,state,roster);
        return !decision.category || !holdsCategory(state,decision.category);
      });
      if(event) {
        const decision=departureDecision(event,state,roster);
        const finish=async(status,result,details=decision)=>{
          await readRoster.departures.finish(event.id,status,result);
          state.departureResults=[{id:event.id,phone:details.phone || decision.phone,category:details.category || decision.category,status,reason:result,date:new Date().toISOString()},...(state.departureResults || [])].slice(0,20);
          await save();
        };
        if(decision.status) await finish(decision.status,decision.reason);
        else await executeDeparture({event,state,save,
          snapshot:async()=>{
            const metadata=await sock.groupMetadata(decision.target);
            recordPermission(decision.category,metadata);
            return {metadata,reading:await readGroupPhones(sock,metadata),roster:await readRoster(true),user:sock.user};
          },claim:()=>readRoster.departures.claim(event.id),finish,
          mutate:async(target,jid)=>(await sock.groupParticipantsUpdate(target,[jid],'remove'))[0],
          readAfter:async()=>readGroupPhones(sock,await sock.groupMetadata(decision.target)),
        });
        refresh.request();
        return;
      }
    }
    const removal = nextApprovedChange(state);
    if (!state.inspectionOnly && connected && state.enabled && removal && Date.now() - (state.lastAttemptAt || 0) >= 60000) {
      const { batch, job: extra } = removal;
      await executeApprovedChange({ state, batch, job: extra, save,
        snapshot: async () => {
          const metadata = await sock.groupMetadata(batch.target);
          recordPermission(batch.category, metadata);
          const reading = await readGroupPhones(sock, metadata);
          const currentRoster = await readRoster(true);
          return { roster: currentRoster, metadata, reading, user: sock.user };
        },
        mutate: async (target, jid, kind) => (await sock.groupParticipantsUpdate(target, [jid], kind))[0],
        readAfter: async () => readGroupPhones(sock, await sock.groupMetadata(batch.target)),
      });
      nextApprovedChange(state); await save();
      const metadata = await sock.groupMetadata(batch.target);
      await cacheReport(batch.category, batch.target, await readRoster(true), metadata, await readGroupPhones(sock, metadata));
      return;
    }
    const invitation = nextInvitation();
    if (!state.inspectionOnly && connected && state.enabled && invitation && Date.now() - (state.lastAttemptAt || 0) >= 60000) {
      job = invitation;
      const [category, phone] = job.key.split(':');
      const result = await invite(roster, category, phone, invitationTarget(job,state));
      if (result.present) state.pending = state.pending.filter(j => j.key !== job.key);
      else job.reason = result.status === 'confirmado' || result.status === 'enviado'
        ? 'Invitación enviada; pendiente de que el tutor se una'
        : 'Invitación sin confirmación; revisa antes de volver a enviar';
      delete job.privacyGroup; delete job.privacyUntil;
      await save(); return;
    }
    job = nextJob(state);
    if (state.inspectionOnly || !connected || !job || !state.enabled || holdsCategory(state,job.key.split(':')[0]) || Date.now() - (state.lastAttemptAt || 0) < 60000) return;
    const [category, phone] = job.key.split(':');
    const groupJid = state.mappings[category];
    if (!groupJid) throw new Error('Falta vincular el grupo');
    if (roster.avisos.some(a => a.includes(phone))) {
      job.status = 'revisar'; job.reason = 'Confirma el prefijo del teléfono antes de añadirlo'; await save(); return;
    }
    const metadata = await sock.groupMetadata(groupJid);
    if (!recordPermission(category, metadata)) {
      await save();
      throw new Error('Grupo pausado: tu WhatsApp debe ser administrador');
    }
    const reading = await readGroupPhones(sock, metadata);
    let present = reading.phones.includes(phone);
    if (!present && !reading.complete) throw new Error('Lectura incompleta; alta aplazada');
    observeMembership(state,groupJid,reading);
    await save();
    if(!automaticAdditionAllowed(state,category,phone)) {state=reconcile(state,keys);await save();return;}
    if (!present && state.enabled) {
      state.lastAttemptAt = Date.now(); await save();
      if(!automaticAdditionAllowed(state,category,phone)) return;
      const results = await sock.groupParticipantsUpdate(groupJid, [`${phone}@s.whatsapp.net`], 'add');
      const result = results[0];
      if (String(result?.status) !== '200') {
        job.attempts++;
        job.status = 'revisar';
        job.lastAddStatus = String(result?.status || '');
        job.reason = `WhatsApp no confirmó el alta (${result?.status || 'sin respuesta'})`;
        const resultPhone = participantPhone({ id: result?.jid }) ||
          (result?.jid ? participantPhone({ id: await sock.signalRepository.lidMapping.getPNForLID(result.jid) }) : null);
        if (privacyInvitation(result, phone, metadata, resultPhone) && studentNames(roster, category, phone).length) {
          const request = result.content.content.find(c => c.tag === 'add_request');
          // Retain evidence/expiry only, never the invitation token or message.
          job.privacyGroup = groupJid;
          job.privacyUntil = Number(request.attrs.expiration) * 1000;
          job.reason = 'Alta restringida; invitación pendiente de envío';
        }
        await save();
        return;
      }
      const after = await sock.groupMetadata(groupJid);
      present = (await readGroupPhones(sock, after)).phones.includes(phone);
      if (!present) {
        const targetLid = await sock.signalRepository.lidMapping.getLIDForPN(`${phone}@s.whatsapp.net`);
        present = Boolean(targetLid && after.participants.some(p => jidNormalizedUser(p.id) === jidNormalizedUser(targetLid)));
      }
      if (!present) throw new Error('Alta pendiente de verificar');
    }
    if (present) {
      state.pending = state.pending.filter(j => j.key !== job.key);
      state.results = [{ key: job.key, date: new Date().toISOString(), status: 'Confirmado' }, ...state.results].slice(0, 50);
      await save();
    }
    const finalMetadata = await sock.groupMetadata(groupJid);
    const finalReading = await readGroupPhones(sock, finalMetadata);
    observeMembership(state,groupJid,finalReading);
    const report = compareGroup(roster, category, finalReading, state);
    report.whatsapp = finalMetadata.subject;
    report.whatsappAt = report.fecha;
    reports.set(category, { target: groupJid, at: Date.now(), reading: finalReading, report });
    await saveReports();
    lastError = '';
  } catch (error) {
    lastError = error.message;
    if (job) { job.attempts++; job.nextAt = Date.now() + Math.min(86400000, 300000 * 2 ** Math.min(job.attempts, 8)); }
    await save();
  } finally { busy = false; await publishWebPanel(); if(commandsWaiting) void processWebCommands(); }
}

const html = await readFile(new URL('./panel.html', import.meta.url), 'utf8');
const assets = new Map([
  ['/panel.js', { type: 'text/javascript; charset=utf-8', body: await readFile(new URL('./panel.js', import.meta.url), 'utf8') }],
  ['/panel.css', { type: 'text/css; charset=utf-8', body: await readFile(new URL('./panel.css', import.meta.url), 'utf8') }],
]);

createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: https://almeriagym.example.invalid https://supabase.example.invalid; script-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  const send = (data, code = 200) => { response.writeHead(code, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(data)); };
  try {
    // Loopback-only plus same-origin JSON requests: no public panel or CORS.
    if (!['127.0.0.1:8787', 'localhost:8787'].includes(request.headers.host)) return send({ error: 'Host no autorizado' }, 403);
    if (request.method === 'GET' && request.url === '/') { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); response.end(html); return; }
    if (request.method === 'GET' && assets.has(request.url)) {
      const asset = assets.get(request.url); response.writeHead(200, { 'Content-Type': asset.type }); response.end(asset.body); return;
    }
    if (request.method === 'GET' && request.url === '/api/profiles') {
      const secret = process.env.WHATSAPP_PHOTO_SECRET || '';
      return send({ fecha: profilesAt, perfiles: profiles.map(({ tieneFoto, ...profile }) => ({ ...profile,
        foto: tieneFoto && secret ? 'https://almeriagym.example.invalid/api/whatsapp/avatar?'+new URLSearchParams({ id: profile.id, ...Object.fromEntries(Object.entries(photoAccess(profile.id, secret)).map(([key,value])=>[key,String(value)])) }) : null })) });
    }
    if (request.method === 'GET' && request.url === '/api/status') return send({ ...statusData(),
      reportDates: Object.fromEntries([...reports].filter(([id, value]) => (state.targets || state.mappings)[id] === value.target).map(([id,value]) => [id,value.report.fecha])) });
    if (request.method === 'GET' && request.url.startsWith('/api/report/')) {
      const category = request.url.slice('/api/report/'.length);
      const cached = CATEGORIES.includes(category) && reports.get(category);
      if (!cached || cached.target !== (state.targets || state.mappings)[category]) return send({ error: 'Lectura pendiente' }, 409);
      return send(cached.report);
    }
    if (request.method !== 'POST' || !['http://127.0.0.1:8787', 'http://localhost:8787'].includes(request.headers.origin) || request.headers['content-type'] !== 'application/json') return send({ error: 'Petición no autorizada' }, 403);
    let raw = '';
    for await (const chunk of request) { raw += chunk; if (raw.length > 10000) return send({ error: 'Petición demasiado grande' }, 413); }
    const body = JSON.parse(raw || '{}');
    if (request.url === '/api/refresh') { wake(); return send({ ok: true }); }
    if (request.url === '/api/synchronize') {
      if (!connected || !Object.values(state.mappings).some(Boolean)) return send({ error: 'Vincula un grupo con permisos de administrador primero' }, 409);
      state.syncMissing = true; state.enabled = true; await save(); wake();
      return send({ ok: true });
    }
    if (request.url === '/api/connect') { reconnectAttempts = 0; await connect(true); return send({ ok: true }); }
    if (request.url === '/api/disable') { state.enabled = false; state.resumeAfterRelink = false; await save(); return send({ ok: true }); }
    if (request.url === '/api/retry') { for (const job of state.pending) { if(!automaticAdditionAllowed(state,...job.key.split(':'))) continue; job.status = 'pendiente'; job.nextAt = Date.now(); delete job.reason; } await save(); return send({ ok: true }); }
    if (busy) return send({ error: 'Espera a que termine la consulta actual' }, 409);
    if (!connected) return send({ error: 'Vincula WhatsApp primero' }, 409);
    // Maintenance-only, fixed recipient authorized by Responsable. No arbitrary
    // phone/body/group, no participant mutation and no repeat after a restart.
    if (request.url === '/api/test-invitation') {
      busy = true;
      try {
        const result = await invite(await readRoster(true), 'escuela-lx', '34000000003', state.mappings['escuela-lx'], true);
        return send({ ok: result.status !== 'revisar', duplicate: Boolean(result.duplicate), status: result.status, ack: result.ack });
      } finally { busy = false; }
    }
    if (request.url === '/api/analyze') {
      if (!CATEGORIES.includes(body.category)) return send({ error: 'Selecciona una categoría válida' }, 400);
      const target = (state.targets || state.mappings)[body.category];
      if (!target) return send({ error: 'Vincula primero el WhatsApp de esta categoría en Ajustes' }, 409);
      const cached = reports.get(body.category);
      if (cached?.target === target && Date.now()-cached.at < 30000) return send(cached.report);
      busy = true;
      try {
        const roster = await readRoster(true);
        const metadata = await sock.groupMetadata(target);
        recordPermission(body.category, metadata); await save();
        profiles = roster.perfiles; profilesAt = new Date().toISOString();
        const reading = await readGroupPhones(sock, metadata);
        observeMembership(state,target,reading);await save();
        const report = compareGroup(roster, body.category, reading, state);
        report.whatsapp = metadata.subject;
        report.whatsappAt = report.fecha;
        reports.set(body.category, { target, at: Date.now(), reading, report });
        await saveReports();
        return send(report);
      } finally { busy = false; }
    }
    if (request.url === '/api/groups') {
      const result = await sock.groupFetchAllParticipating();
      groups = Object.values(result).map(g => ({ id: g.id, name: g.subject, admin: operatorIsAdmin(g) })).sort((a,b) => a.name.localeCompare(b.name));
      return send({ groups });
    }
    if (request.url === '/api/enable') {
      if (state.enabled) return send({ error: 'Pausa antes de cambiar las vinculaciones' }, 409);
      if (!body.mappings || CATEGORIES.some(id => !groups.some(g => g.id === body.mappings[id])) || new Set(CATEGORIES.map(id => body.mappings[id])).size !== 4) return send({ error: 'Selecciona cuatro grupos distintos' }, 400);
      const targets = Object.fromEntries(CATEGORIES.map(id => [id, body.mappings[id]]));
      const mappings = {};
      for (const id of CATEGORIES) mappings[id] = operatorIsAdmin(await sock.groupMetadata(targets[id])) ? targets[id] : null;
      if (!Object.values(mappings).some(Boolean)) return send({ error: 'Necesitas ser administrador de al menos un grupo' }, 400);
      const keys = await fetchRoster();
      state = configureTargets(state, keys, targets, mappings);
      state.enabled = true; await save(); return send({ ok: true });
    }
    send({ error: 'Ruta desconocida' }, 404);
  } catch (error) { send({ error: error.message }, 400); }
}).listen(8787, '127.0.0.1');

async function watchRoster() {
  try { await readRoster.watch(() => { listenerReady = true; wake(); void processWebCommands(); }); }
  catch { listenerReady = false; setTimeout(watchRoster, 60000); }
}
void watchRoster();
// Stored auth reconnects without keeping any browser or chat history.
if (!state.inspectionOnly) try { await readFile(join(root, 'auth', 'creds.json')); await connect(); } catch (error) { if (error.code !== 'ENOENT') lastError = 'No se pudo restaurar la sesión'; }
if (state.inspectionOnly) { await poll(); }
setInterval(() => { poll().catch(() => { lastError = 'No se pudo guardar el estado; servicio detenido'; process.exit(1); }); }, 15000);
setInterval(() => { void processWebCommands(); }, 30000);
setInterval(() => { void publishWebPanel(); }, 60000);
setInterval(() => { readRoster.panel.cleanup().catch(() => {}); }, 86400000);
void publishWebPanel();
