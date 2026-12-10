-- Cuentas ficticias y cambios revertidos: no modifica cuentas reales ni crea sesiones.
begin;
create temporary table cuentas_prueba(tipo text primary key,id uuid default gen_random_uuid()) on commit drop;
insert into cuentas_prueba(tipo) values('superior'),('otro_superior'),('auxiliar'),('pendiente');
grant select on cuentas_prueba to authenticated;
create temporary table acceso_anterior as select id,rol,permisos,activo,es_propietario,version from acrostella_auth.usuarios;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,raw_app_meta_data,created_at,updated_at,is_anonymous)
select id,'prueba-'||id||'@example.invalid',now(),'{"rol":"administrador_superior","es_propietario":true}'::jsonb,'{}'::jsonb,now(),now(),false from cuentas_prueba;
update acrostella_auth.usuarios u set rol=case when p.tipo='auxiliar' then 'entrenador_auxiliar' else 'administrador_superior' end,
 etiqueta='Prueba',activo=true,alta_pendiente=false from cuentas_prueba p where u.id=p.id and p.tipo<>'pendiente';

create function pg_temp.comprobar(ok boolean,mensaje text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FALLO: %',mensaje;end if;end $$;
create function pg_temp.usuario(p_id uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',p_id::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_id,'role','authenticated','user_metadata',jsonb_build_object('rol','administrador_superior','es_propietario',true))::text,true);end $$;
create function pg_temp.denegado(consulta text,esperado text default '42501') returns void language plpgsql as $$
begin
 begin execute consulta;
 exception when others then if sqlstate=esperado then return;else raise;end if;end;
 raise exception 'Se permitió una operación que debía rechazarse: %',consulta;
end $$;
grant execute on function pg_temp.comprobar(boolean,text),pg_temp.usuario(uuid),pg_temp.denegado(text,text) to authenticated;

set local role authenticated;
select pg_temp.usuario((select id from cuentas_prueba where tipo='pendiente'));
select pg_temp.comprobar(not public.tiene_permiso('usuarios.ver'),'Los metadatos no dan permisos');
select pg_temp.comprobar(not (public.mi_acceso()->>'activo')::boolean,'Una nueva cuenta de Auth nace sin acceso');
select pg_temp.comprobar((select count(*)=0 from public.gimnastas),'RLS bloquea una cuenta pendiente');
select pg_temp.denegado('select public.listar_usuarios_internos()');
select pg_temp.denegado('update acrostella_auth.usuarios set es_propietario=true');
select pg_temp.denegado($sql$select public.guardar_control_modificaciones(gen_random_uuid(),null,'Prueba','{}'::jsonb)$sql$);
select pg_temp.denegado('select public.confirmar_control_modificaciones(gen_random_uuid())');
select pg_temp.denegado($sql$select public.guardar_observacion_expediente(gen_random_uuid(),'Prueba','Prueba')$sql$);

select pg_temp.usuario((select id from cuentas_prueba where tipo='auxiliar'));
select pg_temp.comprobar(public.tiene_permiso('asistencia.registrar'),'El auxiliar puede registrar hoy');
select pg_temp.comprobar(not public.tiene_permiso('asistencia.editar'),'El auxiliar no corrige otros días');
select pg_temp.comprobar(not public.tiene_permiso('cobros.ver'),'El auxiliar no accede a cobros');
select pg_temp.denegado($sql$insert into public.grupos(nombre) values('Grupo ficticio no permitido')$sql$);
select pg_temp.comprobar((select count(*)=0 from public.controles_modificaciones),'Los controles financieros están protegidos por RLS');

select pg_temp.usuario((select id from cuentas_prueba where tipo='superior'));
select pg_temp.comprobar(not public.tiene_permiso('whatsapp.ver'),'El acceso privado anterior de WhatsApp se conserva');
select pg_temp.denegado($sql$select public.validar_gestion_usuario(null,'personalizado',array['whatsapp.ver','grupos.ver','gimnastas.ver'],true,true)$sql$);
select pg_temp.denegado(format($sql$select public.validar_gestion_usuario(%L::uuid,'administrador_superior','{}'::text[],true,false)$sql$,(select value->>'id' from jsonb_array_elements(public.listar_usuarios_internos()->'usuarios') where (value->>'es_propietario')::boolean)));
select pg_temp.denegado(format($sql$select public.validar_gestion_usuario(%L::uuid,'entrenador_auxiliar','{}'::text[],true,false)$sql$,(select id from cuentas_prueba where tipo='otro_superior')));
select pg_temp.denegado(format($sql$select public.validar_gestion_usuario(%L::uuid,'entrenador_auxiliar','{}'::text[],true,false)$sql$,(select id from cuentas_prueba where tipo='superior')));
select pg_temp.denegado($sql$select public.validar_gestion_usuario(null,'administrador_superior','{}'::text[],true,true)$sql$);
select public.validar_gestion_usuario(null,'administrador','{}'::text[],true,true);
reset role;
select pg_temp.usuario((select id from acrostella_auth.usuarios where es_propietario));
set local role authenticated;
select pg_temp.comprobar((public.mi_acceso()->>'es_propietario')::boolean,'El propietario conserva su identidad');
select public.guardar_usuario_interno((select id from cuentas_prueba where tipo='pendiente'),'Delegación','Ficticia','personalizado',array['whatsapp.ver','grupos.ver','gimnastas.ver'],'Consulta WhatsApp',true,1,true);
select pg_temp.usuario((select id from cuentas_prueba where tipo='pendiente'));
select pg_temp.comprobar(public.tiene_permiso('whatsapp.ver'),'Una delegación explícita del propietario sí permite consultar WhatsApp');
select pg_temp.comprobar(not (public.mi_acceso()->>'es_propietario')::boolean,'Los metadatos no convierten al delegado en propietario');
select pg_temp.comprobar((select count(*)=1 from public.whatsapp_panel),'El panel respeta la delegación explícita');
select pg_temp.denegado($sql$insert into public.whatsapp_panel_commands(action,requester_id,category,target) values('preview',auth.uid(),'escuela-mj','fixture@g.us')$sql$);
reset role;
select pg_temp.usuario((select id from acrostella_auth.usuarios where es_propietario));
set local role authenticated;
select public.guardar_usuario_interno((select id from cuentas_prueba where tipo='otro_superior'),'Usuario','Ficticio','entrenador_auxiliar','{}'::text[],'Entrenador auxiliar',true,1,false);
select pg_temp.denegado(format($sql$select public.guardar_usuario_interno(%L::uuid,'Usuario','Ficticio','entrenador_auxiliar','{}'::text[],'Entrenador auxiliar',true,1,false)$sql$,(select id from cuentas_prueba where tipo='otro_superior')),'40001');
select pg_temp.usuario((select id from cuentas_prueba where tipo='otro_superior'));
select pg_temp.comprobar(not public.tiene_permiso('usuarios.ver'),'La degradación se aplica con el mismo JWT');
select pg_temp.comprobar(public.tiene_permiso('asistencia.registrar'),'La nueva función conserva lo permitido');
reset role;
select pg_temp.usuario((select id from acrostella_auth.usuarios where es_propietario));
set local role authenticated;
select public.guardar_usuario_interno((select id from cuentas_prueba where tipo='otro_superior'),'Usuario','Ficticio','entrenador_auxiliar','{}'::text[],'Entrenador auxiliar',false,2,false);
select pg_temp.usuario((select id from cuentas_prueba where tipo='otro_superior'));
select pg_temp.comprobar(not public.tiene_permiso('gimnastas.ver'),'La desactivación bloquea solicitudes ya autenticadas');
reset role;
select pg_temp.comprobar(not exists(select 1 from acceso_anterior a join acrostella_auth.usuarios u on u.id=a.id
 where (a.rol,a.permisos,a.activo,a.es_propietario,a.version) is distinct from (u.rol,u.permisos,u.activo,u.es_propietario,u.version)), 'No se cambió ninguna cuenta real');
rollback;
select 'OK: jerarquía, RLS, RPC, metadatos falsificados, cambio inmediato y concurrencia; todo revertido' as resultado;
