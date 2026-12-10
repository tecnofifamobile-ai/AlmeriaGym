alter table public.grupo_gimnastas
  add column if not exists no_asiste_octubre_2026 boolean not null default false;

comment on column public.grupo_gimnastas.no_asiste_octubre_2026 is
  'Marca manual de la matrícula para el control de precios septiembre-octubre 2026; no afecta a asistencia.';
