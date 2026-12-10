-- Gestión de cuentas del club. Los usuarios existentes conservan acceso superior.
-- La identidad propietaria se fija una sola vez desde el correo verificado, nunca desde user_metadata.
begin;
lock table auth.users in share row exclusive mode;
create schema acrostella_auth;
revoke all on schema acrostella_auth from public,anon;
grant usage on schema acrostella_auth to authenticated;

create table acrostella_auth.permisos (id text primary key,dependencias text[] not null default '{}');
create table acrostella_auth.roles (id text primary key,nombre text not null,nivel integer not null,permisos text[] not null);
insert into acrostella_auth.permisos(id,dependencias) values
('dashboard.ver',array[]::text[]),
('gimnastas.ver',array[]::text[]),
('gimnastas.crear',array['gimnastas.ver']::text[]),
('gimnastas.editar',array['gimnastas.ver']::text[]),
('gimnastas.archivar',array['gimnastas.ver']::text[]),
('gimnastas.eliminar',array['gimnastas.ver','conjuntos.ver']::text[]),
('expedientes.ver',array['gimnastas.ver','grupos.ver','asistencia.ver','conjuntos.ver']::text[]),
('observaciones.crear',array['expedientes.ver']::text[]),
('observaciones.corregir',array['expedientes.ver']::text[]),
('observaciones.anular',array['expedientes.ver']::text[]),
('expedientes.exportar',array['expedientes.ver']::text[]),
('grupos.ver',array['gimnastas.ver']::text[]),
('grupos.crear',array['grupos.ver']::text[]),
('grupos.editar',array['grupos.ver']::text[]),
('grupos.eliminar',array['grupos.editar']::text[]),
('grupos.matriculas',array['cobros.ver']::text[]),
('grupos.horarios',array['grupos.matriculas']::text[]),
('grupos.exportar',array['grupos.ver']::text[]),
('asistencia.ver',array['grupos.ver']::text[]),
('asistencia.registrar',array['asistencia.ver']::text[]),
('asistencia.editar',array['asistencia.registrar']::text[]),
('asistencia.eliminar',array['asistencia.ver']::text[]),
('asistencia.exportar',array['asistencia.ver']::text[]),
('conjuntos.ver',array['gimnastas.ver']::text[]),
('conjuntos.crear',array['conjuntos.ver']::text[]),
('conjuntos.editar',array['conjuntos.ver']::text[]),
('conjuntos.eliminar',array['conjuntos.ver','conjuntos.tarifas']::text[]),
('conjuntos.tarifas',array['conjuntos.ver']::text[]),
('competiciones.ver',array['conjuntos.ver']::text[]),
('competiciones.crear',array['competiciones.ver']::text[]),
('competiciones.editar',array['competiciones.ver']::text[]),
('competiciones.eliminar',array['competiciones.editar','competiciones.documentos','competiciones.participantes']::text[]),
('competiciones.participantes',array['competiciones.ver']::text[]),
('competiciones.documentos',array['competiciones.ver']::text[]),
('cobros.ver',array['grupos.ver','asistencia.ver']::text[]),
('cobros.editar',array['cobros.ver']::text[]),
('cobros.exportar',array['cobros.ver']::text[]),
('cobros.preparar',array['cobros.exportar']::text[]),
('cobros.confirmar',array['cobros.ver']::text[]),
('whatsapp.ver',array['grupos.ver']::text[]),
('whatsapp.actualizar',array['whatsapp.ver']::text[]),
('whatsapp.verificar',array['whatsapp.ver']::text[]),
('whatsapp.aplicar',array['whatsapp.verificar']::text[]),
('whatsapp.vincular',array['whatsapp.ver']::text[]),
('configuracion.ver',array[]::text[]),
('configuracion.festivos',array['configuracion.ver']::text[]),
('analisis.ver',array['gimnastas.ver']::text[]),
('analisis.gestionar',array['analisis.ver']::text[]),
('usuarios.ver',array[]::text[]),
('usuarios.crear',array['usuarios.ver']::text[]),
('usuarios.editar',array['usuarios.ver']::text[]),
('usuarios.permisos',array['usuarios.editar']::text[]),
('usuarios.desactivar',array['usuarios.editar']::text[]);
insert into acrostella_auth.roles(id,nombre,nivel,permisos) values
('administrador_superior','Administrador superior',100,array['dashboard.ver','gimnastas.ver','gimnastas.crear','gimnastas.editar','gimnastas.archivar','gimnastas.eliminar','expedientes.ver','observaciones.crear','observaciones.corregir','observaciones.anular','expedientes.exportar','grupos.ver','grupos.crear','grupos.editar','grupos.eliminar','grupos.matriculas','grupos.horarios','grupos.exportar','asistencia.ver','asistencia.registrar','asistencia.editar','asistencia.eliminar','asistencia.exportar','conjuntos.ver','conjuntos.crear','conjuntos.editar','conjuntos.eliminar','conjuntos.tarifas','competiciones.ver','competiciones.crear','competiciones.editar','competiciones.eliminar','competiciones.participantes','competiciones.documentos','cobros.ver','cobros.editar','cobros.exportar','cobros.preparar','cobros.confirmar','whatsapp.ver','whatsapp.actualizar','whatsapp.verificar','whatsapp.aplicar','whatsapp.vincular','configuracion.ver','configuracion.festivos','analisis.ver','analisis.gestionar','usuarios.ver','usuarios.crear','usuarios.editar','usuarios.permisos','usuarios.desactivar']::text[]),
('administrador','Administrador',80,array['dashboard.ver','gimnastas.ver','gimnastas.crear','gimnastas.editar','gimnastas.archivar','gimnastas.eliminar','expedientes.ver','observaciones.crear','observaciones.corregir','observaciones.anular','expedientes.exportar','grupos.ver','grupos.crear','grupos.editar','grupos.eliminar','grupos.matriculas','grupos.horarios','grupos.exportar','asistencia.ver','asistencia.registrar','asistencia.editar','asistencia.eliminar','asistencia.exportar','conjuntos.ver','conjuntos.crear','conjuntos.editar','conjuntos.eliminar','conjuntos.tarifas','competiciones.ver','competiciones.crear','competiciones.editar','competiciones.eliminar','competiciones.participantes','competiciones.documentos','cobros.ver','cobros.editar','cobros.exportar','cobros.preparar','configuracion.ver','configuracion.festivos','analisis.ver','analisis.gestionar','usuarios.ver','usuarios.crear','usuarios.editar','usuarios.desactivar']::text[]),
('entrenador_principal','Entrenador principal',50,array['dashboard.ver','gimnastas.ver','gimnastas.crear','gimnastas.editar','gimnastas.archivar','expedientes.ver','observaciones.crear','observaciones.corregir','observaciones.anular','expedientes.exportar','grupos.ver','grupos.crear','grupos.editar','grupos.matriculas','grupos.horarios','grupos.exportar','asistencia.ver','asistencia.registrar','asistencia.editar','asistencia.exportar','conjuntos.ver','conjuntos.crear','conjuntos.editar','conjuntos.tarifas','competiciones.ver','competiciones.crear','competiciones.editar','competiciones.participantes','competiciones.documentos','cobros.ver']::text[]),
('entrenador_auxiliar','Entrenador auxiliar',20,array['dashboard.ver','gimnastas.ver','expedientes.ver','observaciones.crear','grupos.ver','asistencia.ver','asistencia.registrar','conjuntos.ver']::text[]),
('personalizado','Personalizado',60,array[]::text[]);

