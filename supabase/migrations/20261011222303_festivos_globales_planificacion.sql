-- Calendario compartido del club: desmarcar conserva la fecha y su historial.
create table public.festivos (
  fecha date primary key,
  nombre text not null default 'Festivo' check (char_length(nombre) between 1 and 80),
  activo boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.festivos enable row level security;
revoke all on public.festivos from public, anon, authenticated;
grant select, insert, update on public.festivos to authenticated;
grant all on public.festivos to service_role;
-- Todos los miembros del equipo comparten el calendario; no hay registro público.
-- Los usuarios anónimos y el lector de WhatsApp no tienen acceso.
create policy festivos_equipo on public.festivos for all to authenticated
  using ((select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false))
  with check ((select auth.uid()) is not null and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));
