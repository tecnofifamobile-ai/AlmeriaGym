export const GRUPOS_PERMISOS = [
  { id: 'inicio', nombre: 'Inicio', permisos: [['dashboard.ver', 'Ver el resumen y las alertas del club']] },
  { id: 'gimnastas', nombre: 'Gimnastas', permisos: [
    ['gimnastas.ver', 'Consultar fichas y datos personales'], ['gimnastas.crear', 'Crear gimnastas'],
    ['gimnastas.editar', 'Modificar datos y fotografías'], ['gimnastas.archivar', 'Activar o archivar gimnastas'], ['gimnastas.eliminar', 'Eliminar fichas definitivamente'],
  ] },
  { id: 'expedientes', nombre: 'Expedientes y seguimiento', permisos: [
    ['expedientes.ver', 'Consultar observaciones e historial'], ['observaciones.crear', 'Añadir observaciones'],
    ['observaciones.corregir', 'Corregir anotaciones propias'], ['observaciones.anular', 'Anular anotaciones propias'], ['expedientes.exportar', 'Descargar expedientes PDF'],
  ] },
  { id: 'grupos', nombre: 'Grupos y matrículas', permisos: [
    ['grupos.ver', 'Consultar grupos y horarios'], ['grupos.crear', 'Crear grupos'], ['grupos.editar', 'Modificar grupos'],
    ['grupos.eliminar', 'Eliminar grupos'], ['grupos.matriculas', 'Matricular, trasladar y retirar alumnos'], ['grupos.horarios', 'Modificar horarios individuales'], ['grupos.exportar', 'Descargar expedientes de grupo'],
  ] },
  { id: 'asistencia', nombre: 'Asistencia', permisos: [
    ['asistencia.ver', 'Consultar asistencia e historial'], ['asistencia.registrar', 'Registrar asistencia'],
    ['asistencia.editar', 'Corregir registros de otros días'], ['asistencia.eliminar', 'Borrar registros'], ['asistencia.exportar', 'Descargar controles de asistencia'],
  ] },
  { id: 'conjuntos', nombre: 'Conjuntos y tarifas deportivas', permisos: [
    ['conjuntos.ver', 'Consultar conjuntos'], ['conjuntos.crear', 'Formar conjuntos'], ['conjuntos.editar', 'Modificar conjuntos'], ['conjuntos.eliminar', 'Eliminar conjuntos'], ['conjuntos.tarifas', 'Subir y eliminar tarifas deportivas'],
  ] },
  { id: 'competiciones', nombre: 'Competiciones', permisos: [
    ['competiciones.ver', 'Consultar competiciones y documentación'], ['competiciones.crear', 'Crear competiciones'],
    ['competiciones.editar', 'Modificar competiciones y libreta'], ['competiciones.eliminar', 'Eliminar competiciones'],
    ['competiciones.participantes', 'Gestionar participantes'], ['competiciones.documentos', 'Subir y eliminar documentación'],
  ] },
  { id: 'cobros', nombre: 'Cobros y modificaciones', permisos: [
    ['cobros.ver', 'Consultar controles y datos de cobro'], ['cobros.editar', 'Modificar observaciones y excepciones de cobro'],
    ['cobros.exportar', 'Descargar controles de cobros'], ['cobros.preparar', 'Preparar controles de modificaciones'], ['cobros.confirmar', 'Confirmar controles enviados a jefatura'],
  ] },
  { id: 'whatsapp', nombre: 'WhatsApp', descripcion: 'Conserva el acceso privado actual. El propietario puede delegarlo seleccionando expresamente estos permisos.', permisos: [
    ['whatsapp.ver', 'Consultar el panel privado'], ['whatsapp.actualizar', 'Actualizar la lectura'],
    ['whatsapp.verificar', 'Preparar propuestas sin ejecutarlas'], ['whatsapp.aplicar', 'Confirmar reincorporaciones y retiradas'], ['whatsapp.vincular', 'Vincular la sesión de WhatsApp'],
  ] },
  { id: 'configuracion', nombre: 'Configuración', permisos: [
    ['configuracion.ver', 'Abrir Configuración'], ['configuracion.festivos', 'Gestionar festivos'],
    ['analisis.ver', 'Consultar análisis deportivos'], ['analisis.gestionar', 'Gestionar análisis y vídeos'],
  ] },
  { id: 'usuarios', nombre: 'Gestión de usuarios', permisos: [
    ['usuarios.ver', 'Consultar usuarios y auditoría'], ['usuarios.crear', 'Crear cuentas'], ['usuarios.editar', 'Modificar nombres y apellidos'],
    ['usuarios.permisos', 'Asignar perfiles y permisos'], ['usuarios.desactivar', 'Desactivar y reactivar cuentas'],
  ] },
] as const;

