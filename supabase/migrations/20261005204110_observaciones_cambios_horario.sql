alter table public.grupo_gimnastas
  add column observaciones_cobro jsonb not null default '{}'::jsonb;

create table public.cambios_horario_grupo (
  id uuid primary key default gen_random_uuid(),
  asignacion_id uuid references public.grupo_gimnastas(id) on delete set null,
  gimnasta_id uuid not null references public.gimnastas(id),
  grupo_origen_id uuid not null references public.grupos(id),
  grupo_destino_id uuid not null references public.grupos(id),
  grupo_origen_nombre text not null,
  grupo_destino_nombre text not null,
  nombre text not null,
  apellidos text not null,
  fecha_inicio date not null,
  horario_anterior jsonb not null,
  horario_nuevo jsonb not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','aplicado','cancelado','bloqueado')),
  ultimo_error text,
  created_at timestamptz not null default now(),
  aplicado_at timestamptz
);
create unique index cambios_horario_un_pendiente on public.cambios_horario_grupo(asignacion_id)
  where estado in ('pendiente','bloqueado');
create index cambios_horario_por_fecha on public.cambios_horario_grupo(fecha_inicio) where estado = 'pendiente';
alter table public.cambios_horario_grupo enable row level security;
-- Aplicación interna: las matrículas existentes son compartidas por los usuarios autenticados.
create policy auth_all_cambios_horario on public.cambios_horario_grupo
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.cambios_horario_grupo to authenticated;
grant all on public.cambios_horario_grupo to service_role;

