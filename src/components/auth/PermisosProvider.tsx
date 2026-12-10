"use client";
import {createContext,useContext} from 'react';
import {puede,type AccesoUsuario,type Permiso} from '@/lib/autorizacion/permisos';
const Context=createContext<AccesoUsuario | null>(null);
export function PermisosProvider({acceso,children}:{acceso:AccesoUsuario;children:React.ReactNode}) {
  return <Context.Provider value={acceso}>{children}</Context.Provider>;
}
export const useAcceso=()=>useContext(Context);
export function Puede({permiso,children}:{permiso:Permiso;children:React.ReactNode}) {
  return puede(useAcceso(),permiso)?children:null;
}
export function PuedeAlguno({permisos,children}:{permisos:readonly Permiso[];children:React.ReactNode}) {
  const acceso=useAcceso();return permisos.some(p=>puede(acceso,p))?children:null;
}
