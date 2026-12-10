-- Expediente privado del club. Solo lecturas para JWT autenticados;
-- las anotaciones se modifican mediante una operación transaccional con CAS.
create schema if not exists acrostella_expediente;
revoke all on schema acrostella_expediente from public, anon;
grant usage on schema acrostella_expediente to authenticated;

create table public.perfiles_internos (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 80)
);
create table public.gimnasta_observaciones (
  id uuid primary key default gen_random_uuid(),
  gimnasta_id uuid not null references public.gimnastas(id) on delete cascade,
  contenido text not null check (char_length(btrim(contenido)) between 1 and 5000),
  autor_id uuid not null,
  autor_nombre text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0),
  anulada boolean not null default false,
  motivo_anulacion text,
  check (not anulada or (motivo_anulacion is not null and char_length(btrim(motivo_anulacion)) between 1 and 1000))
);
create index observaciones_gimnasta_fecha on public.gimnasta_observaciones(gimnasta_id,created_at desc,id desc);
create table public.gimnasta_observacion_revisiones (
  id uuid primary key default gen_random_uuid(),
  observacion_id uuid not null references public.gimnasta_observaciones(id) on delete cascade,
  contenido text not null,
  version integer not null,
  actor_id uuid not null,
  actor_nombre text not null,
  created_at timestamptz not null default now(),
  unique(observacion_id,version)
);
create table public.gimnasta_expediente_eventos (
  id uuid primary key default gen_random_uuid(),
  gimnasta_id uuid not null references public.gimnastas(id) on delete cascade,
  tipo text not null,
  detalle jsonb not null default '{}',
  actor_id uuid,
  actor_nombre text not null,
  created_at timestamptz not null default now()
);
create index expediente_eventos_gimnasta_fecha on public.gimnasta_expediente_eventos(gimnasta_id,created_at desc,id desc);

alter table public.perfiles_internos enable row level security;
alter table public.gimnasta_observaciones enable row level security;
alter table public.gimnasta_observacion_revisiones enable row level security;
alter table public.gimnasta_expediente_eventos enable row level security;
revoke all on public.perfiles_internos, public.gimnasta_observaciones,
 public.gimnasta_observacion_revisiones, public.gimnasta_expediente_eventos
 from public, anon, authenticated, acrostella_whatsapp_reader;
grant select on public.perfiles_internos, public.gimnasta_observaciones,
 public.gimnasta_observacion_revisiones, public.gimnasta_expediente_eventos to authenticated;
