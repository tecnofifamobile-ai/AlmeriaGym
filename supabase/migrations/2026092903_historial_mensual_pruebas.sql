create table if not exists public.gimnastas_prueba_meses (
  gimnasta_id uuid not null references public.gimnastas(id) on delete cascade,
  mes date not null,
  created_at timestamptz not null default now(),
  primary key (gimnasta_id, mes),
  constraint gimnastas_prueba_meses_primer_dia check (mes = date_trunc('month', mes)::date)
);

alter table public.gimnastas_prueba_meses enable row level security;

drop policy if exists "auth_all_gimnastas_prueba_meses" on public.gimnastas_prueba_meses;
create policy "auth_all_gimnastas_prueba_meses"
  on public.gimnastas_prueba_meses
  for all
  to authenticated
  using (true)
  with check (true);

create or replace function public.registrar_mes_prueba_gimnasta()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.en_prueba or (tg_op = 'UPDATE' and old.en_prueba) then
    insert into public.gimnastas_prueba_meses (gimnasta_id, mes)
    values (
      new.id,
      date_trunc('month', timezone('Europe/Madrid', now()))::date
    )
    on conflict (gimnasta_id, mes) do nothing;
  end if;
  return new;
end;
$$;

revoke execute on function public.registrar_mes_prueba_gimnasta() from public, anon, authenticated;

drop trigger if exists registrar_mes_prueba_gimnasta on public.gimnastas;
create trigger registrar_mes_prueba_gimnasta
after insert or update of en_prueba on public.gimnastas
for each row execute function public.registrar_mes_prueba_gimnasta();

insert into public.gimnastas_prueba_meses (gimnasta_id, mes)
select
  id,
  date_trunc('month', timezone('Europe/Madrid', now()))::date
from public.gimnastas
where en_prueba = true
on conflict (gimnasta_id, mes) do nothing;
