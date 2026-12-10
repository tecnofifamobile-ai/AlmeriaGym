-- Durable evidence of an explicit deletion/transfer, never a diff of a WhatsApp report.
create table acrostella_internal.whatsapp_departures (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null,
  group_id uuid not null,
  phone text not null check (length(phone) between 1 and 50),
  reason text not null check (reason in ('unenroll','transfer','delete-profile')),
  groups_snapshot jsonb not null check (jsonb_typeof(groups_snapshot)='array'),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','sending','completed','cancelled','review')),
  result text,
  finished_at timestamptz
);
create index whatsapp_departures_pending on acrostella_internal.whatsapp_departures(created_at) where status in ('pending','sending');
alter table acrostella_internal.whatsapp_departures enable row level security;
revoke all on acrostella_internal.whatsapp_departures from public,anon,authenticated;
grant usage on schema acrostella_internal to authenticated,service_role,acrostella_whatsapp_reader;
grant insert(student_id,group_id,phone,reason,groups_snapshot) on acrostella_internal.whatsapp_departures to authenticated,service_role;
create policy departure_source on acrostella_internal.whatsapp_departures for insert to authenticated with check (
  created_by=(select auth.uid()) and status='pending' and exists (
    select 1 from public.gimnastas s join public.grupo_gimnastas m on m.gimnasta_id=s.id
    where s.id=student_id and m.grupo_id=group_id and phone in (s.telefono,s.telefono_secundario)
  )
);
grant select,update(status,result,finished_at) on acrostella_internal.whatsapp_departures to acrostella_whatsapp_reader;
create policy departure_worker_read on acrostella_internal.whatsapp_departures for select to acrostella_whatsapp_reader using(true);
create policy departure_worker_update on acrostella_internal.whatsapp_departures for update to acrostella_whatsapp_reader using(true) with check(true);

create function acrostella_internal.capture_whatsapp_departure(student uuid,source_group uuid,number text,cause text)
returns void language sql security invoker set search_path='' as $$
  with recursive lineage as (
    select g.id,g.nombre,g.padre_id,g.estado,g.fecha_inicio,g.fecha_fin,g.dias,g.horarios,array[g.id] path
    from public.grupos g where g.id=source_group
    union all
    select g.id,g.nombre,g.padre_id,g.estado,g.fecha_inicio,g.fecha_fin,g.dias,g.horarios,l.path||g.id
    from public.grupos g join lineage l on g.id=l.padre_id where not(g.id=any(l.path)) and cardinality(l.path)<16
  )
  insert into acrostella_internal.whatsapp_departures(student_id,group_id,phone,reason,groups_snapshot)
    select student,source_group,number,cause,jsonb_agg(to_jsonb(lineage)-'path') from lineage
    having count(*)>0 and number is not null and length(trim(number))>0;
$$;
revoke all on function acrostella_internal.capture_whatsapp_departure(uuid,uuid,text,text) from public;
grant execute on function acrostella_internal.capture_whatsapp_departure(uuid,uuid,text,text) to authenticated,service_role;

create function acrostella_internal.whatsapp_enrollment_departure()
returns trigger language plpgsql security invoker set search_path='' as $$
declare s record; cause text;
begin
  if tg_op='UPDATE' and new.grupo_id is not distinct from old.grupo_id then return new; end if;
  cause:=case when tg_op='UPDATE' then 'transfer' else 'unenroll' end;
  select telefono,telefono_secundario into s from public.gimnastas where id=old.gimnasta_id;
  if found then
    perform acrostella_internal.capture_whatsapp_departure(old.gimnasta_id,old.grupo_id,s.telefono,cause);
    if s.telefono_secundario is distinct from s.telefono then
      perform acrostella_internal.capture_whatsapp_departure(old.gimnasta_id,old.grupo_id,s.telefono_secundario,cause);
    end if;
  end if;
  if tg_op='UPDATE' then return new; end if;
  return old;
end;
$$;
revoke all on function acrostella_internal.whatsapp_enrollment_departure() from public;
create trigger whatsapp_explicit_enrollment_departure before delete or update of grupo_id on public.grupo_gimnastas
  for each row execute function acrostella_internal.whatsapp_enrollment_departure();

create function acrostella_internal.whatsapp_deleted_profile()
returns trigger language plpgsql security invoker set search_path='' as $$
declare m record;
begin
  for m in select grupo_id from public.grupo_gimnastas where gimnasta_id=old.id loop
    perform acrostella_internal.capture_whatsapp_departure(old.id,m.grupo_id,old.telefono,'delete-profile');
    if old.telefono_secundario is distinct from old.telefono then
      perform acrostella_internal.capture_whatsapp_departure(old.id,m.grupo_id,old.telefono_secundario,'delete-profile');
    end if;
  end loop;
  return old;
end;
$$;
revoke all on function acrostella_internal.whatsapp_deleted_profile() from public;
-- Deliberately DELETE only: archiving/inactivation and phone edits never create a departure.
create trigger whatsapp_explicit_profile_departure before delete on public.gimnastas
  for each row execute function acrostella_internal.whatsapp_deleted_profile();

-- Reuse the already-authorized empty notification channel; no extra connection/polling cost.
create trigger whatsapp_panel_command_wakeup after insert on public.whatsapp_panel_commands
  for each statement execute function acrostella_internal.notify_whatsapp_roster();
