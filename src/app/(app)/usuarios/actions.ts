"use server";
import {revalidatePath} from 'next/cache';
import {UsuarioRepository} from '@/repositories/UsuarioRepository';
import {crearUsuarioSchema,usuarioSchema,perfilSchema,eliminarPerfilSchema} from '@/validators/usuario.schema';
export type ResultadoUsuario={error?:string;success?:string};
export async function crearUsuarioAction(input:unknown):Promise<ResultadoUsuario> {
  const parsed=crearUsuarioSchema.safeParse(input);
  if(!parsed.success) return {error:parsed.error.issues[0]?.message || 'Revisa los datos.'};
  try {
    await UsuarioRepository.crear(parsed.data);revalidatePath('/usuarios');
    return {success:'Cuenta creada. Ya puede iniciar sesión con su correo y contraseña inicial.'};
  } catch(error){return {error:error instanceof Error?error.message:'No se pudo crear la cuenta.'};}
}
export async function guardarUsuarioAction(input:unknown):Promise<ResultadoUsuario> {
  const parsed=usuarioSchema.safeParse(input);
  if(!parsed.success) return {error:parsed.error.issues[0]?.message || 'Revisa los datos.'};
  try {
    await UsuarioRepository.guardar(parsed.data);revalidatePath('/','layout');
    return {success:'Usuario actualizado. Los permisos se aplican en sus siguientes solicitudes.'};
  } catch(error){return {error:error instanceof Error?error.message:'No se pudo guardar la cuenta.'};}
}
export async function guardarPerfilAction(input:unknown):Promise<ResultadoUsuario> {
  const parsed=perfilSchema.safeParse(input);
  if(!parsed.success) return {error:parsed.error.issues[0]?.message || 'Revisa el perfil.'};
  try {
    await UsuarioRepository.guardarPerfil(parsed.data);revalidatePath('/','layout');
    return {success:'Perfil guardado. Se aplica a todas las cuentas que lo tienen asignado.'};
  } catch(error){return {error:error instanceof Error?error.message:'No se pudo guardar el perfil.'};}
}
export async function eliminarPerfilAction(input:unknown):Promise<ResultadoUsuario> {
  const parsed=eliminarPerfilSchema.safeParse(input);
  if(!parsed.success) return {error:'Recarga el perfil antes de eliminarlo.'};
  try {
    await UsuarioRepository.eliminarPerfil(parsed.data.id,parsed.data.version);revalidatePath('/usuarios');
    return {success:'Perfil eliminado.'};
  } catch(error){return {error:error instanceof Error?error.message:'No se pudo eliminar el perfil.'};}
}