export type Permiso = typeof GRUPOS_PERMISOS[number]['permisos'][number][0];
export const PERMISOS: Permiso[] = GRUPOS_PERMISOS.flatMap(g=>g.permisos.map(p=>p[0]));
export const ROLES = ['administrador_superior', 'administrador', 'entrenador_principal', 'entrenador_auxiliar', 'personalizado'] as const;
export type RolSistema = typeof ROLES[number];
export type RolUsuario = RolSistema | `perfil_${string}`;
// Valores de la implantación inicial; el catálogo vigente se obtiene de la base de datos.
export const NOMBRES_ROLES: Record<RolSistema,string> = {
  administrador_superior: 'Administrador superior', administrador: 'Administrador', entrenador_principal: 'Entrenador principal',
  entrenador_auxiliar: 'Entrenador auxiliar', personalizado: 'Personalizado',
};
export const NIVEL_ROL: Record<RolSistema,number> = {administrador_superior:100,administrador:80,entrenador_principal:50,entrenador_auxiliar:20,personalizado:60};

export function dependencias(permiso: Permiso): Permiso[] {
  if(permiso==='dashboard.ver') return [];
  if(permiso.startsWith('observaciones.')) return ['expedientes.ver'];
  if(permiso==='expedientes.ver') return ['gimnastas.ver','grupos.ver','asistencia.ver','conjuntos.ver'];
  if(permiso==='grupos.ver' || permiso==='conjuntos.ver') return ['gimnastas.ver'];
  if(permiso==='asistencia.ver') return ['grupos.ver'];
  if(permiso==='asistencia.editar') return ['asistencia.registrar'];
  if(permiso==='gimnastas.eliminar') return ['gimnastas.ver','conjuntos.ver'];
  if(permiso==='conjuntos.eliminar') return ['conjuntos.ver','conjuntos.tarifas'];
  if(permiso==='competiciones.eliminar') return ['competiciones.editar','competiciones.documentos','competiciones.participantes'];
  if(permiso==='cobros.ver') return ['grupos.ver','asistencia.ver'];
  if(permiso==='cobros.preparar') return ['cobros.exportar'];
  if(permiso==='grupos.eliminar') return ['grupos.editar'];
  if(permiso==='competiciones.ver') return ['conjuntos.ver'];
  if(permiso==='grupos.horarios') return ['grupos.matriculas'];
  if(permiso==='grupos.matriculas') return ['cobros.ver'];
  if(permiso==='configuracion.festivos') return ['configuracion.ver'];
  if(permiso==='usuarios.permisos' || permiso==='usuarios.desactivar') return ['usuarios.editar'];
  if(permiso==='analisis.gestionar') return ['analisis.ver'];
  if(permiso==='analisis.ver') return ['gimnastas.ver'];
  if(permiso==='whatsapp.ver') return ['grupos.ver'];
  if(permiso==='whatsapp.aplicar') return ['whatsapp.verificar'];
  const modulo=permiso.split('.')[0];
  const view=`${modulo}.ver` as Permiso;
  return permiso!==view && PERMISOS.includes(view) ? [view] : [];
}

