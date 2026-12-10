import 'server-only';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/admin';
import {exigirPermiso} from '@/lib/autorizacion/server';
import type {UsuarioGestion,PerfilUsuario} from '@/lib/autorizacion/permisos';
import type {DatosNuevoUsuario,DatosUsuario,DatosPerfil} from '@/validators/usuario.schema';

export type AuditoriaUsuario={id:number;accion:string;actor:string;usuario:string;created_at:string};
export type GestionUsuarios={usuarios:UsuarioGestion[];perfiles:PerfilUsuario[];auditoria:AuditoriaUsuario[]};
export class UsuarioRepository {
  static async listar():Promise<GestionUsuarios> {
    await exigirPermiso('usuarios.ver');
    const db=await createClient();
    const {data,error}=await db.rpc('listar_usuarios_internos');
    if(error) throw new Error('No se pudieron cargar los usuarios.');
    return data as GestionUsuarios;
  }
  private static payload(datos:DatosUsuario,crear:boolean) {
    return {p_id:datos.id ?? null,p_nombre:datos.nombre,p_apellidos:datos.apellidos,p_rol:datos.rol,
      p_permisos:datos.rol==='personalizado'?datos.permisos:[],p_etiqueta:datos.etiqueta,
      p_activo:datos.activo,p_version:datos.version ?? 1,p_crear:crear,p_version_perfil:datos.perfil_version ?? null};
  }
  static async guardar(datos:DatosUsuario) {
    await exigirPermiso('usuarios.editar');
    if(!datos.id || !datos.version) throw new Error('Recarga la cuenta antes de guardar.');
    const db=await createClient();
    const {error}=await db.rpc('guardar_usuario_interno',this.payload(datos,false));
    if(error) throw new Error(error.code==='40001'?'Otro administrador modificó esta cuenta. Recarga antes de guardar.':error.code==='42501'?'No puedes modificar esta cuenta o asignar esos permisos.':'No se pudieron guardar los cambios. Revisa el perfil y sus permisos.');
  }
  static async crear(datos:DatosNuevoUsuario) {
    await exigirPermiso('usuarios.crear');
    const db=await createClient();
    const payload=this.payload(datos,true);
    // Authorize before the Auth API; the SQL transaction checks again after creation.
    const {error:denied}=await db.rpc('validar_gestion_usuario',{p_id:null,p_rol:payload.p_rol,p_permisos:payload.p_permisos,p_activo:payload.p_activo,p_crear:true,p_version_perfil:payload.p_version_perfil});
    if(denied) throw new Error(denied.code==='40001'?'El perfil ha cambiado. Recarga antes de crear la cuenta.':'No puedes crear una cuenta con ese perfil o esos permisos.');
    const admin=createServiceClient();
    const {data,error}=await admin.auth.admin.createUser({email:datos.email,password:datos.password,email_confirm:true});
    if(error || !data.user) throw new Error(error?.code==='email_exists' || error?.code==='user_already_exists'?'Ya existe una cuenta con ese correo.':'No se pudo crear la cuenta. Comprueba el correo y la contraseña inicial.');
    const {error:profileError}=await db.rpc('guardar_usuario_interno',{...payload,p_id:data.user.id});
    if(profileError) {
      // Never leave a newly created account with elevated access. The Auth trigger
      // initially creates it inactive and without permissions; compensation affects only this new ID.
      const {error:cleanupError}=await admin.auth.admin.deleteUser(data.user.id);
      throw new Error(cleanupError?'El alta quedó incompleta y sin acceso. Recarga el listado antes de volver a crearla.':'No se pudo completar el alta. No se ha creado una cuenta activa.');
    }
  }
  static async guardarPerfil(datos:DatosPerfil) {
    const actor=await exigirPermiso('usuarios.permisos');
    if(!actor.es_propietario) throw new Error('Solo la cuenta propietaria puede gestionar perfiles compartidos.');
    const db=await createClient();
    const {error}=await db.rpc('guardar_perfil_usuario',{p_id:datos.id ?? null,p_nombre:datos.nombre,p_permisos:datos.permisos,p_version:datos.version ?? null});
    if(error) throw new Error(error.code==='40001'?'El perfil ha cambiado. Recarga antes de guardar.':error.code==='23505'?'Ya existe un perfil con ese nombre.':error.code==='42501'?'Este perfil está protegido.':'No se pudo guardar el perfil. Revisa su nombre y permisos.');
  }
  static async eliminarPerfil(id:string,version:number) {
    const actor=await exigirPermiso('usuarios.permisos');
    if(!actor.es_propietario) throw new Error('Solo la cuenta propietaria puede gestionar perfiles compartidos.');
    const db=await createClient();
    const {error}=await db.rpc('eliminar_perfil_usuario',{p_id:id,p_version:version});
    if(error) throw new Error(error.code==='40001'?'El perfil ha cambiado. Recarga antes de eliminarlo.':error.code==='23503'?'El perfil tiene usuarios asignados. Cámbialos de perfil antes de eliminarlo.':error.code==='42501'?'Este perfil está protegido.':'No se pudo eliminar el perfil.');
  }
}
