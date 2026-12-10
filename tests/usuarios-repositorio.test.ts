import test,{before,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import type {UsuarioRepository as Repo} from '../src/repositories/UsuarioRepository';
let repository:typeof Repo;
type Fixture={events:string[];owner?:boolean;denied?:boolean;validationError?:boolean;profileError?:boolean;authError?:boolean;cleanupError?:boolean;deleted?:string;payload?:unknown;authPayload?:unknown;db?:unknown;admin?:unknown};
const scope=globalThis as unknown as {usuariosPrueba:Fixture};
const created='00000000-0000-4000-8000-000000000123';
const input={nombre:'Persona',apellidos:'Ficticia',rol:'entrenador_auxiliar' as const,permisos:[],etiqueta:'Entrenador auxiliar',activo:true,email:'persona@example.invalid',password:'Solo-una-prueba-1234'};
before(async()=>{
 const modules:Record<string,string>={
  'server-only':'',
  '@/lib/supabase/server':'export const createClient=async()=>globalThis.usuariosPrueba.db;',
  '@/lib/supabase/admin':'export const createServiceClient=()=>globalThis.usuariosPrueba.admin;',
  '@/lib/autorizacion/server':"export async function exigirPermiso(){const s=globalThis.usuariosPrueba;s.events.push('permiso');if(s.denied)throw new Error('denegado');return {es_propietario:s.owner ?? true};}",
 };
 const result=await build({entryPoints:['src/repositories/UsuarioRepository.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'dependencias-simuladas',setup(b){
  b.onResolve({filter:/^server-only$|^@\/lib\/(supabase\/(server|admin)|autorizacion\/server)$/},args=>({path:args.path,namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:modules[args.path],loader:'js'}));
 }}]});
 const loaded={exports:{} as {UsuarioRepository:typeof Repo}};
 new Function('module','exports',result.outputFiles[0].text)(loaded,loaded.exports);
 repository=loaded.exports.UsuarioRepository;
});
beforeEach(()=>{
 const s:Fixture={events:[]};scope.usuariosPrueba=s;
 s.db={rpc:async(name:string,payload:unknown)=>{
  s.events.push(name==='validar_gestion_usuario'?'validar':'perfil');
  if(name==='validar_gestion_usuario') return {error:s.validationError?{code:'42501'}:null};
  s.payload=payload;return {error:s.profileError?{code:'42501'}:null};
 }};
 s.admin={auth:{admin:{
  createUser:async(payload:unknown)=>{s.events.push('auth');s.authPayload=payload;return {data:{user:s.authError?null:{id:created}},error:s.authError?{code:'email_exists'}:null};},
  deleteUser:async(id:string)=>{s.events.push('limpiar');s.deleted=id;return {error:s.cleanupError?{}:null};},
 }}};
});
test('la autorización se comprueba antes de crear nada en Auth',async()=>{
 const s=scope.usuariosPrueba;s.denied=true;await assert.rejects(repository.crear(input));assert.deepEqual(s.events,['permiso']);
 s.denied=false;s.validationError=true;s.events=[];await assert.rejects(repository.crear(input));assert.deepEqual(s.events,['permiso','validar']);
});
test('crear usa la identidad nueva y no entrega roles ni propiedad a Auth metadata',async()=>{
 const s=scope.usuariosPrueba;await repository.crear(input);
 assert.deepEqual(s.events,['permiso','validar','auth','perfil']);
 assert.deepEqual(Object.keys(s.authPayload as object).sort(),['email','email_confirm','password']);
 assert.equal((s.payload as {p_id:string}).p_id,created);assert.equal((s.payload as {p_crear:boolean}).p_crear,true);assert.equal(s.deleted,undefined);
});
test('un correo existente no modifica ni elimina la cuenta anterior',async()=>{
 const s=scope.usuariosPrueba;s.authError=true;await assert.rejects(repository.crear(input),/Ya existe/);
 assert.deepEqual(s.events,['permiso','validar','auth']);assert.equal(s.deleted,undefined);
});
test('si el perfil falla después de Auth solo se limpia la cuenta que acaba de crearse',async()=>{
 const s=scope.usuariosPrueba;s.profileError=true;await assert.rejects(repository.crear(input),/No se ha creado una cuenta activa/);
 assert.equal(s.deleted,created);assert.deepEqual(s.events,['permiso','validar','auth','perfil','limpiar']);
});
test('si falla la compensación se informa de un alta incompleta sin acceso, sin reintentar otras cuentas',async()=>{
 const s=scope.usuariosPrueba;s.profileError=true;s.cleanupError=true;await assert.rejects(repository.crear(input),/incompleta y sin acceso/);
 assert.equal(s.events.filter(e=>e==='auth').length,1);assert.equal(s.events.filter(e=>e==='limpiar').length,1);assert.equal(s.deleted,created);
});
test('solo el propietario puede guardar perfiles compartidos y se envía su versión al RPC',async()=>{
 const s=scope.usuariosPrueba;s.owner=false;
 const perfil={id:'entrenador_principal' as const,nombre:'Principal',permisos:[],version:2};
 await assert.rejects(repository.guardarPerfil(perfil),/propietaria/);assert.deepEqual(s.events,['permiso']);
 s.owner=true;s.events=[];await repository.guardarPerfil(perfil);
 assert.deepEqual(s.payload,{p_id:'entrenador_principal',p_nombre:'Principal',p_permisos:[],p_version:2});
});