export function completarPermisos(permisos: readonly Permiso[]): Permiso[] {
  const selected=new Set<Permiso>();
  const add=(p:Permiso)=>{if(!selected.has(p)){selected.add(p);dependencias(p).forEach(add);}};
  permisos.forEach(add);
  return PERMISOS.filter(p=>selected.has(p));
}
export function cambiarPermiso(permisos: readonly Permiso[],permiso:Permiso,activo:boolean): Permiso[] {
  if(activo) return completarPermisos([...permisos,permiso]);
  let next=permisos.filter(p=>p!==permiso),changed=true;
  while(changed){const old=next.length;next=next.filter(p=>dependencias(p).every(d=>next.includes(d)));changed=old!==next.length;}
  return next;
}
export const PERMISOS_ROL: Record<RolSistema,Permiso[]> = {
  administrador_superior: [...PERMISOS],
  administrador: PERMISOS.filter(p=>!p.startsWith('whatsapp.') && !['usuarios.permisos','cobros.confirmar'].includes(p)),
  entrenador_principal: completarPermisos(PERMISOS.filter(p=>['dashboard.ver'].includes(p) || ['gimnastas','expedientes','observaciones','grupos','asistencia','conjuntos','competiciones'].includes(p.split('.')[0]) && !p.endsWith('.eliminar'))),
  entrenador_auxiliar: completarPermisos(['dashboard.ver','gimnastas.ver','grupos.ver','asistencia.ver','asistencia.registrar','expedientes.ver','observaciones.crear']),
  personalizado: [],
};

export type PerfilUsuario = {id:RolUsuario;nombre:string;nivel:number;permisos:Permiso[];version:number;sistema:boolean;usuarios:number};
export type AccesoUsuario = {id:string;nombre:string;apellidos:string;rol:RolUsuario;etiqueta:string;es_propietario:boolean;activo:boolean;permisos:Permiso[];version:number;nivel?:number;perfil_version?:number};
export type UsuarioGestion = AccesoUsuario & {email:string;created_at:string;alta_pendiente:boolean};
export function puede(acceso:AccesoUsuario | null | undefined,permiso:Permiso): boolean {
  return Boolean(acceso?.activo && acceso.permisos.includes(permiso));
}
export function nivelUsuario(usuario:AccesoUsuario):number {
  return usuario.nivel ?? (NIVEL_ROL as Partial<Record<RolUsuario,number>>)[usuario.rol] ?? 0;
}
export function puedeGestionar(actor:AccesoUsuario,objetivo:AccesoUsuario): boolean {
  return actor.activo && !objetivo.es_propietario && actor.id!==objetivo.id && (actor.es_propietario || nivelUsuario(actor)>nivelUsuario(objetivo) && objetivo.permisos.every(p=>actor.permisos.includes(p)));
}

export function permisoRuta(path:string):Permiso | undefined {
  if(/^\/gimnastas\/nuevo(?:\/|$)/.test(path)) return 'gimnastas.crear';
  if(/^\/gimnastas\/[^/]+\/editar(?:\/|$)/.test(path)) return 'gimnastas.editar';
  if(/^\/gimnastas\/[^/]+$/.test(path)) return 'expedientes.ver';
  if(/^\/grupos\/whatsapp(?:\/|$)/.test(path)) return 'whatsapp.ver';
  if(/^\/grupos\/nuevo(?:\/|$)/.test(path)) return 'grupos.crear';
  if(/^\/conjuntos\/nuevo(?:\/|$)/.test(path)) return 'conjuntos.crear';
  if(/^\/competiciones\/nueva(?:\/|$)/.test(path)) return 'competiciones.crear';
  for(const [prefix,permission] of [['/gimnastas','gimnastas.ver'],['/grupos','grupos.ver'],['/conjuntos','conjuntos.ver'],['/asistencia','asistencia.ver'],['/competiciones','competiciones.ver'],['/configuracion','configuracion.ver'],['/usuarios','usuarios.ver']] as const)
    if(path===prefix || path.startsWith(prefix+'/')) return permission;
}
