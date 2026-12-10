"use client";
import {GRUPOS_PERMISOS,PERMISOS,cambiarPermiso,type Permiso} from '@/lib/autorizacion/permisos';

export function EditorPermisos({value,onChange,disponibles=PERMISOS}:{value:readonly Permiso[];onChange?:(value:Permiso[])=>void;disponibles?:readonly Permiso[]}) {
  return <section aria-label="Permisos del perfil">
    <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-semibold">Permisos</h3><span className="text-xs text-slate-500">{value.length} de {PERMISOS.length}</span></div>
    <div className="space-y-2">{GRUPOS_PERMISOS.map(grupo=><details key={grupo.id} className="rounded-xl border border-slate-200 bg-white">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">{grupo.nombre}<span className="ml-2 font-normal text-slate-500">{grupo.permisos.filter(([p])=>value.includes(p)).length}/{grupo.permisos.length}</span></summary>
      <div className="space-y-1 border-t border-slate-100 px-4 py-2">{'descripcion' in grupo?<p className="py-2 text-xs leading-relaxed text-slate-500">{grupo.descripcion}</p>:null}{grupo.permisos.map(([p,label])=><label key={p} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-700" checked={value.includes(p)} disabled={!onChange || !disponibles.includes(p)} onChange={e=>onChange?.(cambiarPermiso(value,p,e.target.checked))}/>{label}</label>)}</div>
    </details>)}</div>
  </section>;
}
