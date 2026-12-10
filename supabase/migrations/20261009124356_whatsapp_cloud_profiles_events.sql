-- Minimal profile metadata for the private VM. No documents, Storage or write grants.
grant select (nombre,apellidos,ruta_foto) on public.gimnastas to acrostella_whatsapp_reader;

create schema if not exists acrostella_internal;
revoke all on schema acrostella_internal from public;
create or replace function acrostella_internal.notify_whatsapp_roster()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  -- Empty payload: consumers re-read authorized data. Delivered only after commit.
  perform pg_catalog.pg_notify('acrostella_whatsapp_roster', '');
  return null;
end;
$$;
revoke all on function acrostella_internal.notify_whatsapp_roster() from public;

create trigger whatsapp_matriculas_changed
after insert or update or delete on public.grupo_gimnastas
for each statement execute function acrostella_internal.notify_whatsapp_roster();
create trigger whatsapp_profiles_changed
after insert or delete or update of nombre,apellidos,telefono,activo,ruta_foto on public.gimnastas
for each statement execute function acrostella_internal.notify_whatsapp_roster();
create trigger whatsapp_groups_changed
after insert or delete or update of nombre,padre_id,estado,fecha_inicio,fecha_fin,dias,horarios on public.grupos
for each statement execute function acrostella_internal.notify_whatsapp_roster();
