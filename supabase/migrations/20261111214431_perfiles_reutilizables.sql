-- Perfiles compartidos: solo el propietario modifica la biblioteca; no se confía en JWT/metadata.
begin;
select pg_advisory_xact_lock(197842611);
alter table acrostella_auth.roles add column version integer not null default 1 check(version>0),
 add column sistema boolean not null default false,
 add column whatsapp_explicito boolean not null default false;
update acrostella_auth.roles set sistema=true;
create unique index perfiles_nombre_unico on acrostella_auth.roles(lower(btrim(nombre)));
alter table acrostella_auth.auditoria add column perfil_id text;

create or replace function acrostella_auth.tiene_permiso(p_permiso text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select u.activo and not u.alta_pendiente and not coalesce(a.is_anonymous,false)
  and exists(select 1 from acrostella_auth.permisos where id=p_permiso)
  and (p_permiso not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or r.whatsapp_explicito or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id))
  and p_permiso=any(case when u.rol='personalizado' then u.permisos else r.permisos end)
 from acrostella_auth.usuarios u join acrostella_auth.roles r on r.id=u.rol join auth.users a on a.id=u.id where u.id=auth.uid()),false)
$$;
create or replace function acrostella_auth.contexto() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',u.id,'nombre',u.nombre,'apellidos',u.apellidos,'rol',u.rol,
  'etiqueta',case when u.rol='personalizado' then u.etiqueta else r.nombre end,'nivel',r.nivel,'perfil_version',r.version,
  'es_propietario',u.es_propietario,'activo',u.activo and not u.alta_pendiente,'version',u.version,
  'permisos',case when not u.activo or u.alta_pendiente then '{}'::text[] else array(select p from unnest(case when u.rol='personalizado' then u.permisos else r.permisos end) p where p not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or r.whatsapp_explicito or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id)) end)
 from acrostella_auth.usuarios u join acrostella_auth.roles r on r.id=u.rol join auth.users a on a.id=u.id
 where u.id=auth.uid() and not coalesce(a.is_anonymous,false)
$$;

create function acrostella_auth.exigir_propietario() returns void
language plpgsql stable security definer set search_path='' as $$
begin
 perform acrostella_auth.exigir('usuarios.permisos');
 if not exists(select 1 from acrostella_auth.usuarios where id=auth.uid() and es_propietario) then
  raise exception 'Solo la cuenta propietaria puede gestionar perfiles compartidos.' using errcode='42501';
 end if;
end $$;
create function acrostella_auth.validar_permisos_perfil(p_permisos text[]) returns text[]
language plpgsql stable security definer set search_path='' as $$
declare ordenados text[];
begin
 if cardinality(p_permisos)>(select count(*) from acrostella_auth.permisos) or
  exists(select 1 from unnest(p_permisos) p where not exists(select 1 from acrostella_auth.permisos c where c.id=p)) or
  exists(select 1 from acrostella_auth.permisos c where c.id=any(p_permisos) and not c.dependencias<@p_permisos)
 then raise exception 'Permisos no válidos o faltan permisos necesarios.' using errcode='22023';end if;
 select coalesce(array_agg(distinct p order by p),'{}') into ordenados from unnest(p_permisos) p;
 return ordenados;