create table acrostella_auth.usuarios (
 id uuid primary key references auth.users(id) on delete cascade,
 nombre text not null default '' check(char_length(nombre)<=80),apellidos text not null default '' check(char_length(apellidos)<=120),
 rol text not null references acrostella_auth.roles(id),etiqueta text not null default '' check(char_length(etiqueta)<=60),
 permisos text[] not null default '{}',activo boolean not null default false,es_propietario boolean not null default false,
 alta_pendiente boolean not null default true,version integer not null default 1 check(version>0),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(not es_propietario or (rol='administrador_superior' and activo and not alta_pendiente)),
 check(rol='personalizado' or cardinality(permisos)=0)
);
create unique index unico_propietario on acrostella_auth.usuarios(es_propietario) where es_propietario;
create table acrostella_auth.auditoria (
 id bigint generated always as identity primary key,actor_id uuid,usuario_id uuid,accion text not null,
 anterior jsonb,actual jsonb,created_at timestamptz not null default now()
);
alter table acrostella_auth.permisos enable row level security;
alter table acrostella_auth.roles enable row level security;
alter table acrostella_auth.usuarios enable row level security;
alter table acrostella_auth.auditoria enable row level security;
revoke all on all tables in schema acrostella_auth from public,anon,authenticated;

insert into acrostella_auth.usuarios(id,nombre,apellidos,rol,etiqueta,activo,es_propietario,alta_pendiente,created_at)
select u.id,coalesce(nullif(u.raw_user_meta_data->>'nombre',''),p.nombre,''),coalesce(u.raw_user_meta_data->>'apellidos',''),
 'administrador_superior','Administrador superior',true,coalesce(lower(u.email)=lower(current_setting('almeriagym.owner_email', true)),false),false,u.created_at