create function public.guardar_edicion_asignacion(
  p_id uuid, p_grupo uuid, p_no_asiste boolean, p_mes date, p_observacion text,
  p_fecha date default null, p_destino uuid default null, p_horarios jsonb default null
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  matricula public.grupo_gimnastas%rowtype;
  origen public.grupos%rowtype;
  destino public.grupos%rowtype;
  perfil public.gimnastas%rowtype;
  anterior jsonb;
  dia text;
  tramo jsonb;
begin
  if auth.uid() is null and current_user <> 'service_role' then raise exception 'Inicia sesión para editar la matrícula'; end if;
  perform pg_advisory_xact_lock(hashtext('acrostella_cambios_horario'));
  select * into matricula from public.grupo_gimnastas where id=p_id and grupo_id=p_grupo for update;
  if not found then raise exception 'La matrícula ha cambiado. Actualiza la página'; end if;
  if p_mes is null or extract(day from p_mes) <> 1 or char_length(coalesce(p_observacion,'')) > 8000 then
    raise exception 'Revisa el mes y la observación (máximo 8000 caracteres)';
  end if;
  select * into origen from public.grupos where id=p_grupo;
  select * into perfil from public.gimnastas where id=matricula.gimnasta_id;
  if p_fecha is not null then
    select * into destino from public.grupos where id=p_destino and estado <> 'archivado';
    if not found or exists(select 1 from public.grupos where padre_id=p_destino and estado <> 'archivado') then
      raise exception 'Selecciona un grupo de entrenamiento activo';
    end if;
    if p_fecha < coalesce(origen.fecha_inicio,'2026-09-01'::date)
      or p_fecha < coalesce(destino.fecha_inicio,'2026-09-01'::date)
      or p_fecha > coalesce(destino.fecha_fin,'2027-06-30'::date) then
      raise exception 'La fecha está fuera del periodo de los grupos';
    end if;
    if jsonb_typeof(p_horarios) <> 'object' or p_horarios is null or p_horarios='{}'::jsonb then
      raise exception 'Selecciona los días y las horas del nuevo horario';
    end if;
    for dia, tramo in select key,value from jsonb_each(p_horarios) loop
      if dia not in ('Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo')
        or coalesce(tramo->>'hora_inicio','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or coalesce(tramo->>'hora_fin','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or (tramo->>'hora_fin') <= (tramo->>'hora_inicio')
        or ((coalesce(jsonb_array_length(destino.dias),0)>0 or coalesce(destino.horarios,'{}'::jsonb)<>'{}'::jsonb)
          and not (coalesce(destino.dias,'[]'::jsonb) ? dia) and not (coalesce(destino.horarios,'{}'::jsonb) ? dia)) then
        raise exception 'Revisa los días y las horas del nuevo horario';
      end if;
    end loop;
    if exists(select 1 from public.grupo_gimnastas m join public.grupos g on g.id=m.grupo_id
      where m.gimnasta_id=matricula.gimnasta_id and m.id<>p_id and g.estado<>'archivado'
        and (g.id=p_destino or (destino.padre_id is not null and g.padre_id=destino.padre_id))) then
      raise exception 'El gimnasta ya pertenece a otro grupo de esa categoría';
    end if;
    if exists(select 1 from public.cambios_horario_grupo where asignacion_id=p_id and estado='aplicado' and fecha_inicio>p_fecha) then
      raise exception 'La fecha no puede ser anterior a un cambio ya aplicado';
    end if;
    anterior := coalesce(nullif(matricula.horarios,'{}'::jsonb),origen.horarios,'{}'::jsonb);
    if (matricula.horarios is null or matricula.horarios='{}'::jsonb) and matricula.hora_inicio is not null and matricula.hora_fin is not null then
      select coalesce(jsonb_object_agg(d,jsonb_build_object('hora_inicio',left(matricula.hora_inicio::text,5),'hora_fin',left(matricula.hora_fin::text,5))),'{}'::jsonb)
        into anterior from jsonb_array_elements_text(origen.dias) d;
    end if;
  end if;
  update public.grupo_gimnastas set no_asiste_octubre_2026=p_no_asiste,
    observaciones_cobro=case when btrim(coalesce(p_observacion,''))='' then observaciones_cobro-to_char(p_mes,'YYYY-MM')
      else jsonb_set(observaciones_cobro,array[to_char(p_mes,'YYYY-MM')],to_jsonb(btrim(p_observacion)),true) end
    where id=p_id;
  update public.cambios_horario_grupo set estado='cancelado' where asignacion_id=p_id and estado in ('pendiente','bloqueado');
  if p_fecha is not null then
    insert into public.cambios_horario_grupo(asignacion_id,gimnasta_id,grupo_origen_id,grupo_destino_id,
      grupo_origen_nombre,grupo_destino_nombre,nombre,apellidos,fecha_inicio,horario_anterior,horario_nuevo)
    values(p_id,matricula.gimnasta_id,p_grupo,p_destino,origen.nombre,destino.nombre,coalesce(perfil.nombre,''),coalesce(perfil.apellidos,''),p_fecha,anterior,p_horarios);
  end if;
  perform public.aplicar_cambios_horario();
end $$;
revoke all on function public.guardar_edicion_asignacion(uuid,uuid,boolean,date,text,date,uuid,jsonb) from public, anon;
grant execute on function public.guardar_edicion_asignacion(uuid,uuid,boolean,date,text,date,uuid,jsonb) to authenticated, service_role;

create function public.aplicar_cambios_horario() returns integer
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  cambio public.cambios_horario_grupo%rowtype;
  destino public.grupos%rowtype;
  aplicados integer := 0;
begin
  if auth.uid() is null and current_user <> 'service_role' then raise exception 'Inicia sesión'; end if;
  perform pg_advisory_xact_lock(hashtext('acrostella_cambios_horario'));
  for cambio in select * from public.cambios_horario_grupo
    where estado='pendiente' and fecha_inicio <= (current_timestamp at time zone 'Europe/Madrid')::date
    order by fecha_inicio,created_at for update loop
    if cambio.asignacion_id is null or not exists(select 1 from public.grupo_gimnastas where id=cambio.asignacion_id and grupo_id=cambio.grupo_origen_id) then
      update public.cambios_horario_grupo set estado='cancelado',ultimo_error='La matrícula de origen ya no existe' where id=cambio.id;
      continue;
    end if;
    select * into destino from public.grupos where id=cambio.grupo_destino_id;
    if destino.estado='archivado' or exists(select 1 from public.grupos where padre_id=destino.id and estado<>'archivado')
      or exists(select 1 from public.grupo_gimnastas m join public.grupos g on g.id=m.grupo_id
        where m.gimnasta_id=cambio.gimnasta_id and m.id<>cambio.asignacion_id and g.estado<>'archivado'
          and (g.id=destino.id or (destino.padre_id is not null and g.padre_id=destino.padre_id))) then
      update public.cambios_horario_grupo set estado='bloqueado',ultimo_error='El destino ya no está disponible o existe otra matrícula en esa categoría' where id=cambio.id;
      continue;
    end if;
    update public.grupo_gimnastas set grupo_id=cambio.grupo_destino_id,horarios=cambio.horario_nuevo,hora_inicio=null,hora_fin=null where id=cambio.asignacion_id;
    update public.cambios_horario_grupo set estado='aplicado',aplicado_at=now(),ultimo_error=null where id=cambio.id;
    aplicados := aplicados+1;
  end loop;
  return aplicados;
end $$;
revoke all on function public.aplicar_cambios_horario() from public, anon;
grant execute on function public.aplicar_cambios_horario() to authenticated, service_role;
