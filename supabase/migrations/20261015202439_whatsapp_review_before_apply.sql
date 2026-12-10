-- Preview commands are distinct: an older worker cannot mistake them for legacy verify.
alter table public.whatsapp_panel_commands add column payload jsonb;
alter table public.whatsapp_panel_commands drop constraint whatsapp_panel_commands_action_check;
alter table public.whatsapp_panel_commands add constraint whatsapp_panel_commands_action_check
  check (action in ('refresh','connect','verify','preview','apply'));
alter table public.whatsapp_panel_commands drop constraint whatsapp_panel_commands_verify_check;
alter table public.whatsapp_panel_commands add constraint whatsapp_panel_commands_verify_check check (
  (action in ('verify','preview','apply') and category is not null and category in ('escuela-mj','escuela-lx','escuela-v','temporada') and target is not null and target ~ '^[0-9-]+@g[.]us$')
  or (action in ('refresh','connect') and category is null and target is null)
);
alter table public.whatsapp_panel_commands add constraint whatsapp_panel_commands_payload_check check (
  (action='apply' and payload is not null and jsonb_typeof(payload)='object' and octet_length(payload::text)<=4096)
  or (action<>'apply' and payload is null)
);
grant insert (payload) on public.whatsapp_panel_commands to authenticated;
-- Additional restrictive policy preserves existing owner checks and blocks obsolete clients.
create policy whatsapp_commands_no_legacy_verify on public.whatsapp_panel_commands as restrictive
  for insert to authenticated with check (action<>'verify');
-- Pending old verify requests must not be replayed by a previous worker binary.
update public.whatsapp_panel_commands set status='error',finished_at=now(),error='Verificación antigua cancelada: se requiere revisión previa.'
  where action='verify' and status in ('pending','processing');