from auth.users u left join public.perfiles_internos p on p.id=u.id where not coalesce(u.is_anonymous,false);
do $$ begin
 if not exists(select 1 from auth.users a join acrostella_auth.usuarios u on u.id=a.id
   where u.es_propietario and a.email_confirmed_at is not null) then
  raise exception 'Falta la cuenta propietaria verificada: no se activa la gestión de usuarios.';
 end if;
end $$;

create function acrostella_auth.tiene_permiso(p_permiso text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select u.activo and not u.alta_pendiente and not coalesce(a.is_anonymous,false)
  and exists(select 1 from acrostella_auth.permisos where id=p_permiso)
  and (p_permiso not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id))
  and p_permiso=any(case when u.rol='personalizado' then u.permisos else r.permisos end)
 from acrostella_auth.usuarios u join acrostella_auth.roles r on r.id=u.rol join auth.users a on a.id=u.id where u.id=auth.uid()),false)
$$;
create function public.tiene_permiso(p_permiso text) returns boolean
language sql stable security invoker set search_path='' as $$ select acrostella_auth.tiene_permiso(p_permiso) $$;
create function acrostella_auth.exigir(p_permiso text) returns void
language plpgsql stable security definer set search_path='' as $$
begin if not acrostella_auth.tiene_permiso(p_permiso) then raise exception 'No tienes permiso para realizar esta acción.' using errcode='42501';end if;end $$;
create function acrostella_auth.contexto() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',u.id,'nombre',u.nombre,'apellidos',u.apellidos,'rol',u.rol,'etiqueta',u.etiqueta,
  'es_propietario',u.es_propietario,'activo',u.activo and not u.alta_pendiente,'version',u.version,
  'permisos',case when not u.activo or u.alta_pendiente then '{}'::text[] else array(select p from unnest(case when u.rol='personalizado' then u.permisos else r.permisos end) p where p not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id)) end)
 from acrostella_auth.usuarios u join acrostella_auth.roles r on r.id=u.rol join auth.users a on a.id=u.id
 where u.id=auth.uid() and not coalesce(a.is_anonymous,false)
$$;
create function public.mi_acceso() returns jsonb language sql stable security invoker set search_path='' as $$ select acrostella_auth.contexto() $$;

-- Nuevas altas de Auth no reciben privilegios por defecto, ni siquiera con metadatos manipulados.
create function acrostella_auth.alta_auth() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into acrostella_auth.usuarios(id,rol) values(new.id,'personalizado');return new;end $$;
create trigger alta_usuario_club after insert on auth.users for each row execute function acrostella_auth.alta_auth();

create function acrostella_auth.validar_gestion(p_id uuid,p_rol text,p_permisos text[],p_activo boolean,p_crear boolean)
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
 if not actor.es_propietario and (nivel_nuevo>=nivel_actor or exists(select 1 from unnest(efectivos) p where not acrostella_auth.tiene_permiso(p))) then
  raise exception 'No puedes asignar un nivel o permisos superiores a los tuyos.' using errcode='42501';
 end if;
end $$;
create function public.validar_gestion_usuario(p_id uuid,p_rol text,p_permisos text[],p_activo boolean,p_crear boolean)
returns void language sql security invoker set search_path='' as $$ select acrostella_auth.validar_gestion(p_id,p_rol,p_permisos,p_activo,p_crear) $$;