create policy equipo_lee_perfiles on public.perfiles_internos for select to authenticated
 using ((select auth.uid()) is not null and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
create policy equipo_lee_observaciones on public.gimnasta_observaciones for select to authenticated
 using ((select auth.uid()) is not null and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
create policy equipo_lee_revisiones on public.gimnasta_observacion_revisiones for select to authenticated
 using ((select auth.uid()) is not null and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
create policy equipo_lee_eventos on public.gimnasta_expediente_eventos for select to authenticated
 using ((select auth.uid()) is not null and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');

create function acrostella_expediente.guardar_observacion(
 p_gimnasta uuid,p_contenido text,p_firma text,p_observacion uuid,p_version integer,p_motivo text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
 usuario uuid := auth.uid(); firma text; anterior public.gimnasta_observaciones%rowtype; resultado uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then
  raise exception 'Debes iniciar sesión con una cuenta del club.' using errcode='42501';
 end if;
 if not exists(select 1 from public.gimnastas where id=p_gimnasta) then
  raise exception 'El alumno ya no está disponible.';
 end if;
 if p_observacion is not null then
  select * into anterior from public.gimnasta_observaciones where id=p_observacion and gimnasta_id=p_gimnasta for update;
  if not found or anterior.autor_id <> usuario then
   raise exception 'Solo puedes corregir tus propias observaciones.' using errcode='42501';
  end if;
  if p_version is null or anterior.version <> p_version then
   raise exception 'La observación ha cambiado. Actualiza la ficha antes de guardar.' using errcode='40001';
  end if;
  if anterior.anulada then raise exception 'Esta observación ya está anulada.'; end if;
 elsif p_version is not null or p_motivo is not null then
  raise exception 'La operación de observación no es válida.';
 end if;
 if p_motivo is not null then
  if char_length(btrim(p_motivo)) not between 1 and 1000 then raise exception 'Indica el motivo de anulación (máximo 1000 caracteres).'; end if;
 elsif p_contenido is null or char_length(btrim(p_contenido)) not between 1 and 5000 then
  raise exception 'Escribe una observación de hasta 5000 caracteres.';
 end if;
 firma := nullif(btrim(p_firma),'');
 if firma is null then select nombre into firma from public.perfiles_internos where id=usuario; end if;
 if firma is null or char_length(firma) not between 2 and 80 then raise exception 'Indica tu nombre de firma (2 a 80 caracteres).'; end if;
 insert into public.perfiles_internos(id,nombre) values(usuario,firma) on conflict(id) do update set nombre=excluded.nombre;
 if p_observacion is null then
  insert into public.gimnasta_observaciones(gimnasta_id,contenido,autor_id,autor_nombre)
   values(p_gimnasta,btrim(p_contenido),usuario,firma) returning id into resultado;
 else
  insert into public.gimnasta_observacion_revisiones(observacion_id,contenido,version,actor_id,actor_nombre)
   values(anterior.id,anterior.contenido,anterior.version,usuario,firma);
  update public.gimnasta_observaciones set
   contenido=case when p_motivo is null then btrim(p_contenido) else anterior.contenido end,
   anulada=p_motivo is not null,motivo_anulacion=case when p_motivo is not null then btrim(p_motivo) else null end,
   version=anterior.version+1,updated_at=clock_timestamp()
   where id=anterior.id returning id into resultado;
 end if;
 return resultado;
end $$;
revoke all on function acrostella_expediente.guardar_observacion(uuid,text,text,uuid,integer,text) from public,anon;
grant execute on function acrostella_expediente.guardar_observacion(uuid,text,text,uuid,integer,text) to authenticated;
create function public.guardar_observacion_expediente(
 p_gimnasta uuid,p_contenido text,p_firma text,
 p_observacion uuid default null,p_version integer default null,p_motivo_anulacion text default null
) returns uuid language sql security invoker set search_path='' as $$
 select acrostella_expediente.guardar_observacion(p_gimnasta,p_contenido,p_firma,p_observacion,p_version,p_motivo_anulacion);
$$;
revoke all on function public.guardar_observacion_expediente(uuid,text,text,uuid,integer,text) from public,anon;
grant execute on function public.guardar_observacion_expediente(uuid,text,text,uuid,integer,text) to authenticated;

-- Auditoría mínima de cambios futuros: no reconstruye ni modifica hechos anteriores.
create function acrostella_expediente.registrar_evento() returns trigger
language plpgsql security definer set search_path='' as $$
declare alumno uuid; tipo_evento text; datos jsonb; usuario uuid := auth.uid(); firma text;
begin
 if tg_table_name='gimnastas' then
  alumno := new.id;
  if tg_op='INSERT' then tipo_evento:='ficha_creada'; datos:='{}'::jsonb;
  else
   datos := '{}'::jsonb;
   if old.activo is distinct from new.activo then datos:=datos||jsonb_build_object('activo',new.activo); end if;
   if old.en_prueba is distinct from new.en_prueba then datos:=datos||jsonb_build_object('en_prueba',new.en_prueba); end if;
   if old.matricula_realizada is distinct from new.matricula_realizada then datos:=datos||jsonb_build_object('matricula_realizada',new.matricula_realizada); end if;
   if old.rol_preferido is distinct from new.rol_preferido then datos:=datos||jsonb_build_object('rol',new.rol_preferido); end if;
   if old.notas is distinct from new.notas then datos:=datos||jsonb_build_object('notas_actualizadas',true); end if;
   if datos='{}'::jsonb then return new; end if;
   tipo_evento:='datos_actualizados';
  end if;
 else
  alumno := case when tg_op='DELETE' then old.gimnasta_id else new.gimnasta_id end;
  if not exists(select 1 from public.gimnastas where id=alumno) then return null; end if;
  if tg_op='INSERT' then
   tipo_evento:='matricula_creada'; datos:=jsonb_build_object('grupo',new.grupo_id);
  elsif tg_op='DELETE' then
   tipo_evento:='matricula_retirada'; datos:=jsonb_build_object('grupo',old.grupo_id);
  else
   if old.grupo_id is not distinct from new.grupo_id and old.horarios is not distinct from new.horarios
    and old.hora_inicio is not distinct from new.hora_inicio and old.hora_fin is not distinct from new.hora_fin then return new; end if;
   tipo_evento:='horario_o_grupo';
   datos:=jsonb_build_object('grupo_anterior',old.grupo_id,'grupo',new.grupo_id,
    'horario_anterior',old.horarios,'horario_nuevo',new.horarios,
    'inicio_anterior',old.hora_inicio,'fin_anterior',old.hora_fin,'inicio',new.hora_inicio,'fin',new.hora_fin);
  end if;
  datos:=datos||jsonb_build_object('grupo_nombre',(select nombre from public.grupos where id=(datos->>'grupo')::uuid));
  if datos ? 'grupo_anterior' then datos:=datos||jsonb_build_object('grupo_anterior_nombre',(select nombre from public.grupos where id=(datos->>'grupo_anterior')::uuid)); end if;
 end if;
 select nombre into firma from public.perfiles_internos where id=usuario;
 insert into public.gimnasta_expediente_eventos(gimnasta_id,tipo,detalle,actor_id,actor_nombre)
  values(alumno,tipo_evento,datos,usuario,coalesce(firma,case when usuario is null then 'Sistema' else 'Usuario del club' end));
 return null;
end $$;
revoke all on function acrostella_expediente.registrar_evento() from public,anon,authenticated;
create trigger expediente_cambios_ficha after insert or update on public.gimnastas
 for each row execute function acrostella_expediente.registrar_evento();
create trigger expediente_cambios_matricula after insert or update or delete on public.grupo_gimnastas
 for each row execute function acrostella_expediente.registrar_evento();
