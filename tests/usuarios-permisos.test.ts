import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PERMISOS,PERMISOS_ROL,ROLES,completarPermisos,cambiarPermiso,dependencias,puede,puedeGestionar,permisoRuta,type AccesoUsuario} from '../src/lib/autorizacion/permisos';
import {crearUsuarioSchema,usuarioSchema,perfilSchema} from '../src/validators/usuario.schema';
const actor=(patch:Partial<AccesoUsuario>={}):AccesoUsuario=>({id:'owner',nombre:'Ejemplo',apellidos:'De prueba',rol:'administrador_superior',etiqueta:'Administrador superior',es_propietario:true,activo:true,version:1,permisos:[...PERMISOS],...patch});
test('el catálogo, las dependencias y los perfiles de SQL coinciden con los de la interfaz',()=>{
 const sql=readFileSync('supabase/migrations/20261111210114_gestion_usuarios_permisos.sql','utf8');
 assert.equal(new Set(PERMISOS).size,PERMISOS.length);
 for(const p of PERMISOS){assert.ok(sql.includes(`('${p}',array[`));for(const d of dependencias(p))assert.ok(PERMISOS.includes(d));}
 for(const rol of ROLES){assert.ok(sql.includes(`('${rol}',`));assert.deepEqual(new Set(completarPermisos(PERMISOS_ROL[rol])),new Set(PERMISOS_ROL[rol]));}
 assert.deepEqual(PERMISOS_ROL.administrador_superior,PERMISOS);
 assert.ok(!PERMISOS_ROL.entrenador_auxiliar.includes('usuarios.ver'));
 assert.ok(!PERMISOS_ROL.entrenador_auxiliar.includes('cobros.confirmar'));
 assert.ok(!PERMISOS_ROL.entrenador_principal.includes('gimnastas.eliminar'));
});
test('un perfil personalizado activa consultas necesarias y retira acciones dependientes al desmarcarlas',()=>{
 const p=cambiarPermiso([],'observaciones.crear',true);
 assert.ok(p.includes('expedientes.ver'));assert.ok(p.includes('gimnastas.ver'));assert.ok(p.includes('asistencia.ver'));
 const removed=cambiarPermiso(p,'gimnastas.ver',false);
 assert.ok(!removed.includes('observaciones.crear'));assert.ok(!removed.includes('expedientes.ver'));
 assert.deepEqual(completarPermisos(p),p);
});
test('solo la cuenta propietaria puede gestionar administradores superiores; nadie gestiona al propietario ni se eleva a sí mismo',()=>{
 const owner=actor(),superior=actor({id:'superior',es_propietario:false}),other=actor({id:'other',es_propietario:false});
 assert.equal(puedeGestionar(owner,superior),true);assert.equal(puedeGestionar(superior,other),false);
 assert.equal(puedeGestionar(superior,owner),false);assert.equal(puedeGestionar(owner,owner),false);
 const auxiliary=actor({id:'aux',rol:'entrenador_auxiliar',es_propietario:false,permisos:PERMISOS_ROL.entrenador_auxiliar});
 assert.equal(puedeGestionar(superior,auxiliary),true);assert.equal(puedeGestionar({...superior,activo:false},auxiliary),false);
 assert.equal(puede(actor({activo:false}),'usuarios.crear'),false);
});
test('entradas estrictas no aceptan propiedad, permisos inventados, claves de servicio ni contraseñas vacías',()=>{
 const input={nombre:'Nombre',apellidos:'De prueba',email:'persona@example.invalid',password:'contraseña-larga-inicial',rol:'entrenador_auxiliar',permisos:[],etiqueta:'Entrenador auxiliar',activo:true};
 assert.equal(crearUsuarioSchema.safeParse(input).success,true);
 for(const patch of [{es_propietario:true},{permisos:['todo']},{password:'corta'},{service_role:'inventada'},{nombre:''}])assert.equal(crearUsuarioSchema.safeParse({...input,...patch}).success,false);
 assert.equal(usuarioSchema.safeParse({...input,id:'not-uuid'}).success,false);
});
test('las rutas directas exigen el mismo permiso que su navegación y sus formularios',()=>{
 assert.equal(permisoRuta('/usuarios'),'usuarios.ver');assert.equal(permisoRuta('/gimnastas/nuevo'),'gimnastas.crear');
 assert.equal(permisoRuta('/gimnastas/ejemplo/editar'),'gimnastas.editar');assert.equal(permisoRuta('/gimnastas/ejemplo'),'expedientes.ver');
 assert.equal(permisoRuta('/grupos/whatsapp'),'whatsapp.ver');assert.equal(permisoRuta('/configuracion'),'configuracion.ver');
});
test('los perfiles compartidos usan la jerarquía vigente y fallan cerrados si falta su nivel',()=>{
 const shared=actor({id:'shared',rol:'perfil_00000000-0000-4000-8000-000000000001',es_propietario:false,nivel:60,permisos:['usuarios.ver']});
 const superior=actor({id:'superior',es_propietario:false});
 assert.equal(puedeGestionar(superior,shared),true);
 assert.equal(puedeGestionar(shared,superior),false);
 assert.equal(puedeGestionar({...shared,nivel:undefined},actor({id:'aux',rol:'entrenador_auxiliar',es_propietario:false,permisos:[]})),false);
});
test('crear perfiles no permite introducir niveles, propiedad ni identificadores arbitrarios',()=>{
 const datos={nombre:'Apoyo deportivo',permisos:['gimnastas.ver']};
 assert.equal(perfilSchema.safeParse(datos).success,true);
 for(const patch of [{nivel:100},{es_propietario:true},{id:'inventado'},{permisos:['todo']},{nombre:' '}])assert.equal(perfilSchema.safeParse({...datos,...patch}).success,false);
 const cuenta={nombre:'Persona',apellidos:'Ficticia',rol:'perfil_00000000-0000-4000-8000-000000000001',etiqueta:'Apoyo deportivo',permisos:[],activo:true,perfil_version:2};
 assert.equal(usuarioSchema.safeParse(cuenta).success,true);
 assert.equal(usuarioSchema.safeParse({...cuenta,perfil_version:0}).success,false);
});