create function acrostella_auth.guardar_usuario(p_id uuid,p_nombre text,p_apellidos text,p_rol text,p_permisos text[],p_etiqueta text,p_activo boolean,p_version integer,p_crear boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare anterior acrostella_auth.usuarios; actual acrostella_auth.usuarios; ordenados text[];
begin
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
create function public.guardar_usuario_interno(p_id uuid,p_nombre text,p_apellidos text,p_rol text,p_permisos text[],p_etiqueta text,p_activo boolean,p_version integer,p_crear boolean)
returns jsonb language sql security invoker set search_path='' as $$ select acrostella_auth.guardar_usuario(p_id,p_nombre,p_apellidos,p_rol,p_permisos,p_etiqueta,p_activo,p_version,p_crear) $$;

create function acrostella_auth.listar_usuarios() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare resultado jsonb;
begin
 perform acrostella_auth.exigir('usuarios.ver');
 select jsonb_build_object('usuarios',coalesce((select jsonb_agg(jsonb_build_object(
  'id',u.id,'email',a.email,'nombre',u.nombre,'apellidos',u.apellidos,'rol',u.rol,'etiqueta',u.etiqueta,
  'activo',u.activo,'es_propietario',u.es_propietario,'alta_pendiente',u.alta_pendiente,'version',u.version,'created_at',u.created_at,
  'permisos',array(select p from unnest(case when u.rol='personalizado' then u.permisos else r.permisos end) p where p not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id))) order by u.created_at)
  from acrostella_auth.usuarios u join auth.users a on a.id=u.id join acrostella_auth.roles r on r.id=u.rol),'[]'::jsonb),
  'auditoria',coalesce((select jsonb_agg(to_jsonb(h)) from (
   select l.id,l.accion,l.created_at,coalesce(nullif(concat_ws(' ',a.nombre,a.apellidos),''),'Cuenta interna') as actor,
    coalesce(nullif(concat_ws(' ',u.nombre,u.apellidos),''),'Cuenta interna') as usuario
   from acrostella_auth.auditoria l left join acrostella_auth.usuarios a on a.id=l.actor_id
   left join acrostella_auth.usuarios u on u.id=l.usuario_id order by l.created_at desc,l.id desc limit 30) h),'[]'::jsonb)) into resultado;
 return resultado;
end $$;
create function public.listar_usuarios_internos() returns jsonb language sql stable security invoker set search_path='' as $$ select acrostella_auth.listar_usuarios() $$;

