const names = { 'escuela-mj': 'Escuela martes y jueves', 'escuela-lx': 'Escuela lunes y miércoles', 'escuela-v': 'Escuela viernes', temporada: 'Acro Temporada / Club' };
const labels = { todos: 'Todos', presentes: 'Presentes', faltan: 'Faltan', extras: 'Extras', protegidos: 'Protegidos' };
const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };
const hour = date => new Date(date).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const phoneLabel = p => /^34\d{9}$/.test(p) ? '+34 '+p.slice(2,5)+' '+p.slice(5,8)+' '+p.slice(8) : '+'+p;
let category = 'escuela-mj', filter = 'todos', reports = {}, profiles = [], current = {}, profilesAt;
function notice(text, error = false) { $('notice').hidden = !text; $('notice').textContent = text; $('notice').className = error ? 'error' : ''; }
async function api(action, data = {}) {
  const response = await fetch('/api/'+action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const value = await response.json(); if (!response.ok) throw new Error(value.error || 'No se pudo completar la consulta'); return value;
}
function updateHeading() {
  $('title').textContent = names[category];
  const saved = current.targets?.[category];
  const status = !saved ? 'Grupo pendiente de vincular' : current.enabled && current.mappings?.[category] ? current.syncMissing ? 'Altas automáticas activas' : 'Altas nuevas activas' : 'Altas pausadas';
  $('group-status').textContent = (reports[category]?.whatsapp ? reports[category].whatsapp+' · ' : '')+status;
  for (const el of $('navigation').children) el.classList.toggle('selected', el.dataset.category === category);
}
for (const [id, name] of Object.entries(names)) {
  const button = make('button', 'nav-item', name); button.dataset.category = id;
  button.append(make('span','dot')); button.onclick = () => { category = id; filter = 'todos'; $('search').value = ''; notice(''); updateHeading(); render(); status(); if (!reports[id] && !current.reportDates?.[id]) analyze(); };
  $('navigation').append(button);
}
for (const [id, name] of Object.entries(labels)) {
  const button = make('button','filter', name); button.dataset.filter = id;
  button.onclick = () => { filter = id; render(); }; $('filters').append(button);
}
function matchingProfiles(contact) {
  const all = profiles.filter(p => p.telefono === contact.telefono);
  const relevant = all.filter(p => contact.asignaciones.some(a => p.grupos?.includes(a.grupo)));
  return relevant.length ? relevant : all;
}
function student(contact, profile) {
  const wrapper = make('div', 'student');
  const fullName = profile?.nombre || contact.referencia?.split(' — ')[0] || (contact.asignaciones.length ? 'Contacto de un gimnasta' : 'Sin identificar en AcroStella');
  const avatar = make('span', 'avatar', fullName.split(' ').slice(0,2).map(n => n[0]).join(''));
  if (profile?.foto && profilesAt && Date.now()-profilesAt < 3600000) {
    try { const url = new URL(profile.foto); if (url.protocol === 'https:' && url.hostname === 'almeriagym.example.invalid' && url.pathname === '/api/whatsapp/avatar') {
      const image = make('img'); image.src = url.href; image.alt = fullName; image.loading = 'lazy'; image.referrerPolicy = 'no-referrer'; image.onerror = () => image.remove(); avatar.append(image);
    } } catch { /* Missing or invalid photos keep the initials. */ }
  }
  const info = make('div'); info.append(make('div', 'student-name', fullName));
  const assignments = profile?.asignaciones || contact.asignaciones.filter(a => !profile || profile.grupos?.includes(a.grupo));
  const details = assignments.map(a => a.grupo+' · '+a.horario.map(h => h.dia+' '+h.inicio+'–'+h.fin).join(', '));
  if (contact.comun) details.unshift(contact.referencia?.split(' — ')[1] || 'Contacto protegido');
  else if (profile?.activo === false) details.unshift('Gimnasta inactivo');
  else if (!profile && !contact.referencia && !profilesAt) details.unshift('Carga las fichas para ver el nombre y la foto');
  info.append(make('div', 'student-detail', details.join(' / ') || 'Sin matrícula relacionada en los grupos actuales'));
  wrapper.append(avatar, info); return wrapper;
}
function render() {
  const report = reports[category];
  for (const el of $('filters').children) el.classList.toggle('selected', el.dataset.filter === filter);
  $('count-total').textContent = report?.total ?? '—'; $('count-present').textContent = report?.presentes.length ?? '—';
  $('count-missing').textContent = report?.faltan?.length ?? '—'; $('count-extra').textContent = report?.extras.length ?? '—';
  $('updated').textContent = report ? 'WhatsApp '+hour(report.whatsappAt || report.fecha)+(report.stale ? ' · última lectura guardada' : '')+(profilesAt ? ' · Fichas '+hour(profilesAt) : '') : '';
  const container = $('contacts'); container.replaceChildren();
  if (!report) { container.append(make('div','empty','Analiza este grupo para ver los teléfonos que coinciden, faltan o sobran.')); return; }
  const rows = filter === 'todos' ? [...report.presentes.map(c => ({...c, estado:'present'})), ...report.extras.map(c => ({...c,estado:'extra'})), ...(report.faltan || []).map(c => ({...c,estado:'missing'}))]
    : filter === 'protegidos' ? report.protegidos.map(c => ({...c,estado:'protected'}))
    : (report[filter] || []).map(c => ({...c,estado:filter==='extras'?'extra':filter==='faltan'?'missing':'present'}));
  const term = $('search').value.toLocaleLowerCase('es').trim();
  const visible = rows.filter(c => !term || [c.telefono,phoneLabel(c.telefono),c.referencia,...matchingProfiles(c).map(p=>p.nombre),...c.asignaciones.map(a=>a.grupo)].filter(Boolean).join(' ').toLocaleLowerCase('es').includes(term));
  $('list-caption').textContent = `${visible.length} contactos${report.complete ? ' · lectura completa' : ' · lectura incompleta: no se declaran faltantes'}`;
  if (filter === 'faltan' && !report.complete) { container.append(make('div','empty','No se pueden determinar los faltantes: hay participantes cuyo teléfono no se ha podido resolver.')); return; }
  if (!visible.length) container.append(make('div','empty',term ? 'No hay coincidencias con tu búsqueda.' : 'No hay contactos en esta sección.'));
  for (const contact of visible.sort((a,b)=>a.telefono.localeCompare(b.telefono))) {
    const row = make('article','contact-row'); const phone = make('div','phone',phoneLabel(contact.telefono));
    phone.append(make('small','',contact.comun ? 'EQUIPO DEL CLUB' : matchingProfiles(contact).length || contact.asignaciones.length ? 'TUTOR O CONTACTO REGISTRADO' : 'CONTACTO DE WHATSAPP'));
    const people = make('div','students'); const related = contact.comun ? [] : matchingProfiles(contact);
    if (related.length) for (const profile of related) people.append(student(contact, profile)); else people.append(student(contact));
    const caption = contact.comun ? 'Protegido'+(filter==='protegidos' ? contact.presente ? ' · presente' : report.complete ? ' · no presente' : ' · sin verificar' : '')
      : contact.estado === 'extra' ? 'Extra' : contact.estado === 'missing' ? 'Falta' : 'Presente';
    const job = current.pending?.find(j => j.key === category+':'+contact.telefono);
    const badge = make('span','badge '+(contact.comun ? 'protected' : contact.estado), contact.estado==='missing' && contact.reincorporacionManual ? 'Falta · reincorporación manual' : job && contact.estado === 'missing'
      ? job.status === 'revisar' ? 'Revisar' : !current.mappings?.[category] ? 'Sin administrador' : 'En cola' : caption);
    if (job?.reason) badge.title = job.reason;
    row.append(phone, people, badge); container.append(row);
  }
}
async function analyze() {
  const selectedCategory = category; $('analyze').disabled = true;
  try { const report = await api('analyze',{ category: selectedCategory }); reports[selectedCategory] = report;
    if (category === selectedCategory) { notice(!report.complete ? `${report.unresolved} participantes sin teléfono resuelto. No se calculan faltantes.` : report.avisos.join(' '), !report.complete); updateHeading(); render(); }
  } catch (error) { if (category === selectedCategory) notice(error.message,true); }
  finally { $('analyze').disabled = false; }
}
$('analyze').onclick = analyze; $('search').oninput = render;
$('settings-toggle').onclick = () => { $('settings').hidden = !$('settings').hidden; if (!$('settings').hidden) $('settings').scrollIntoView({ behavior:'smooth',block:'start' }); };
async function loadProfiles() {
  const response = await fetch('/api/profiles');
  if (!response.ok) throw Error('No se pudieron cargar las fichas de la VM');
  const value = await response.json(); profiles = value.perfiles; profilesAt = value.fecha ? new Date(value.fecha).getTime() : null;
  render();
}
$('profiles').onclick = async () => {
  try { await api('refresh'); await status(); notice('Actualización solicitada a la VM. Puedes cerrar esta ventana.'); }
  catch (error) { notice(error.message,true); }
};
async function status() {
  try { const before = JSON.stringify(current.pending); const response = await fetch('/api/status'); if (!response.ok) throw Error('No se pudo consultar el servicio'); current = await response.json();
    $('connection').textContent = current.connected ? 'WhatsApp vinculado' : 'Sin conexión a WhatsApp'; $('connection-dot').classList.toggle('online',current.connected);
    $('automation').textContent = (current.enabled ? 'Altas activas; las salidas requieren reincorporación manual desde Verificar en la web' : 'Altas pausadas')+' · Última consulta '+(current.lastRead ? hour(current.lastRead) : 'pendiente');
    $('live-status').textContent = (current.enabled && current.syncMissing ? 'Sincronización automática activa' : 'Sincronización de faltantes pausada')
      +' · '+current.pending.filter(j=>j.key.startsWith(category+':')).length+' pendientes en este grupo'
      +' · Fichas automáticas en la VM'+(current.listenerReady ? ' · Altas detectadas al guardar' : ' · Revisión cada cinco minutos');
    if (current.profilesAt && new Date(current.profilesAt).getTime() !== profilesAt) await loadProfiles();
    $('qr').hidden = !current.qr; if (current.qr) $('qr').src = current.qr;
    $('jobs').replaceChildren();
    for (const j of current.pending) { const [id,phone] = j.key.split(':'); $('jobs').append(make('div','job',`${names[id]} · ${phoneLabel(phone)} · ${!current.mappings[id]?'Pendiente de permisos de administrador':j.status}${j.reason?' · '+j.reason:''}`)); }
    if (!current.pending.length) $('jobs').append(make('p','muted','No hay incorporaciones pendientes.'));
    $('results').replaceChildren();
    for (const result of current.results.slice(0,20)) {
      const [id, phone] = result.key.split(':');
      const people = profiles.filter(p=>p.telefono===phone).map(p=>p.nombre).join(', ');
      $('results').append(make('div','job',`${names[id]} · ${phoneLabel(phone)}${people?' · '+people:''} · ${result.status} ${hour(result.date)}`));
    }
    if (!current.results.length) $('results').append(make('p','muted','Todavía no hay incorporaciones confirmadas.'));
    for (const el of $('navigation').children) el.querySelector('.dot').classList.toggle('online',Boolean(current.enabled && current.mappings?.[el.dataset.category]));
    const selected = category;
    if (current.reportDates?.[selected] && current.reportDates[selected] !== reports[selected]?.fecha) {
      const reportResponse = await fetch('/api/report/'+selected);
      if (reportResponse.ok) { reports[selected] = await reportResponse.json(); if (category === selected) render(); }
    } else if (before !== JSON.stringify(current.pending)) render();
    updateHeading(); if (current.error) notice(current.error,true);
    if (!current.connected && !current.qr) { $('settings').hidden = false; notice('WhatsApp está desconectado. Pulsa «Vincular WhatsApp» en Ajustes y escanea el QR. Las fichas siguen actualizándose en la VM.',true); }
  } catch (error) { notice(error.message,true); }
}
for (const action of ['connect','disable','retry','synchronize']) $(action).onclick = async () => { try { await api(action); await status(); if (action === 'connect') setTimeout(status,2000); } catch(error) { notice(error.message,true); } };
$('groups').onclick = async () => {
  try { const data = await api('groups'); $('mappings').replaceChildren(); for (const [id,name] of Object.entries(names)) {
    const label = make('label','',name), select = make('select'); select.dataset.id=id; select.append(new Option('Selecciona el WhatsApp',''));
    for (const g of data.groups) { const option = new Option(g.name+(g.admin?'':' (sin permisos)'),g.id); option.selected = current.targets?.[id]===g.id; select.append(option); }
    label.append(select); $('mappings').append(label);
  } } catch(error) { notice(error.message,true); }
};
$('enable').onclick = async () => { try { const mappings = {}; document.querySelectorAll('#mappings select').forEach(s=>mappings[s.dataset.id]=s.value); await api('enable',{mappings}); await status(); } catch(error) { notice(error.message,true); } };
status(); render(); setInterval(() => { if (!document.hidden) status(); },30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) status(); });
