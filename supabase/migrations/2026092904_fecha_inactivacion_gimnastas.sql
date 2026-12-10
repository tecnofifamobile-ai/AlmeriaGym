alter table public.gimnastas
  add column if not exists fecha_inactivacion date;

update public.gimnastas
set fecha_inactivacion = (updated_at at time zone 'Europe/Madrid')::date
where activo = false
  and fecha_inactivacion is null;

create or replace function public.sincronizar_fecha_inactivacion_gimnasta()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if old.activo = true and new.activo = false then
    new.fecha_inactivacion := coalesce(
      new.fecha_inactivacion,
      (current_timestamp at time zone 'Europe/Madrid')::date
    );
  elsif old.activo = false and new.activo = true then
    new.fecha_inactivacion := null;
  end if;

  return new;
end;
$$;

revoke execute on function public.sincronizar_fecha_inactivacion_gimnasta() from public, anon, authenticated;

drop trigger if exists sincronizar_fecha_inactivacion_gimnasta on public.gimnastas;
create trigger sincronizar_fecha_inactivacion_gimnasta
before update of activo on public.gimnastas
for each row execute function public.sincronizar_fecha_inactivacion_gimnasta();