end $$;
create function acrostella_auth.comprobar_version_perfil(p_rol text,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(197842611);
 if p_rol<>'personalizado' and p_version is not null and not exists(select 1 from acrostella_auth.roles where id=p_rol and version=p_version) then
  raise exception 'El perfil cambió. Recarga antes de guardar.' using errcode='40001';
 end if;
end $$;

create function acrostella_auth.guardar_perfil(p_id text,p_nombre text,p_permisos text[],p_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare anterior acrostella_auth.roles; actual acrostella_auth.roles; permisos_validos text[]; afectados jsonb;
begin
 perform pg_advisory_xact_lock(197842611);
 perform acrostella_auth.exigir_propietario();
 if p_nombre is null or char_length(btrim(p_nombre)) not between 2 and 60 then raise exception 'Nombre de perfil no válido.' using errcode='22023';end if;
 permisos_validos:=acrostella_auth.validar_permisos_perfil(coalesce(p_permisos,'{}'));
 if p_id is null then
  if p_version is not null then raise exception 'Recarga los perfiles.' using errcode='40001';end if;
  insert into acrostella_auth.roles(id,nombre,nivel,permisos,whatsapp_explicito)
   values('perfil_'||gen_random_uuid()::text,btrim(p_nombre),60,permisos_validos,exists(select 1 from unnest(permisos_validos) p where p like 'whatsapp.%')) returning * into actual;
 else
  select * into strict anterior from acrostella_auth.roles where id=p_id for update;
  if p_id in('administrador_superior','personalizado') then raise exception 'Este perfil de sistema está protegido.' using errcode='42501';end if;
  if anterior.version is distinct from p_version then raise exception 'El perfil cambió. Recarga antes de guardar.' using errcode='40001';end if;
  perform id from acrostella_auth.usuarios where rol=p_id order by id for update;
  update acrostella_auth.roles set nombre=btrim(p_nombre),permisos=permisos_validos,version=version+1,
   whatsapp_explicito=exists(select 1 from unnest(permisos_validos) p where p like 'whatsapp.%') where id=p_id returning * into actual;
  update acrostella_auth.usuarios set etiqueta=actual.nombre,version=version+1,updated_at=now() where rol=p_id;
 end if;
 select coalesce(jsonb_agg(id),'[]'::jsonb) into afectados from acrostella_auth.usuarios where rol=actual.id;
 insert into acrostella_auth.auditoria(actor_id,perfil_id,accion,anterior,actual)
  values(auth.uid(),actual.id,case when p_id is null then 'perfil_creado' else 'perfil_actualizado' end,
   case when p_id is null then null else to_jsonb(anterior) end,to_jsonb(actual)||jsonb_build_object('usuarios',afectados));
 return jsonb_build_object('id',actual.id,'version',actual.version);
end $$;
create function public.guardar_perfil_usuario(p_id text,p_nombre text,p_permisos text[],p_version integer) returns jsonb
language sql security invoker set search_path='' as $$ select acrostella_auth.guardar_perfil(p_id,p_nombre,p_permisos,p_version) $$;

create function acrostella_auth.eliminar_perfil(p_id text,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare anterior acrostella_auth.roles;
begin
 perform pg_advisory_xact_lock(197842611);perform acrostella_auth.exigir_propietario();
 select * into strict anterior from acrostella_auth.roles where id=p_id for update;
 if anterior.sistema then raise exception 'No se elimina un perfil de sistema.' using errcode='42501';end if;
 if anterior.version is distinct from p_version then raise exception 'El perfil cambió. Recarga antes de eliminarlo.' using errcode='40001';end if;
 if exists(select 1 from acrostella_auth.usuarios where rol=p_id) then raise exception 'Hay usuarios asignados a este perfil.' using errcode='23503';end if;
 delete from acrostella_auth.roles where id=p_id;
 insert into acrostella_auth.auditoria(actor_id,perfil_id,accion,anterior) values(auth.uid(),p_id,'perfil_eliminado',to_jsonb(anterior));
end $$;
create function public.eliminar_perfil_usuario(p_id text,p_version integer) returns void
language sql security invoker set search_path='' as $$ select acrostella_auth.eliminar_perfil(p_id,p_version) $$;

create or replace function acrostella_auth.validar_gestion(p_id uuid,p_rol text,p_permisos text[],p_activo boolean,p_crear boolean)
returns void language plpgsql security definer set search_path='' as $$
declare actor acrostella_auth.usuarios; destino acrostella_auth.usuarios; nivel_actor integer; nivel_nuevo integer; efectivos text[];
begin
 perform acrostella_auth.exigir(case when p_crear then 'usuarios.crear' else 'usuarios.editar' end);
 select * into strict actor from acrostella_auth.usuarios where id=auth.uid();
 select nivel into nivel_actor from acrostella_auth.roles where id=actor.rol;
 select nivel,case when id='personalizado' then coalesce(p_permisos,'{}') else permisos end into nivel_nuevo,efectivos
  from acrostella_auth.roles where id=p_rol;
 if nivel_nuevo is null or p_activo is null or p_crear is null then raise exception 'Perfil o estado no válido.';end if;
 if p_rol<>'personalizado' and cardinality(coalesce(p_permisos,'{}'))<>0 then raise exception 'Los permisos de un perfil estándar no se modifican.';end if;
 if cardinality(efectivos)>(select count(*) from acrostella_auth.permisos) or
  exists(select 1 from unnest(efectivos) p where not exists(select 1 from acrostella_auth.permisos c where c.id=p)) or
  exists(select 1 from acrostella_auth.permisos c where c.id=any(efectivos) and not c.dependencias<@efectivos)
 then raise exception 'Permisos no válidos o faltan permisos necesarios.';end if;
 if p_id is not null then
  select * into strict destino from acrostella_auth.usuarios where id=p_id;
  if p_crear and not destino.alta_pendiente then raise exception 'La cuenta ya está configurada.';end if;
  if not p_crear and destino.alta_pendiente then perform acrostella_auth.exigir('usuarios.crear');end if;
  if destino.es_propietario then
   if actor.id<>destino.id or p_rol<>destino.rol or p_activo<>destino.activo then raise exception 'La cuenta propietaria está protegida.' using errcode='42501';end if;
   return;
  end if;
  if not actor.es_propietario and (actor.id=destino.id or not destino.alta_pendiente and
   (select nivel from acrostella_auth.roles where id=destino.rol)>=nivel_actor) then
   raise exception 'Solo la cuenta propietaria puede gestionar otros administradores superiores o tu propio nivel.' using errcode='42501';
  end if;
 end if;
 if p_id is not null and not actor.es_propietario and not destino.alta_pendiente and exists(
  select 1 from unnest(case when destino.rol='personalizado' then destino.permisos else (select permisos from acrostella_auth.roles where id=destino.rol) end) p
  where not acrostella_auth.tiene_permiso(p) and (p not like 'whatsapp.%' or destino.rol='personalizado' or (select whatsapp_explicito from acrostella_auth.roles where id=destino.rol) or exists(select 1 from public.whatsapp_panel where owner_id=destino.id))) then
  raise exception 'No puedes gestionar una cuenta con permisos fuera de tu acceso.' using errcode='42501';
 end if;
 if not actor.es_propietario and (nivel_nuevo>=nivel_actor or exists(select 1 from unnest(efectivos) p where not acrostella_auth.tiene_permiso(p))) then
  raise exception 'No puedes asignar un nivel o permisos superiores a los tuyos.' using errcode='42501';
 end if;
end $$;

create or replace function acrostella_auth.guardar_usuario(p_id uuid,p_nombre text,p_apellidos text,p_rol text,p_permisos text[],p_etiqueta text,p_activo boolean,p_version integer,p_crear boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare anterior acrostella_auth.usuarios; actual acrostella_auth.usuarios; ordenados text[];
begin
 perform pg_advisory_xact_lock(197842611);
 -- Serialize against both actor demotion and concurrent edits of the target.
 perform id from acrostella_auth.usuarios where id in(auth.uid(),p_id) order by id for update;
 perform acrostella_auth.validar_gestion(p_id,p_rol,p_permisos,p_activo,p_crear);
 select * into strict anterior from acrostella_auth.usuarios where id=p_id;
 if anterior.version is distinct from p_version then raise exception 'La cuenta cambió. Recarga antes de guardar.' using errcode='40001';end if;
 if char_length(btrim(p_nombre)) not between 1 and 80 or char_length(btrim(p_apellidos)) not between 1 and 120
  or p_nombre is null or p_apellidos is null or char_length(coalesce(p_etiqueta,''))>60 then raise exception 'Revisa el nombre y los apellidos.';end if;
 select coalesce(array_agg(distinct p order by p),'{}') into ordenados from unnest(coalesce(p_permisos,'{}')) p;
 if not p_crear then
  if anterior.rol is distinct from p_rol or anterior.permisos is distinct from ordenados or anterior.etiqueta is distinct from p_etiqueta then
   perform acrostella_auth.exigir('usuarios.permisos');
  end if;
  if anterior.activo is distinct from p_activo then perform acrostella_auth.exigir('usuarios.desactivar');end if;
 end if;
 update acrostella_auth.usuarios set nombre=btrim(p_nombre),apellidos=btrim(p_apellidos),rol=p_rol,permisos=ordenados,
  etiqueta=case when p_rol='personalizado' then coalesce(nullif(btrim(p_etiqueta),''),'Personalizado') else (select nombre from acrostella_auth.roles where id=p_rol) end,
  activo=p_activo,alta_pendiente=false,version=version+1,updated_at=now() where id=p_id returning * into actual;
 insert into public.perfiles_internos(id,nombre) values(p_id,left(concat_ws(' ',actual.nombre,actual.apellidos),80))
  on conflict(id) do update set nombre=excluded.nombre;
 insert into acrostella_auth.auditoria(actor_id,usuario_id,accion,anterior,actual)
  values(auth.uid(),p_id,case when p_crear then 'crear' else 'actualizar' end,to_jsonb(anterior),to_jsonb(actual));
 return jsonb_build_object('id',actual.id,'version',actual.version);
end $$;

-- Versiones de perfil incluidas por los clientes nuevos. Las firmas anteriores conservan compatibilidad mediante el valor por defecto.
drop function public.validar_gestion_usuario(uuid,text,text[],boolean,boolean);
create function public.validar_gestion_usuario(p_id uuid,p_rol text,p_permisos text[],p_activo boolean,p_crear boolean,p_version_perfil integer default null)
returns void language plpgsql security invoker set search_path='' as $$
begin
 perform acrostella_auth.comprobar_version_perfil(p_rol,p_version_perfil);
 perform acrostella_auth.validar_gestion(p_id,p_rol,p_permisos,p_activo,p_crear);
end $$;
drop function public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean);
create function public.guardar_usuario_interno(p_id uuid,p_nombre text,p_apellidos text,p_rol text,p_permisos text[],p_etiqueta text,p_activo boolean,p_version integer,p_crear boolean,p_version_perfil integer default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform acrostella_auth.comprobar_version_perfil(p_rol,p_version_perfil);
 return acrostella_auth.guardar_usuario(p_id,p_nombre,p_apellidos,p_rol,p_permisos,p_etiqueta,p_activo,p_version,p_crear);
end $$;

create or replace function acrostella_auth.listar_usuarios() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform acrostella_auth.exigir('usuarios.ver');
 return jsonb_build_object('usuarios',coalesce((select jsonb_agg(jsonb_build_object(
  'id',u.id,'email',a.email,'nombre',u.nombre,'apellidos',u.apellidos,'rol',u.rol,
  'etiqueta',case when u.rol='personalizado' then u.etiqueta else r.nombre end,'nivel',r.nivel,'perfil_version',r.version,
  'activo',u.activo,'es_propietario',u.es_propietario,'alta_pendiente',u.alta_pendiente,'version',u.version,'created_at',u.created_at,
  'permisos',array(select p from unnest(case when u.rol='personalizado' then u.permisos else r.permisos end) p where p not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or r.whatsapp_explicito or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id))) order by u.created_at)
  from acrostella_auth.usuarios u join auth.users a on a.id=u.id join acrostella_auth.roles r on r.id=u.rol),'[]'::jsonb),
 'perfiles',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'nombre',r.nombre,'nivel',r.nivel,'permisos',r.permisos,
   'version',r.version,'sistema',r.sistema,'usuarios',(select count(*) from acrostella_auth.usuarios u where u.rol=r.id)) order by r.nivel desc,r.nombre) from acrostella_auth.roles r),'[]'::jsonb),
 'auditoria',coalesce((select jsonb_agg(to_jsonb(h)) from (
   select l.id,l.accion,l.created_at,coalesce(nullif(concat_ws(' ',a.nombre,a.apellidos),''),'Cuenta interna') as actor,
    case when l.perfil_id is not null then coalesce(l.actual->>'nombre',l.anterior->>'nombre','Perfil')
     else coalesce(nullif(concat_ws(' ',u.nombre,u.apellidos),''),'Cuenta interna') end as usuario
   from acrostella_auth.auditoria l left join acrostella_auth.usuarios a on a.id=l.actor_id
   left join acrostella_auth.usuarios u on u.id=l.usuario_id order by l.created_at desc,l.id desc limit 30) h),'[]'::jsonb));
end $$;


revoke all on function acrostella_auth.exigir_propietario(),acrostella_auth.validar_permisos_perfil(text[]),acrostella_auth.comprobar_version_perfil(text,integer),
 acrostella_auth.guardar_perfil(text,text,text[],integer),acrostella_auth.eliminar_perfil(text,integer) from public,anon;
grant execute on function acrostella_auth.comprobar_version_perfil(text,integer),acrostella_auth.guardar_perfil(text,text,text[],integer),acrostella_auth.eliminar_perfil(text,integer) to authenticated;
revoke all on function public.guardar_perfil_usuario(text,text,text[],integer),public.eliminar_perfil_usuario(text,integer),
 public.validar_gestion_usuario(uuid,text,text[],boolean,boolean,integer),public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean,integer) from public,anon;
grant execute on function public.guardar_perfil_usuario(text,text,text[],integer),public.eliminar_perfil_usuario(text,integer),
 public.validar_gestion_usuario(uuid,text,text[],boolean,boolean,integer),public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean,integer) to authenticated;
commit;