-- Add restrictive policies: preserve existing owner-scoped policies and worker privileges.
create policy acceso_select on public.gimnastas as restrictive for select to authenticated using ((select public.tiene_permiso('gimnastas.ver'))) ;
create policy acceso_insert on public.gimnastas as restrictive for insert to authenticated with check ((select public.tiene_permiso('gimnastas.crear')));
create policy acceso_update on public.gimnastas as restrictive for update to authenticated using ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.archivar'))) with check ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.archivar')));
create policy acceso_delete on public.gimnastas as restrictive for delete to authenticated using ((select public.tiene_permiso('gimnastas.eliminar'))) ;
create policy acceso_select on public.grupos as restrictive for select to authenticated using ((select public.tiene_permiso('grupos.ver'))) ;
create policy acceso_insert on public.grupos as restrictive for insert to authenticated with check ((select public.tiene_permiso('grupos.crear')));
create policy acceso_update on public.grupos as restrictive for update to authenticated using ((select public.tiene_permiso('grupos.editar'))) with check ((select public.tiene_permiso('grupos.editar')));
create policy acceso_delete on public.grupos as restrictive for delete to authenticated using ((select public.tiene_permiso('grupos.eliminar'))) ;
create policy acceso_select on public.grupo_gimnastas as restrictive for select to authenticated using ((select public.tiene_permiso('grupos.ver'))) ;
create policy acceso_insert on public.grupo_gimnastas as restrictive for insert to authenticated with check ((select public.tiene_permiso('grupos.matriculas')));
create policy acceso_update on public.grupo_gimnastas as restrictive for update to authenticated using ((select public.tiene_permiso('grupos.matriculas')) or (select public.tiene_permiso('grupos.horarios')) or (select public.tiene_permiso('cobros.editar'))) with check ((select public.tiene_permiso('grupos.matriculas')) or (select public.tiene_permiso('grupos.horarios')) or (select public.tiene_permiso('cobros.editar')));
create policy acceso_delete on public.grupo_gimnastas as restrictive for delete to authenticated using ((select public.tiene_permiso('grupos.matriculas'))) ;
create policy acceso_select on public.cambios_horario_grupo as restrictive for select to authenticated using ((select public.tiene_permiso('grupos.ver'))) ;
create policy acceso_insert on public.cambios_horario_grupo as restrictive for insert to authenticated with check ((select public.tiene_permiso('grupos.horarios')));
create policy acceso_update on public.cambios_horario_grupo as restrictive for update to authenticated using ((select public.tiene_permiso('grupos.horarios'))) with check ((select public.tiene_permiso('grupos.horarios')));
create policy acceso_delete on public.cambios_horario_grupo as restrictive for delete to authenticated using ((select public.tiene_permiso('grupos.horarios'))) ;
create policy acceso_select on public.asistencias as restrictive for select to authenticated using ((select public.tiene_permiso('asistencia.ver'))) ;
create policy acceso_insert on public.asistencias as restrictive for insert to authenticated with check ((select public.tiene_permiso('asistencia.registrar')) and (fecha=(current_timestamp at time zone 'Europe/Madrid')::date or (select public.tiene_permiso('asistencia.editar'))));
create policy acceso_update on public.asistencias as restrictive for update to authenticated using ((select public.tiene_permiso('asistencia.editar')) or ((select public.tiene_permiso('asistencia.registrar')) and fecha=(current_timestamp at time zone 'Europe/Madrid')::date)) with check ((select public.tiene_permiso('asistencia.editar')) or ((select public.tiene_permiso('asistencia.registrar')) and fecha=(current_timestamp at time zone 'Europe/Madrid')::date));
create policy acceso_delete on public.asistencias as restrictive for delete to authenticated using ((select public.tiene_permiso('asistencia.eliminar'))) ;
create policy acceso_select on public.conjuntos as restrictive for select to authenticated using ((select public.tiene_permiso('conjuntos.ver'))) ;
create policy acceso_insert on public.conjuntos as restrictive for insert to authenticated with check ((select public.tiene_permiso('conjuntos.crear')));
create policy acceso_update on public.conjuntos as restrictive for update to authenticated using ((select public.tiene_permiso('conjuntos.editar'))) with check ((select public.tiene_permiso('conjuntos.editar')));
create policy acceso_delete on public.conjuntos as restrictive for delete to authenticated using ((select public.tiene_permiso('conjuntos.eliminar'))) ;
create policy acceso_select on public.conjuntos_gimnastas as restrictive for select to authenticated using ((select public.tiene_permiso('conjuntos.ver'))) ;
create policy acceso_insert on public.conjuntos_gimnastas as restrictive for insert to authenticated with check ((select public.tiene_permiso('conjuntos.crear')) or (select public.tiene_permiso('conjuntos.editar')));
create policy acceso_update on public.conjuntos_gimnastas as restrictive for update to authenticated using ((select public.tiene_permiso('conjuntos.editar'))) with check ((select public.tiene_permiso('conjuntos.editar')));
create policy acceso_delete on public.conjuntos_gimnastas as restrictive for delete to authenticated using ((select public.tiene_permiso('conjuntos.eliminar')) or (select public.tiene_permiso('conjuntos.editar'))) ;
create policy acceso_select on public.tarifas as restrictive for select to authenticated using ((select public.tiene_permiso('conjuntos.ver'))) ;
create policy acceso_insert on public.tarifas as restrictive for insert to authenticated with check ((select public.tiene_permiso('conjuntos.tarifas')));
create policy acceso_update on public.tarifas as restrictive for update to authenticated using ((select public.tiene_permiso('conjuntos.tarifas'))) with check ((select public.tiene_permiso('conjuntos.tarifas')));
create policy acceso_delete on public.tarifas as restrictive for delete to authenticated using ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) ;
create policy acceso_select on public.competiciones as restrictive for select to authenticated using ((select public.tiene_permiso('competiciones.ver'))) ;
create policy acceso_insert on public.competiciones as restrictive for insert to authenticated with check ((select public.tiene_permiso('competiciones.crear')));
create policy acceso_update on public.competiciones as restrictive for update to authenticated using ((select public.tiene_permiso('competiciones.editar'))) with check ((select public.tiene_permiso('competiciones.editar')));
create policy acceso_delete on public.competiciones as restrictive for delete to authenticated using ((select public.tiene_permiso('competiciones.eliminar'))) ;
create policy acceso_select on public.competiciones_conjuntos as restrictive for select to authenticated using ((select public.tiene_permiso('competiciones.ver'))) ;
create policy acceso_insert on public.competiciones_conjuntos as restrictive for insert to authenticated with check ((select public.tiene_permiso('competiciones.participantes')));
create policy acceso_update on public.competiciones_conjuntos as restrictive for update to authenticated using ((select public.tiene_permiso('competiciones.participantes'))) with check ((select public.tiene_permiso('competiciones.participantes')));
create policy acceso_delete on public.competiciones_conjuntos as restrictive for delete to authenticated using ((select public.tiene_permiso('competiciones.participantes')) or (select public.tiene_permiso('competiciones.eliminar'))) ;
create policy acceso_select on public.competicion_documentos as restrictive for select to authenticated using ((select public.tiene_permiso('competiciones.ver'))) ;
create policy acceso_insert on public.competicion_documentos as restrictive for insert to authenticated with check ((select public.tiene_permiso('competiciones.documentos')));
create policy acceso_update on public.competicion_documentos as restrictive for update to authenticated using ((select public.tiene_permiso('competiciones.documentos'))) with check ((select public.tiene_permiso('competiciones.documentos')));
create policy acceso_delete on public.competicion_documentos as restrictive for delete to authenticated using ((select public.tiene_permiso('competiciones.documentos')) or (select public.tiene_permiso('competiciones.eliminar'))) ;
create policy acceso_select on public.festivos as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.festivos as restrictive for insert to authenticated with check ((select public.tiene_permiso('configuracion.festivos')));
create policy acceso_update on public.festivos as restrictive for update to authenticated using ((select public.tiene_permiso('configuracion.festivos'))) with check ((select public.tiene_permiso('configuracion.festivos')));
create policy acceso_delete on public.festivos as restrictive for delete to authenticated using ((select public.tiene_permiso('configuracion.festivos'))) ;
create policy acceso_select on public.gimnastas_prueba_meses as restrictive for select to authenticated using ((select public.tiene_permiso('gimnastas.ver'))) ;
create policy acceso_insert on public.gimnastas_prueba_meses as restrictive for insert to authenticated with check ((select public.tiene_permiso('gimnastas.editar')));
create policy acceso_update on public.gimnastas_prueba_meses as restrictive for update to authenticated using ((select public.tiene_permiso('gimnastas.editar'))) with check ((select public.tiene_permiso('gimnastas.editar')));
create policy acceso_delete on public.gimnastas_prueba_meses as restrictive for delete to authenticated using ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.eliminar'))) ;
create policy acceso_select on public.categorias as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.categorias as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.categorias as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.categorias as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.modalidades as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.modalidades as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.modalidades as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.modalidades as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.temporadas as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.temporadas as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.temporadas as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.temporadas as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.perfiles_internos as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.perfiles_internos as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.perfiles_internos as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.perfiles_internos as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.gimnasta_observaciones as restrictive for select to authenticated using ((select public.tiene_permiso('expedientes.ver'))) ;
create policy acceso_insert on public.gimnasta_observaciones as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.gimnasta_observaciones as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.gimnasta_observaciones as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.gimnasta_observacion_revisiones as restrictive for select to authenticated using ((select public.tiene_permiso('expedientes.ver'))) ;
create policy acceso_insert on public.gimnasta_observacion_revisiones as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.gimnasta_observacion_revisiones as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.gimnasta_observacion_revisiones as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.gimnasta_expediente_eventos as restrictive for select to authenticated using ((select public.tiene_permiso('expedientes.ver'))) ;
create policy acceso_insert on public.gimnasta_expediente_eventos as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.gimnasta_expediente_eventos as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.gimnasta_expediente_eventos as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.controles_modificaciones as restrictive for select to authenticated using ((select public.tiene_permiso('cobros.ver'))) ;
create policy acceso_insert on public.controles_modificaciones as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.controles_modificaciones as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.controles_modificaciones as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.control_modificaciones_antecedentes as restrictive for select to authenticated using ((select public.tiene_permiso('cobros.ver'))) ;
create policy acceso_insert on public.control_modificaciones_antecedentes as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.control_modificaciones_antecedentes as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.control_modificaciones_antecedentes as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.analisis as restrictive for select to authenticated using ((select public.tiene_permiso('analisis.ver'))) ;
create policy acceso_insert on public.analisis as restrictive for insert to authenticated with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_update on public.analisis as restrictive for update to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_delete on public.analisis as restrictive for delete to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) ;
create policy acceso_select on public.analisis_gimnastas as restrictive for select to authenticated using ((select public.tiene_permiso('analisis.ver'))) ;
create policy acceso_insert on public.analisis_gimnastas as restrictive for insert to authenticated with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_update on public.analisis_gimnastas as restrictive for update to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_delete on public.analisis_gimnastas as restrictive for delete to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) ;
create policy acceso_select on public.analisis_resultados as restrictive for select to authenticated using ((select public.tiene_permiso('analisis.ver'))) ;
create policy acceso_insert on public.analisis_resultados as restrictive for insert to authenticated with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_update on public.analisis_resultados as restrictive for update to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_delete on public.analisis_resultados as restrictive for delete to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) ;
create policy acceso_select on public.whatsapp_panel as restrictive for select to authenticated using ((select public.tiene_permiso('whatsapp.ver'))) ;
create policy acceso_insert on public.whatsapp_panel as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.whatsapp_panel as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.whatsapp_panel as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.whatsapp_panel_commands as restrictive for select to authenticated using ((select public.tiene_permiso('whatsapp.ver'))) ;
create policy acceso_insert on public.whatsapp_panel_commands as restrictive for insert to authenticated with check (case action when 'refresh' then (select public.tiene_permiso('whatsapp.actualizar')) when 'connect' then (select public.tiene_permiso('whatsapp.vincular')) when 'preview' then (select public.tiene_permiso('whatsapp.verificar')) when 'apply' then (select public.tiene_permiso('whatsapp.aplicar')) else false end);
create policy acceso_update on public.whatsapp_panel_commands as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.whatsapp_panel_commands as restrictive for delete to authenticated using (false) ;
create policy acceso_select on storage.objects as restrictive for select to authenticated using (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.ver'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.ver'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.ver'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.ver'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.ver'))) else false end) ;
create policy acceso_insert on storage.objects as restrictive for insert to authenticated with check (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.crear'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.crear')) or (select public.tiene_permiso('competiciones.editar'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.documentos'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.gestionar'))) else false end);
create policy acceso_update on storage.objects as restrictive for update to authenticated using (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.crear'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.editar'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.documentos'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.gestionar'))) else false end) with check (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.crear'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.editar'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.documentos'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.gestionar'))) else false end);
create policy acceso_delete on storage.objects as restrictive for delete to authenticated using (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.eliminar'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.editar')) or (select public.tiene_permiso('competiciones.eliminar'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.documentos')) or (select public.tiene_permiso('competiciones.eliminar'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.gestionar'))) else false end) ;


