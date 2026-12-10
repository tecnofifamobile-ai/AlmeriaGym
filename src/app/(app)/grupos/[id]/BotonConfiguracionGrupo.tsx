"use client";
import {Puede} from '@/components/auth/PermisosProvider';


import { SettingsSwitch } from "@/components/ui/SettingsSwitch";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ModalAnimado } from "@/components/ui/ModalAnimado";
import { updateGrupo, deleteGrupo } from "../actions";
import { SelectorHorarioDias } from "@/components/ui/SelectorHorarioDias";
import { IconButton } from "@/components/ui/IconButton";

interface Props {
  grupoId: string;
  grupo: any;
}

export function BotonConfiguracionGrupo({ grupoId, grupo }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [tieneLimite, setTieneLimite] = useState(!!(grupo.fecha_inicio || grupo.fecha_fin));
  const [cargando, setCargando] = useState(false);
  const router = useRouter();

  const handleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCargando(true);
    try {
      const formData = new FormData(e.currentTarget);
      const dias = formData.getAll("dias").map((d) => d.toString());
      const horariosRaw = formData.get("horarios") as string;
      let horarios = null;
      if (horariosRaw) { try { horarios = JSON.parse(horariosRaw); } catch(e) {} }
      
      const tiene_limite = formData.get("tiene_limite") === "true";
      const fecha_inicio = tiene_limite ? formData.get("fecha_inicio") as string : null;
      const fecha_fin = tiene_limite ? formData.get("fecha_fin") as string : null;

      const payload = {
        nombre: formData.get("nombre") as string,
        sede: formData.get("sede") as string,
        entrenador: formData.get("entrenador") as string,
        telefono_contacto: formData.get("telefono_contacto") as string,
        dias: dias,
        horarios: horarios,
        fecha_inicio: fecha_inicio || null,
        fecha_fin: fecha_fin || null,
      };

      await updateGrupo(grupoId, payload);
      setAbierto(false);
    } catch (err) {
      console.error(err);
      alert("Error al actualizar el grupo");
    } finally {
      setCargando(false);
    }
  };

  const handleToggleArchive = async () => { setCargando(true); try { await updateGrupo(grupoId, { estado: grupo.estado === "archivado" ? "activo" : "archivado" }); setAbierto(false); router.refresh(); } catch (err) { alert("Error al cambiar estado"); } finally { setCargando(false); } }; const handleDelete = async () => {
    if (!confirm("¿Quieres eliminar este grupo vacío? Los grupos con subgrupos, matrículas o historial de asistencia están protegidos.")) return;
    setCargando(true);
    try {
      await deleteGrupo(grupoId);
      router.push("/grupos");
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "No se pudo eliminar el grupo");
      setCargando(false);
    }
  };

  return (
    <>
      <IconButton icon="settings" label="Configuración del grupo" onClick={() => setAbierto(true)} />

      <ModalAnimado abierto={abierto} onCerrar={() => setAbierto(false)} etiqueta="Configurar Grupo">
        <div className="w-full bg-white p-5 sm:p-6 md:p-8">
          <h2 className="text-2xl font-semibold text-slate-900 mb-6">Configurar grupo</h2>
          
          <form onSubmit={handleUpdate} className="space-y-6">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Nombre del grupo</label>
              <input 
                name="nombre" 
                defaultValue={grupo.nombre} 
                required
                className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
              />
            </div>
            
            {grupo.padre_id ? (
              <>
                <input type="hidden" name="sede" value={grupo.sede || ""} />
                <input type="hidden" name="entrenador" value={grupo.entrenador || ""} />
                <input type="hidden" name="telefono_contacto" value={grupo.telefono_contacto || ""} />
              </>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">Sede</label>
                  <input 
                    name="sede" 
                    defaultValue={grupo.sede} 
                    required
                    className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">Entrenador/a</label>
                  <input 
                    name="entrenador" 
                    defaultValue={grupo.entrenador || ""} 
                    className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">Teléfono de Contacto</label>
                  <input 
                    name="telefono_contacto" 
                    defaultValue={grupo.telefono_contacto || ""} 
                    className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                  />
                </div>
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-slate-100 pt-6">
              <SettingsSwitch
                  id="tiene_limite_edit"
                  name="tiene_limite"
                  value="true"
                  checked={tieneLimite}
                  onChange={(e) => setTieneLimite(e.target.checked)}
                 label="Grupo temporal (con límite de fechas)" />
              
              <div className={`grid-cols-2 gap-4 pt-2 ${tieneLimite ? "grid" : "hidden"}`}>
                <div className="space-y-1.5">
                  <label htmlFor="fecha_inicio_edit" className="block text-sm font-medium text-slate-700">
                    Fecha de inicio
                  </label>
                  <input
                    type="date"
                    name="fecha_inicio"
                    id="fecha_inicio_edit"
                    defaultValue={grupo.fecha_inicio || ""}
                    className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="fecha_fin_edit" className="block text-sm font-medium text-slate-700">
                    Fecha de fin
                  </label>
                  <input
                    type="date"
                    name="fecha_fin"
                    id="fecha_fin_edit"
                    defaultValue={grupo.fecha_fin || ""}
                    className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all sm:text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4">
              <SelectorHorarioDias 
                diasDefecto={grupo.dias as string[] || []} 
                horariosDefecto={grupo.horarios || {}} 
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-6 border-t border-slate-100 mt-6 justify-between"><div className="flex gap-2"><Puede permiso="grupos.eliminar"><button type="button" onClick={handleDelete} disabled={cargando} className="inline-flex justify-center items-center bg-red-50 hover:bg-red-100 text-red-600 font-semibold py-2.5 px-6 rounded-xl transition-colors disabled:opacity-50">Eliminar grupo</button></Puede><button type="button" onClick={handleToggleArchive} disabled={cargando} className="inline-flex justify-center items-center bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold py-2.5 px-6 rounded-xl transition-colors disabled:opacity-50">{grupo.estado === "archivado" ? "Desarchivar" : "Archivar"}</button></div><button type="submit" disabled={cargando} className="inline-flex justify-center items-center bg-[#087f59] hover:bg-[#066948] text-white font-semibold py-2.5 px-8 rounded-xl transition-colors disabled:opacity-50 shadow-sm focus:outline-none focus:ring-4 focus:ring-emerald-500/30">{cargando ? "Guardando..." : "Guardar cambios"}</button></div></form>
        </div>
      </ModalAnimado>
    </>
  );
}

