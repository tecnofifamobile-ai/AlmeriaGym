import {z} from 'zod';
import {PERMISOS,ROLES,type RolUsuario} from '@/lib/autorizacion/permisos';
const rolSchema=z.union([z.enum(ROLES),z.string().regex(/^perfil_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)]).transform(s=>s as RolUsuario);
export const usuarioSchema=z.object({
  id:z.uuid().optional(),nombre:z.string().trim().min(1,'Escribe el nombre.').max(80),
  apellidos:z.string().trim().min(1,'Escribe los apellidos.').max(120),
  rol:rolSchema,permisos:z.array(z.enum(PERMISOS)).max(PERMISOS.length),perfil_version:z.number().int().positive().optional(),
  etiqueta:z.string().trim().max(60),activo:z.boolean(),version:z.number().int().positive().optional(),
}).strict();
export const crearUsuarioSchema=usuarioSchema.omit({id:true,version:true}).extend({
  email:z.email('Escribe un correo válido.').trim().max(254).transform(s=>s.toLowerCase()),
  password:z.string().min(12,'La contraseña inicial debe tener al menos 12 caracteres.').max(128),
}).strict();
export type DatosUsuario=z.infer<typeof usuarioSchema>;
export type DatosNuevoUsuario=z.infer<typeof crearUsuarioSchema>;
export const perfilSchema=z.object({
  id:rolSchema.optional(),nombre:z.string().trim().min(2,'Escribe el nombre del perfil.').max(60),
  permisos:z.array(z.enum(PERMISOS)).max(PERMISOS.length),version:z.number().int().positive().optional(),
}).strict();
export const eliminarPerfilSchema=z.object({id:rolSchema,version:z.number().int().positive()}).strict();
export type DatosPerfil=z.infer<typeof perfilSchema>;