-- SECURITY DEFINER business RPCs must check the caller before bypassing table RLS.
-- Existing superior accounts keep the private WhatsApp boundary. Only an explicit
-- custom grant can delegate it; a superior without access cannot delegate it onward.
alter policy whatsapp_panel_owner on public.whatsapp_panel using ((select public.tiene_permiso('whatsapp.ver')));
alter policy whatsapp_commands_owner_read on public.whatsapp_panel_commands using (requester_id=(select auth.uid()) and (select public.tiene_permiso('whatsapp.ver')));
alter policy whatsapp_commands_owner_insert on public.whatsapp_panel_commands with check (requester_id=(select auth.uid()) and (select public.tiene_permiso('whatsapp.ver')));

do $$ declare nombre text; definicion text; comprobacion text;begin
 for nombre,comprobacion in select * from (values
  ('acrostella_expediente.guardar_observacion(uuid,text,text,uuid,integer,text)',
   'perform acrostella_auth.exigir(case when p_motivo is not null then ''observaciones.anular'' when p_observacion is not null then ''observaciones.corregir'' else ''observaciones.crear'' end);'),
  ('acrostella_controles.guardar(uuid,uuid,text,jsonb)','perform acrostella_auth.exigir(''cobros.preparar'');'),
  ('acrostella_controles.confirmar(uuid)','perform acrostella_auth.exigir(''cobros.confirmar'');')
 ) x(n,c) loop
  select pg_get_functiondef(nombre::regprocedure) into definicion;
  execute regexp_replace(definicion,'\m[Bb][Ee][Gg][Ii][Nn]\M','BEGIN '||comprobacion);
 end loop;
