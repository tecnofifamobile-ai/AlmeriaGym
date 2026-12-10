-- Explicit owner-requested verification, separate from harmless background refresh.
alter table public.whatsapp_panel_commands add column category text, add column target text;
alter table public.whatsapp_panel_commands drop constraint whatsapp_panel_commands_action_check;
alter table public.whatsapp_panel_commands add constraint whatsapp_panel_commands_action_check check (action in ('refresh','connect','verify'));
alter table public.whatsapp_panel_commands add constraint whatsapp_panel_commands_verify_check check (
  (action = 'verify' and category is not null and category in ('escuela-mj','escuela-lx','escuela-v','temporada') and target is not null and target ~ '^[0-9-]+@g[.]us$')
  or (action in ('refresh','connect') and category is null and target is null)
);
drop index public.whatsapp_panel_command_pending;
create unique index whatsapp_panel_command_pending on public.whatsapp_panel_commands(action,coalesce(category,'')) where status in ('pending','processing');
grant insert (category,target) on public.whatsapp_panel_commands to authenticated;
-- Protect secondary tutor numbers from removal; no core-data writes or other privileges.
grant select (telefono_secundario) on public.gimnastas to acrostella_whatsapp_reader;
