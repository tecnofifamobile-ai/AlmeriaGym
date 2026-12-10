"use client";
import {useId,useState} from 'react';
import {useRouter} from 'next/navigation';
import {guardarPerfilAction,eliminarPerfilAction} from '@/app/(app)/usuarios/actions';
import {ModalAnimado} from '@/components/ui/ModalAnimado';
import {IconButton} from '@/components/ui/IconButton';
import {AppIcon} from '@/components/ui/AppIcon';
import {EditorPermisos} from './EditorPermisos';
import type {PerfilUsuario,Permiso} from '@/lib/autorizacion/permisos';

const CAMPO='form-control min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10';
function FormularioPerfil({perfil,perfiles,onClose,onSaved,onBusy}:{perfil:PerfilUsuario | null;perfiles:PerfilUsuario[];onClose:()=>void;onSaved:(message:string)=>void;onBusy:(busy:boolean)=>void}) {
  const id=useId();
  const [nombre,setNombre]=useState(perfil?.nombre || '');
  const [permisos,setPermisos]=useState<Permiso[]>(perfil?.permisos || []);
  const [confirmado,setConfirmado]=useState(false);
  const [eliminar,setEliminar]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function guardar(borrar=false) {
    if(busy || !borrar && perfil && perfil.usuarios>0 && !confirmado) return;
    setBusy(true);onBusy(true);setError('');
    try {
      const result=borrar && perfil?await eliminarPerfilAction({id:perfil.id,version:perfil.version}):await guardarPerfilAction({id:perfil?.id,nombre,permisos,version:perfil?.version});
      if(result.error){setError(result.error);return;}
      onSaved(result.success || 'Perfil guardado.');
    } catch {setError('No se pudo conectar. Conserva los cambios y vuelve a intentarlo.');}
    finally {setBusy(false);onBusy(false);}
  }
  return <form onSubmit={e=>{e.preventDefault();void guardar();}}>
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6"><div><p className="text-xs font-semibold text-emerald-700">Perfiles compartidos</p><h2 className="mt-1 text-xl font-bold">{perfil?'Editar perfil':'Crear perfil'}</h2></div><IconButton icon="close" label="Cerrar perfil" disabled={busy} onClick={onClose}/></div>
    <fieldset disabled={busy} className="space-y-5 p-5 sm:p-6">
      {error?<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>:null}
      <label htmlFor={`${id}-nombre`} className="block space-y-1.5 text-sm font-medium"><span>Nombre del perfil</span><input id={`${id}-nombre`} className={CAMPO} required minLength={2} maxLength={60} value={nombre} onChange={e=>{setNombre(e.target.value);setConfirmado(false);}} placeholder="Por ejemplo, entrenador de apoyo"/></label>
      {!perfil?<label htmlFor={`${id}-base`} className="block space-y-1.5 text-sm font-medium"><span id={`${id}-base-label`}>Copiar permisos de</span><select id={`${id}-base`} aria-labelledby={`${id}-base-label`} className={CAMPO} defaultValue="" onChange={e=>setPermisos(perfiles.find(p=>p.id===e.target.value)?.permisos.slice() || [])}><option value="">Sin permisos iniciales</option>{perfiles.filter(p=>p.id!=='personalizado').map(p=><option value={p.id} key={p.id}>{p.nombre}</option>)}</select></label>:null}
      <p className="text-sm leading-relaxed text-slate-600">{perfil?`${perfil.usuarios} ${perfil.usuarios===1?'cuenta usa':'cuentas usan'} este perfil. Los cambios se aplicarán a todas ellas.`:'Este perfil se podrá asignar a varias cuentas. Sus permisos se mantendrán unidos al perfil.'}</p>
      <EditorPermisos value={permisos} onChange={value=>{setPermisos(value);setConfirmado(false);}}/>
      <p className="text-xs leading-relaxed text-slate-500">Las consultas necesarias se activan junto con cada acción. Solo la cuenta propietaria puede modificar estos perfiles.</p>
      {perfil && perfil.usuarios>0?<label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" checked={confirmado} onChange={e=>setConfirmado(e.target.checked)}/>Confirmo aplicar los cambios a {perfil.usuarios===1?'la cuenta asignada':`las ${perfil.usuarios} cuentas asignadas`} a este perfil.</label>:null}
      {perfil && !perfil.sistema && perfil.usuarios===0?<div className="border-t border-slate-100 pt-4">{eliminar?<div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-3"><p className="text-sm text-rose-800">¿Eliminar este perfil sin usuarios? Esta acción no elimina ninguna cuenta.</p><div className="flex flex-wrap gap-3"><button type="button" className="danger-action" onClick={()=>void guardar(true)}>Sí, eliminar perfil</button><button type="button" className="secondary-action" onClick={()=>setEliminar(false)}>Cancelar eliminación</button></div></div>:<button type="button" className="text-sm font-medium text-rose-700" onClick={()=>setEliminar(true)}>Eliminar perfil sin usuarios</button>}</div>:null}
    </fieldset>
    <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 p-5 sm:p-6"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancelar</button><button type="submit" className="primary-action" disabled={busy || Boolean(perfil && perfil.usuarios>0 && !confirmado)}>{busy?'Guardando…':perfil?'Guardar perfil':'Crear perfil'}</button></div>
  </form>;
}

export function GestionPerfiles({perfiles}:{perfiles:PerfilUsuario[]}) {
  const router=useRouter();
  const [abierto,setAbierto]=useState(false);
  const [editando,setEditando]=useState<PerfilUsuario | null>(null);
  const [guardando,setGuardando]=useState(false);
  const [mensaje,setMensaje]=useState('');
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-lg font-bold">Perfiles compartidos</h2><p className="mt-1 text-sm text-slate-500">Define un nombre y permisos; después asígnalos a las cuentas.</p></div><button type="button" className="primary-action" onClick={()=>{setEditando(null);setAbierto(true);}}><AppIcon name="plus" className="h-4 w-4"/>Crear perfil</button></div>
    {mensaje?<p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{mensaje}</p>:null}
    <ul className="surface-card divide-y divide-slate-100 overflow-hidden">{perfiles.filter(p=>p.id!=='personalizado').map(p=><li key={p.id} className="flex items-center gap-4 p-4 sm:p-5"><div className="min-w-0 flex-1"><h3 className="break-words font-semibold">{p.nombre}</h3><p className="mt-1 text-sm text-slate-500">{p.permisos.length} permisos · {p.usuarios} {p.usuarios===1?'cuenta':'cuentas'}</p></div>{p.id==='administrador_superior'?<span className="text-xs text-slate-500">Protegido</span>:<IconButton icon="edit" label={`Editar perfil ${p.nombre}`} onClick={()=>{setEditando(p);setAbierto(true);}}/>}</li>)}</ul>
    <p className="text-xs leading-relaxed text-slate-500">Administrador superior conserva el acceso máximo y su protección. Los perfiles nuevos tienen un nivel de gestión inferior al administrador. También puedes usar permisos individuales al editar una cuenta.</p>
    <ModalAnimado abierto={abierto} etiqueta={editando?'Editar perfil':'Crear perfil'} tamano="lg" onCerrar={()=>{if(!guardando)setAbierto(false);}}>{abierto?<FormularioPerfil key={editando?.id || 'nuevo'} perfil={editando} perfiles={perfiles} onBusy={setGuardando} onClose={()=>setAbierto(false)} onSaved={message=>{setAbierto(false);setMensaje(message);router.refresh();}}/>:null}</ModalAnimado>
  </div>;
}
