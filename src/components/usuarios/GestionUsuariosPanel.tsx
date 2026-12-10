"use client";
import {useId,useState} from 'react';
import {useRouter} from 'next/navigation';
import {crearUsuarioAction,guardarUsuarioAction} from '@/app/(app)/usuarios/actions';
import {PageHeader} from '@/components/ui/PageHeader';
import {ModalAnimado} from '@/components/ui/ModalAnimado';
import {IconButton} from '@/components/ui/IconButton';
import {AppIcon} from '@/components/ui/AppIcon';
import {puede,puedeGestionar,nivelUsuario,type AccesoUsuario,type UsuarioGestion,type RolUsuario,type Permiso,type PerfilUsuario} from '@/lib/autorizacion/permisos';
import type {GestionUsuarios} from '@/repositories/UsuarioRepository';
import {EditorPermisos} from './EditorPermisos';
import {GestionPerfiles} from './GestionPerfiles';
import {SegmentedControl} from '@/components/ui/SegmentedControl';

const CAMPO='form-control min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10 disabled:bg-slate-50 disabled:text-slate-500';
const ACCIONES_AUDITORIA:Record<string,string>={crear:'Creó la cuenta de',actualizar:'Actualizó a',perfil_creado:'Creó el perfil',perfil_actualizado:'Actualizó el perfil',perfil_eliminado:'Eliminó el perfil'};
function FormularioUsuario({actor,usuario,perfiles,onClose,onSaved,onBusy}:{actor:AccesoUsuario;usuario:UsuarioGestion | null;perfiles:PerfilUsuario[];onClose:()=>void;onSaved:(message:string)=>void;onBusy:(busy:boolean)=>void}) {
  const id=useId();
  const [nombre,setNombre]=useState(usuario?.nombre || '');
  const [apellidos,setApellidos]=useState(usuario?.apellidos || '');
  const [rol,setRol]=useState<RolUsuario>(usuario?.rol || 'entrenador_auxiliar');
  const [permisos,setPermisos]=useState<Permiso[]>(usuario?.permisos || perfiles.find(p=>p.id==='entrenador_auxiliar')?.permisos || []);
  const [etiqueta,setEtiqueta]=useState(usuario?.etiqueta || '');
  const [activo,setActivo]=useState(usuario?.activo ?? true);
  const [email,setEmail]=useState(usuario?.email || '');
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [confirmado,setConfirmado]=useState(false);
  const propio=Boolean(usuario?.es_propietario);
  const puedeRol=!propio && (!usuario || puede(actor,'usuarios.permisos'));
  const puedeEstado=!propio && (!usuario || puede(actor,'usuarios.desactivar'));
  const perfil=perfiles.find(p=>p.id===rol);
  const visibles=rol==='personalizado'?permisos:usuario?.rol===rol?usuario.permisos:perfil?.permisos || [];
  const cambioAcceso=Boolean(usuario && (usuario.rol!==rol || usuario.activo!==activo || rol==='personalizado' && (usuario.etiqueta!==etiqueta || JSON.stringify([...usuario.permisos].sort())!==JSON.stringify([...permisos].sort()))));
  function elegirRol(next:RolUsuario){const elegido=perfiles.find(p=>p.id===next);setRol(next);setPermisos(next==='personalizado'?[...visibles]:elegido?.permisos || []);setEtiqueta(next==='personalizado'?'Perfil personalizado':elegido?.nombre || '');setConfirmado(false);}
  return <form onSubmit={async event=>{
    event.preventDefault();if(busy || cambioAcceso && !confirmado) return;
    setBusy(true);onBusy(true);setError('');
    try {
      const base={nombre,apellidos,rol,permisos:rol==='personalizado'?permisos:[],etiqueta:rol==='personalizado'?etiqueta:perfil?.nombre || '',activo,perfil_version:perfil?.version};
      const result=usuario?await guardarUsuarioAction({...base,id:usuario.id,version:usuario.version}):await crearUsuarioAction({...base,email,password});
      if(result.error){setError(result.error);return;}
      setPassword('');onSaved(result.success || 'Usuario guardado.');
    } catch {setError('No se pudo conectar. Conserva los datos y vuelve a intentarlo.');}
    finally{setBusy(false);onBusy(false);}
  }}>
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6"><div><p className="text-xs font-semibold text-emerald-700">Equipo del club</p><h2 className="mt-1 text-xl font-bold">{usuario?'Editar usuario':'Crear usuario'}</h2></div><IconButton icon="close" label="Cerrar formulario" disabled={busy} onClick={onClose}/></div>
    <fieldset disabled={busy} className="space-y-5 p-5 sm:p-6">
      {error?<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>:null}
      <div className="grid gap-4 sm:grid-cols-2"><label htmlFor={`${id}-nombre`} className="space-y-1.5 text-sm font-medium"><span>Nombre</span><input id={`${id}-nombre`} className={CAMPO} autoComplete="given-name" maxLength={80} required value={nombre} onChange={e=>setNombre(e.target.value)}/></label>
        <label htmlFor={`${id}-apellidos`} className="space-y-1.5 text-sm font-medium"><span>Apellidos</span><input id={`${id}-apellidos`} className={CAMPO} autoComplete="family-name" maxLength={120} required value={apellidos} onChange={e=>setApellidos(e.target.value)}/></label></div>
      <label htmlFor={`${id}-email`} className="block space-y-1.5 text-sm font-medium"><span>Correo de acceso</span><input id={`${id}-email`} className={CAMPO} type="email" autoComplete="off" maxLength={254} required disabled={Boolean(usuario)} value={email} onChange={e=>setEmail(e.target.value)}/></label>
      {!usuario?<label htmlFor={`${id}-password`} className="block space-y-1.5 text-sm font-medium"><span id={`${id}-password-label`}>Contraseña inicial</span><input id={`${id}-password`} aria-labelledby={`${id}-password-label`} aria-describedby={`${id}-password-ayuda`} className={CAMPO} type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/><span id={`${id}-password-ayuda`} className="block text-xs font-normal text-slate-500">Al menos 12 caracteres. Comparte el acceso con el entrenador de forma privada.</span></label>:null}
      <div className="border-t border-slate-100 pt-5"><label htmlFor={`${id}-rol`} className="block space-y-1.5 text-sm font-medium"><span id={`${id}-rol-label`}>Perfil de usuario</span><select id={`${id}-rol`} aria-labelledby={`${id}-rol-label`} className={CAMPO} value={rol} disabled={!puedeRol} onChange={e=>elegirRol(e.target.value as RolUsuario)}>
        {perfiles.map(p=><option key={p.id} value={p.id} disabled={!actor.es_propietario && (p.nivel>=nivelUsuario(actor) || p.id!=='personalizado' && p.permisos.some(permiso=>!actor.permisos.includes(permiso)))}>{p.id==='personalizado'?'Personalizado · solo esta cuenta':p.nombre}</option>)}</select></label>
        {propio?<p className="mt-2 text-xs text-slate-500">Cuenta propietaria: conserva siempre sus permisos máximos y su acceso activo.</p>:<p className="mt-2 text-xs text-slate-500">Los perfiles compartidos se gestionan en Perfiles. Elige Personalizado para ajustar únicamente esta cuenta.</p>}
      </div>
      {rol==='personalizado'?<label htmlFor={`${id}-etiqueta`} className="block space-y-1.5 text-sm font-medium"><span>Nombre del perfil personalizado</span><input id={`${id}-etiqueta`} className={CAMPO} maxLength={60} value={etiqueta} disabled={!puedeRol} placeholder="Por ejemplo, apoyo en competiciones" onChange={e=>{setEtiqueta(e.target.value);setConfirmado(false);}}/></label>:null}
      <EditorPermisos value={visibles} disponibles={actor.permisos} onChange={rol==='personalizado' && puedeRol?value=>{setPermisos(value);setConfirmado(false);}:undefined}/>
      {rol==='personalizado'?<p className="mt-2 text-xs leading-relaxed text-slate-500">Los permisos de consulta necesarios se activan juntos. Solo puedes delegar permisos que tú tengas; la cuenta propietaria y los administradores superiores permanecen protegidos.</p>:null}
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={activo} disabled={!puedeEstado} onChange={e=>{setActivo(e.target.checked);setConfirmado(false);}}/>Cuenta activa</label>
      {!activo?<p className="text-xs text-slate-500">La cuenta no podrá utilizar la plataforma. Se conserva su historial.</p>:null}
      {cambioAcceso?<label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" checked={confirmado} onChange={e=>setConfirmado(e.target.checked)}/>Confirmo el cambio de perfil, permisos o estado de esta cuenta.</label>:null}
    </fieldset>
    <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 p-5 sm:p-6"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancelar</button><button type="submit" className="primary-action" disabled={busy || cambioAcceso && !confirmado}>{busy?'Guardando…':usuario?'Guardar cambios':'Crear cuenta'}</button></div>
  </form>;
}

export function GestionUsuariosPanel({actor,datos}:{actor:AccesoUsuario;datos:GestionUsuarios}) {
  const router=useRouter();
  const [busqueda,setBusqueda]=useState('');
  const [abierto,setAbierto]=useState(false);
  const [editando,setEditando]=useState<UsuarioGestion | null>(null);
  const [mensaje,setMensaje]=useState('');
  const [guardando,setGuardando]=useState(false);
  const [seccion,setSeccion]=useState<'usuarios'|'perfiles'>('usuarios');
  const encontrados=datos.usuarios.filter(u=>`${u.nombre} ${u.apellidos} ${u.email}`.toLocaleLowerCase('es').includes(busqueda.toLocaleLowerCase('es').trim()));
  return <div className="space-y-6 animate-panel-in">
    <PageHeader eyebrow="Administración" title="Gestión de usuarios" icon="users" description="Cuentas, perfiles y permisos del equipo." actions={seccion==='usuarios' && puede(actor,'usuarios.crear')?<button type="button" className="primary-action" onClick={()=>{setEditando(null);setAbierto(true);}}><AppIcon name="plus" className="h-4 w-4"/>Crear usuario</button>:null}/>
    {mensaje?<p role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{mensaje}</p>:null}
    <div className="surface-card p-4 sm:p-5"><p className="text-sm leading-relaxed text-slate-600">{actor.es_propietario?'Tu cuenta es la propietaria y puede gestionar todos los perfiles, incluidos otros administradores superiores.':'Puedes gestionar cuentas de nivel inferior dentro de tus permisos. Los administradores superiores solo los puede gestionar la cuenta propietaria.'}</p></div>
    {actor.es_propietario?<SegmentedControl value={seccion} options={[{value:'usuarios',label:'Usuarios'},{value:'perfiles',label:'Perfiles'}]} onChange={value=>{setSeccion(value);setMensaje('');}} ariaLabel="Gestión del equipo"/>:null}
    {seccion==='perfiles' && actor.es_propietario?<GestionPerfiles perfiles={datos.perfiles}/>:<>
    <section className="surface-card overflow-hidden" aria-label="Usuarios del club"><div className="border-b border-slate-100 p-4 sm:p-5"><label className="sr-only" htmlFor="buscar-usuario">Buscar usuario</label><input id="buscar-usuario" className={CAMPO} type="search" placeholder="Buscar por nombre, apellidos o correo…" value={busqueda} onChange={e=>setBusqueda(e.target.value)}/><p className="mt-3 text-xs text-slate-500">{datos.usuarios.length} cuentas · {datos.usuarios.filter(u=>u.activo && !u.alta_pendiente).length} activas</p></div>
      <ul className="divide-y divide-slate-100">{encontrados.map(u=>{
        const editable=puede(actor,'usuarios.editar') && (puedeGestionar(actor,u) || actor.es_propietario && actor.id===u.id);
        return <li key={u.id} className="flex items-center gap-3 p-4 sm:gap-4 sm:px-5"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-semibold text-emerald-800">{(u.nombre || u.email).slice(0,1).toUpperCase()}</span><div className="min-w-0 flex-1"><p className="break-words font-semibold text-slate-900">{`${u.nombre} ${u.apellidos}`.trim() || 'Nombre pendiente'}{u.id===actor.id?<span className="ml-2 text-xs font-normal text-slate-500">Tú</span>:null}</p><p className="break-all text-sm text-slate-500">{u.email}</p><div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{u.etiqueta}</span>{u.es_propietario?<span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">Propietario</span>:null}{!u.activo || u.alta_pendiente?<span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">{u.alta_pendiente?'Alta incompleta':'Inactiva'}</span>:null}</div></div>{editable?<IconButton icon="edit" label={`Editar ${`${u.nombre} ${u.apellidos}`.trim() || u.email}`} onClick={()=>{setEditando(u);setAbierto(true);}}/>:null}</li>;
      })}</ul>{!encontrados.length?<p className="p-6 text-sm text-slate-500">No hay usuarios que coincidan.</p>:null}
    </section>
    </>}
    <details className="surface-card p-4 sm:p-5"><summary className="cursor-pointer font-semibold">Actividad de usuarios</summary>{!datos.auditoria.length?<p className="mt-3 text-sm text-slate-500">Aquí aparecerán las altas y los cambios de perfil, permisos o estado.</p>:<ul className="mt-3 divide-y divide-slate-100">{datos.auditoria.map(a=><li key={a.id} className="py-3 text-sm"><p><strong>{a.actor}</strong> · {ACCIONES_AUDITORIA[a.accion] || 'Actualizó a'} {a.usuario}</p><time className="text-xs text-slate-500" dateTime={a.created_at}>{new Date(a.created_at).toLocaleString('es-ES',{timeZone:'Europe/Madrid'})}</time></li>)}</ul>}</details>
    <ModalAnimado abierto={abierto} onCerrar={()=>{if(!guardando) setAbierto(false);}} etiqueta={editando?'Editar usuario':'Crear usuario'} tamano="lg">{abierto?<FormularioUsuario key={editando?.id || 'nuevo'} actor={actor} usuario={editando} perfiles={datos.perfiles} onBusy={setGuardando} onClose={()=>setAbierto(false)} onSaved={text=>{setAbierto(false);setMensaje(text);router.refresh();}}/>:null}</ModalAnimado>
  </div>;
}