end $$;

-- Permission-sensitive UPDATEs cannot be bypassed via direct PostgREST calls.
-- Editing billing notes must not cancel/recreate schedules without the schedule permission.
do $$ declare definicion text; anterior text;begin
 select pg_get_functiondef('public.guardar_edicion_asignacion(uuid,uuid,boolean,date,text,date,uuid,jsonb)'::regprocedure) into definicion;
 anterior:='update public.cambios_horario_grupo set estado=''cancelado'' where asignacion_id=p_id and estado in (''pendiente'',''bloqueado'');';
 if position(anterior in definicion)=0 then raise exception 'La función de matrícula ha cambiado; hay que revisar la migración.';end if;
 definicion:=replace(definicion,anterior,'if current_user<>''authenticated'' or acrostella_auth.tiene_permiso(''grupos.horarios'') then '||anterior||' end if;');
 definicion:=replace(definicion,'perform public.aplicar_cambios_horario();','if current_user<>''authenticated'' or acrostella_auth.tiene_permiso(''grupos.horarios'') then perform public.aplicar_cambios_horario(); end if;');
 execute definicion;
end $$;

create function acrostella_auth.validar_cambio() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user<>'authenticated' then return new;end if;
 if tg_table_name='gimnastas' then
  if new.activo is distinct from old.activo then perform acrostella_auth.exigir('gimnastas.archivar');end if;
  if (to_jsonb(new)-array['activo','fecha_inactivacion','updated_at']) is distinct from (to_jsonb(old)-array['activo','fecha_inactivacion','updated_at']) then
   perform acrostella_auth.exigir('gimnastas.editar');end if;
 elsif tg_table_name='grupo_gimnastas' then
  if (to_jsonb(new)-array['hora_inicio','hora_fin','horarios','observaciones_cobro','no_asiste_octubre_2026','updated_at']) is distinct from
    (to_jsonb(old)-array['hora_inicio','hora_fin','horarios','observaciones_cobro','no_asiste_octubre_2026','updated_at']) then perform acrostella_auth.exigir('grupos.matriculas');end if;
  if new.hora_inicio is distinct from old.hora_inicio or new.hora_fin is distinct from old.hora_fin or new.horarios is distinct from old.horarios then perform acrostella_auth.exigir('grupos.horarios');end if;
  if new.observaciones_cobro is distinct from old.observaciones_cobro or new.no_asiste_octubre_2026 is distinct from old.no_asiste_octubre_2026 then perform acrostella_auth.exigir('cobros.editar');end if;
 end if;
 return new;
end $$;
create trigger acceso_cambio_gimnasta before update on public.gimnastas for each row execute function acrostella_auth.validar_cambio();
create trigger acceso_cambio_matricula before update on public.grupo_gimnastas for each row execute function acrostella_auth.validar_cambio();

revoke all on all functions in schema acrostella_auth from public,anon;
grant execute on function acrostella_auth.tiene_permiso(text),acrostella_auth.exigir(text),acrostella_auth.contexto(),
 acrostella_auth.validar_gestion(uuid,text,text[],boolean,boolean),acrostella_auth.guardar_usuario(uuid,text,text,text,text[],text,boolean,integer,boolean),
 acrostella_auth.listar_usuarios() to authenticated;
revoke all on function public.tiene_permiso(text),public.mi_acceso(),public.validar_gestion_usuario(uuid,text,text[],boolean,boolean),
 public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean),public.listar_usuarios_internos() from public,anon;
grant execute on function public.tiene_permiso(text),public.mi_acceso(),public.validar_gestion_usuario(uuid,text,text[],boolean,boolean),
 public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean),public.listar_usuarios_internos() to authenticated;
notify pgrst,'reload schema';
commit;
