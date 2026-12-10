import postgres from 'postgres';
import { readFileSync } from 'node:fs';
import { normalizarTelefono, prepararExportacionWhatsApp } from './exportacion.ts';
import { desiredKeys } from './sync.mjs';
import { webPanel } from './web-panel.mjs';
import { departureQueue } from './departures.mjs';

export function rosterReader(connection) {
  if (!connection || !process.env.WHATSAPP_DATABASE_CA ||
      new URL(connection).username !== 'acrostella_whatsapp_reader') throw new Error('Configura la conexión de lectura de tu propio proyecto y su certificado');
  const sql = postgres(connection, { ssl: { rejectUnauthorized: true,
    ca: readFileSync(process.env.WHATSAPP_DATABASE_CA, 'utf8'),
    servername: new URL(connection).hostname }, max: 1,
    connect_timeout: 10, idle_timeout: 5, prepare: false, onnotice: () => {} });
  const read = async (details = false) => {
    // One consistent statement, limited to roster/profile metadata; no identity documents.
    const [snapshot] = await sql`
      with students as (select id,nombre,apellidos,telefono,telefono_secundario,activo,ruta_foto from public.gimnastas),
      groups as (select g.id,g.nombre,g.padre_id,g.estado,g.fecha_inicio::text,g.fecha_fin::text,g.dias,g.horarios,
        coalesce(jsonb_agg(jsonb_build_object('hora_inicio',m.hora_inicio,'hora_fin',m.hora_fin,
          'horarios',m.horarios,'gimnasta',jsonb_build_object('id',a.id,'nombre',a.nombre,'apellidos',a.apellidos,'telefono',a.telefono,'telefono_secundario',a.telefono_secundario,'activo',a.activo)))
          filter (where a.id is not null),'[]'::jsonb) as gimnastas
      from public.grupos g
      left join public.grupo_gimnastas m on m.grupo_id=g.id
      left join students a on a.id=m.gimnasta_id
      group by g.id)
      select coalesce((select jsonb_agg(groups) from groups),'[]'::jsonb) as groups,
        coalesce((select jsonb_agg(students) from students),'[]'::jsonb) as students`;
    const groups = snapshot.groups;
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const date = ['year','month','day'].map(type => parts.find(p => p.type === type).value).join('-');
    const data = prepararExportacionWhatsApp(groups, date, true);
    data.conservados = prepararExportacionWhatsApp(groups.map(g=>({...g,gimnastas:g.gimnastas.map(m=>({...m,gimnasta:{...m.gimnasta,activo:true}}))})),date).grupos;
    data.matriculas = groups.flatMap(g=>g.gimnastas.map(m=>({grupoId:g.id,gimnastaId:m.gimnasta.id})));
    data.perfiles = snapshot.students.map(p => {
      const nombre = `${p.nombre || ''} ${p.apellidos || ''}`.trim();
      const telefono = normalizarTelefono(p.telefono);
      const telefonoSecundario = normalizarTelefono(p.telefono_secundario);
      return { id: p.id, nombre, telefono, telefonoSecundario, activo: p.activo, tieneFoto: Boolean(p.ruta_foto),
        asignaciones: data.grupos.flatMap(g => g.contactos.find(c => [telefono,telefonoSecundario].includes(c.telefono))?.asignaciones.filter(a => a.alumno === nombre) || []),
        grupos: groups.filter(g => g.estado !== 'archivado' && g.gimnastas.some(m => m.gimnasta.id === p.id)).map(g => g.nombre) };
    });
    return details ? data : desiredKeys({ grupos: data.grupos.map(g => ({ id: g.id, telefonos: g.contactos.filter(c => c.altaAutomatica !== false).map(c => c.telefono) })) });
  };
  // Dedicated reconnecting LISTEN connection; query pool (1) + listener (1) fits the role limit.
  read.watch = onChange => sql.listen('acrostella_whatsapp_roster', onChange, onChange);
  read.panel = webPanel(sql);
  read.departures = departureQueue(sql);
  return read;
}
