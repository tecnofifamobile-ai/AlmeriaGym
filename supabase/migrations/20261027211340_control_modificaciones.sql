create schema if not exists acrostella_controles;
revoke all on schema acrostella_controles from public,anon;
grant usage on schema acrostella_controles to authenticated;

create table public.controles_modificaciones (
 id uuid primary key default gen_random_uuid(),
 grupo_id uuid not null references public.grupos(id) on delete restrict,
 base_id uuid references public.controles_modificaciones(id) on delete restrict,
 tipo text not null check(tipo in ('base','modificaciones')),
 estado text not null check(estado in ('borrador','aplicado')),
 referencia text not null check(char_length(btrim(referencia)) between 1 and 120),
 datos jsonb not null check(jsonb_typeof(datos)='object' and datos->>'version'='1' and jsonb_typeof(datos->'filas')='array'),
 creado_por uuid not null,
 created_at timestamptz not null default now(),
 aplicado_at timestamptz,
 aplicado_por uuid,
 check ((estado='aplicado') = (aplicado_at is not null and aplicado_por is not null)),
 check ((tipo='base') = (base_id is null))
);
create index controles_grupo_fecha on public.controles_modificaciones(grupo_id,created_at desc,id desc);
create unique index controles_una_base on public.controles_modificaciones(grupo_id) where tipo='base';
alter table public.controles_modificaciones enable row level security;
revoke all on public.controles_modificaciones from public,anon,authenticated,acrostella_whatsapp_reader;
grant select on public.controles_modificaciones to authenticated;
create policy equipo_lee_controles on public.controles_modificaciones for select to authenticated
 using((select auth.uid()) is not null and coalesce((select auth.jwt()->>'is_anonymous'),'false')<>'true');

-- Las instantáneas son inmutables; la confirmación avanza la cadena bajo un bloqueo por categoría.
create function acrostella_controles.guardar(p_grupo uuid,p_base uuid,p_referencia text,p_datos jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); ultimo uuid; nuevo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 if not exists(select 1 from public.grupos where id=p_grupo) or p_datos->'grupo'->>'id' is distinct from p_grupo::text
  or p_datos->>'version' is distinct from '1' or jsonb_typeof(p_datos->'filas') is distinct from 'array'
  or jsonb_array_length(p_datos->'filas')>1000 or octet_length(p_datos::text)>2000000
  or p_referencia is null or char_length(btrim(p_referencia)) not between 1 and 120 then raise exception 'Revisa los datos del control.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||p_grupo::text));
 select id into ultimo from public.controles_modificaciones where grupo_id=p_grupo and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if p_base is distinct from ultimo then raise exception 'La referencia ha cambiado. Actualiza la página y prepara el control de nuevo.'; end if;
 insert into public.controles_modificaciones(grupo_id,base_id,tipo,estado,referencia,datos,creado_por,aplicado_at,aplicado_por)
 values(p_grupo,p_base,case when p_base is null then 'base' else 'modificaciones' end,
  case when p_base is null then 'aplicado' else 'borrador' end,btrim(p_referencia),p_datos,usuario,
  case when p_base is null then clock_timestamp() end,case when p_base is null then usuario end) returning id into nuevo;
 return nuevo;
end $$;
create function acrostella_controles.confirmar(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); control public.controles_modificaciones%rowtype; ultimo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 select * into control from public.controles_modificaciones where id=p_id;
 if not found then raise exception 'El control no existe.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||control.grupo_id::text));
 select * into control from public.controles_modificaciones where id=p_id for update;
 if control.estado='aplicado' then return; end if;
 select id into ultimo from public.controles_modificaciones where grupo_id=control.grupo_id and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if control.base_id is distinct from ultimo then raise exception 'Ya hay un control posterior aplicado. Prepara uno nuevo desde la referencia actual.'; end if;
 update public.controles_modificaciones set estado='aplicado',aplicado_at=clock_timestamp(),aplicado_por=usuario where id=p_id;
end $$;
revoke all on function acrostella_controles.guardar(uuid,uuid,text,jsonb),acrostella_controles.confirmar(uuid) from public,anon;
grant execute on function acrostella_controles.guardar(uuid,uuid,text,jsonb),acrostella_controles.confirmar(uuid) to authenticated;
create function public.guardar_control_modificaciones(p_grupo uuid,p_base uuid,p_referencia text,p_datos jsonb)
returns uuid language sql security invoker set search_path='' as $$select acrostella_controles.guardar(p_grupo,p_base,p_referencia,p_datos)$$;
create function public.confirmar_control_modificaciones(p_id uuid) returns void
language sql security invoker set search_path='' as $$select acrostella_controles.confirmar(p_id)$$;
revoke all on function public.guardar_control_modificaciones(uuid,uuid,text,jsonb),public.confirmar_control_modificaciones(uuid) from public,anon;
grant execute on function public.guardar_control_modificaciones(uuid,uuid,text,jsonb),public.confirmar_control_modificaciones(uuid) to authenticated;
