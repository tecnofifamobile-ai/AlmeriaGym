import 'server-only';
import {cache} from 'react';
import {createClient} from '@/lib/supabase/server';
import {puede,type AccesoUsuario,type Permiso} from './permisos';

// Request-scoped only: revocation never waits for a global/JWT role cache.
export const obtenerAcceso = cache(async ():Promise<AccesoUsuario | null>=>{
  const db=await createClient();
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError || !user || user.is_anonymous) return null;
  const {data,error}=await db.rpc('mi_acceso');
  if(error) throw new Error('No se pudieron comprobar los permisos. Inténtalo de nuevo.');
  return data as AccesoUsuario | null;
});
export class PermisoDenegado extends Error {
  constructor(){super('No tienes permiso para realizar esta acción.');this.name='PermisoDenegado';}
}
export async function exigirPermiso(permiso:Permiso) {
  const acceso=await obtenerAcceso();
  if(!puede(acceso,permiso)) throw new PermisoDenegado();
  return acceso!;
}
export async function exigirAcceso() {
  const acceso=await obtenerAcceso();
  if(!acceso?.activo) throw new PermisoDenegado();
  return acceso;
}
