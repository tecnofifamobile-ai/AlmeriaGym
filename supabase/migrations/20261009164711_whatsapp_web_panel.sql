-- Private, compressed mirror of the VM. No access to WhatsApp session keys.
create table public.whatsapp_panel (
  id text primary key check (id = 'principal'),
  owner_id uuid not null references auth.users(id),
  heartbeat timestamptz,
  status_gzip text,
  data_gzip text
);
alter table public.whatsapp_panel enable row level security;
revoke all on public.whatsapp_panel from public, anon, authenticated;
grant select on public.whatsapp_panel to authenticated;
create policy whatsapp_panel_owner on public.whatsapp_panel for select
  to authenticated using (owner_id = (select auth.uid()));
grant select, update (heartbeat,status_gzip,data_gzip) on public.whatsapp_panel to acrostella_whatsapp_reader;
create policy whatsapp_panel_worker_read on public.whatsapp_panel for select
  to acrostella_whatsapp_reader using (id = 'principal');
create policy whatsapp_panel_worker_update on public.whatsapp_panel for update
  to acrostella_whatsapp_reader using (id = 'principal') with check (id = 'principal');

create table public.whatsapp_panel_commands (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id),
  action text not null check (action in ('refresh','connect')),
  status text not null default 'pending' check (status in ('pending','processing','completed','error')),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  error text
);
create unique index whatsapp_panel_command_pending on public.whatsapp_panel_commands(action)
  where status in ('pending','processing');
create index whatsapp_panel_command_created on public.whatsapp_panel_commands(created_at);
alter table public.whatsapp_panel_commands enable row level security;
revoke all on public.whatsapp_panel_commands from public, anon, authenticated;
grant select, insert (requester_id,action) on public.whatsapp_panel_commands to authenticated;
create policy whatsapp_commands_owner_read on public.whatsapp_panel_commands for select
  to authenticated using (requester_id = (select auth.uid()) and exists
    (select 1 from public.whatsapp_panel where owner_id = (select auth.uid())));
create policy whatsapp_commands_owner_insert on public.whatsapp_panel_commands for insert
  to authenticated with check (requester_id = (select auth.uid()) and exists
    (select 1 from public.whatsapp_panel where owner_id = (select auth.uid())));
grant select, update (status,finished_at,error), delete on public.whatsapp_panel_commands to acrostella_whatsapp_reader;
create policy whatsapp_commands_worker_read on public.whatsapp_panel_commands for select
  to acrostella_whatsapp_reader using (true);
create policy whatsapp_commands_worker_update on public.whatsapp_panel_commands for update
  to acrostella_whatsapp_reader using (true) with check (true);
create policy whatsapp_commands_worker_cleanup on public.whatsapp_panel_commands for delete
  to acrostella_whatsapp_reader using (status in ('completed','error') and created_at < now()-interval '1 day');
