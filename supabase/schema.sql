-- Planificador ACRO - Fase 0
-- Idempotente: puede ejecutarse varias veces sin errores.
-- Ejecutar en Supabase SQL Editor.

-- ===== ENUMS (seguros si ya existen) =====
do $$ begin
  create type genero as enum ('M', 'F');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type tipo_via as enum ('base', 'absoluto');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type rol_acro as enum ('portor', 'medio', 'agil');
exception when duplicate_object then null;
end $$;

-- ===== TEMPORADAS =====
create table if not exists temporadas (
  id text primary key,
  anio_competicion int not null,
  activa boolean not null default false
);

insert into temporadas (id, anio_competicion, activa)
values
  ('2025-26', 2026, false),
  ('2026-27', 2027, true)
on conflict (id) do update set
  anio_competicion = excluded.anio_competicion,
  activa = excluded.activa;

-- ===== TABLAS DE REFERENCIA =====
create table if not exists categorias (
  id text primary key,
  nombre text not null,
  via tipo_via not null,
  edad_min int not null,
  edad_max int,
  orden int not null
);

create table if not exists modalidades (
  id text primary key,
  nombre text not null,
  via tipo_via not null,
  codigo text not null,
  num_gimnastas int not null,
  genero_requerido genero,
  es_mixta boolean not null default false,
  orden int not null
);

-- ===== GIMNASTAS =====
create table if not exists gimnastas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  apellidos text not null,
  fecha_nacimiento date not null,
  genero genero not null,
  rol_preferido rol_acro,
  matricula_realizada boolean not null default false,
  telefono text,
  telefono_secundario text constraint gimnastas_telefono_secundario_formato check (
    telefono_secundario is null or (
      char_length(telefono_secundario) <= 20
      and telefono_secundario ~ '^\+?[0-9 ()-]+$'
      and char_length(regexp_replace(telefono_secundario, '[^0-9]', '', 'g')) between 7 and 15
    )
  ),
  dni_nie_pasaporte text,
  fecha_caducidad_documento date,
  en_prueba boolean not null default false,
  max_dias_prueba int not null default 2,
  activo boolean not null default true,
  fecha_inactivacion date,
  notas text,
  ruta_foto text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

-- ===== GRUPOS, MATRÍCULAS Y ASISTENCIAS =====
-- Declaraciones base que preceden a sus índices, funciones y políticas.
create table if not exists grupos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  sede text not null,
  entrenador text,
  telefono_contacto text,
  estado text default 'activo',
  padre_id uuid references grupos(id) on delete restrict,
  dias jsonb,
  horarios jsonb,
  fecha_inicio date,
  fecha_fin date,
  created_at timestamptz not null default now()
);

create table if not exists grupo_gimnastas (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references grupos(id) on delete restrict,
  gimnasta_id uuid not null references gimnastas(id) on delete restrict,
  hora_inicio time,
  hora_fin time,
  horarios jsonb,
  created_at timestamptz not null default now()
);

create table if not exists asistencias (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references grupos(id) on delete restrict,
  gimnasta_id uuid not null references gimnastas(id) on delete restrict,
  fecha date not null,
  estado text not null check (estado in ('presente', 'ausente', 'justificado')),
  observaciones text,
  created_at timestamptz not null default now(),
  unique (grupo_id, gimnasta_id, fecha)
);

alter table grupos enable row level security;
alter table grupo_gimnastas enable row level security;
alter table asistencias enable row level security;
create policy auth_all_grupos on grupos for all to authenticated using (true) with check (true);
create policy auth_all_grupo_gimnastas on grupo_gimnastas for all to authenticated using (true) with check (true);
create policy auth_all_asistencias on asistencias for all to authenticated using (true) with check (true);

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

-- ===== CONJUNTOS =====
create table if not exists conjuntos (
  id uuid primary key default gen_random_uuid(),
  numero integer generated always as identity unique,
  nombre text not null,
  temporada_id text not null references temporadas(id) default '2026-27',
  via tipo_via not null,
  categoria_id text not null references categorias(id),
  modalidad_id text not null references modalidades(id),
  valido boolean not null default false,
  errores_validacion jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ===== RELACIÓN GIMNASTAS <-> CONJUNTOS =====
create table if not exists conjuntos_gimnastas (
  conjunto_id uuid not null references conjuntos(id) on delete cascade,
  gimnasta_id uuid not null references gimnastas(id) on delete restrict,
  rol rol_acro,
  posicion int,
  primary key (conjunto_id, gimnasta_id)
);

-- ===== TARIFAS (Excel + PDF renombrados) =====
create table if not exists tarifas (
  id uuid primary key default gen_random_uuid(),
  conjunto_id uuid not null references conjuntos(id) on delete cascade,
  nombre_campeonato text not null,
  entrenador text not null,
  nombre_excel text not null,
  nombre_pdf text not null,
  ruta_excel text not null,
  ruta_pdf text not null,
  created_at timestamptz not null default now()
);

create index if not exists tarifas_conjunto_id_idx on tarifas(conjunto_id);

-- ===== COMPETICIONES (calendario de temporada) =====
create table if not exists competiciones (
  id uuid primary key default gen_random_uuid(),
  temporada_id text not null references temporadas(id) default '2026-27',
  nombre text not null,
  fecha_inicio date not null,
  fecha_fin date,
  nivel text not null check (nivel in ('base', 'absoluto', 'mixto')),
  es_pico_forma boolean not null default false,
  es_oficial boolean not null default false,
  notas text,
  organizador text,
  importancia text not null default 'media' check (importancia in ('baja', 'media', 'alta')),
  ruta_cartel text,
  suprimida boolean not null default false,
  google_event_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint competiciones_fecha_fin_valida check (fecha_fin is null or fecha_fin >= fecha_inicio)
);

create index if not exists competiciones_temporada_fecha_idx
  on competiciones (temporada_id, fecha_inicio);

-- ===== INTEGRACIÓN GOOGLE CALENDAR (OAuth — refresh token del club) =====
create table if not exists integracion_google_calendar (
  id text primary key default 'club',
  calendar_id text not null,
  refresh_token text not null,
  connected_email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Calendario oficial 2026-27 (seed idempotente)
insert into competiciones (
  id, temporada_id, nombre, fecha_inicio, fecha_fin, nivel, es_pico_forma, es_oficial
) values
(
  'a1000001-0001-4001-8001-000000000001',
  '2026-27',
  'Cto. de Andalucía Absoluto y Base',
  '2027-03-13', '2027-03-15', 'mixto', false, true
),
(
  'a1000001-0001-4001-8001-000000000002',
  '2026-27',
  'OPEN MADRID ACRO',
  '2027-03-28', '2027-03-29', 'mixto', false, true
),
(
  'a1000001-0001-4001-8001-000000000003',
  '2026-27',
  'XII TORNEO JICO',
  '2027-05-08', '2027-05-10', 'mixto', false, true
),
(
  'a1000001-0001-4001-8001-000000000004',
  '2026-27',
  'RFEG Campeonato de España Base y Absoluto',
  '2027-05-19', '2027-05-24', 'mixto', true, true
),
(
  'a1000001-0001-4001-8001-000000000005',
  '2026-27',
  'DIPUTACIÓN ALMERÍA 1º FASE ACRO',
  '2027-06-20', null, 'base', false, true
)
on conflict (id) do update set
  temporada_id = excluded.temporada_id,
  nombre = excluded.nombre,
  fecha_inicio = excluded.fecha_inicio,
  fecha_fin = excluded.fecha_fin,
  nivel = excluded.nivel,
  es_pico_forma = excluded.es_pico_forma,
  es_oficial = excluded.es_oficial,
  updated_at = now();

-- Columnas nuevas (idempotente en BD existente)
alter table competiciones add column if not exists organizador text;
alter table competiciones add column if not exists importancia text not null default 'media'
  check (importancia in ('baja', 'media', 'alta'));
alter table competiciones add column if not exists ruta_cartel text;
alter table competiciones add column if not exists suprimida boolean not null default false;

-- ===== LIBRETA: conjuntos participantes =====
create table if not exists competiciones_conjuntos (
  competicion_id uuid not null references competiciones(id) on delete cascade,
  conjunto_id uuid not null references conjuntos(id) on delete cascade,
  notas text,
  created_at timestamptz not null default now(),
  primary key (competicion_id, conjunto_id)
);

create index if not exists competiciones_conjuntos_conjunto_idx
  on competiciones_conjuntos (conjunto_id);

-- ===== LIBRETA: repositorio de documentos =====
create table if not exists competicion_documentos (
  id uuid primary key default gen_random_uuid(),
  competicion_id uuid not null references competiciones(id) on delete cascade,
  tipo text not null check (tipo in ('normativa', 'reglamento', 'programa_tecnico', 'circular', 'otro')),
  nombre text not null,
  ruta_archivo text not null,
  mime_type text,
  created_at timestamptz not null default now()
);

create index if not exists competicion_documentos_competicion_idx
  on competicion_documentos (competicion_id, created_at desc);

-- ===== SEED: CATEGORÍAS =====
insert into categorias (id, nombre, via, edad_min, edad_max, orden) values
('alevin',        'Alevín',        'absoluto', 7,  12,   1),
('infantil',      'Infantil',      'absoluto', 8,  13,   2),
('cadete',        'Cadete',        'absoluto', 8,  15,   3),
('juvenil',       'Juvenil',       'absoluto', 9,  16,   4),
('pre_junior',    'Pre-Júnior',    'absoluto', 10, 18,   5),
('junior',        'Júnior',        'absoluto', 11, 19,   6),
('senior',        'Sénior',        'absoluto', 12, null, 7),
('base_alevin',   'Base Alevín',   'base',     7,  13,   1),
('base_infantil', 'Base Infantil', 'base',     8,  14,   2),
('base_cadete',   'Base Cadete',   'base',     8,  16,   3),
('base_junior',   'Base Júnior',   'base',     10, 19,   4),
('base_senior',   'Base Sénior',   'base',     12, null, 5)
on conflict (id) do nothing;

-- ===== SEED: MODALIDADES =====
insert into modalidades (id, nombre, via, codigo, num_gimnastas, genero_requerido, es_mixta, orden) values
('abs_pareja_masculina', 'Pareja Masculina',        'absoluto', 'MP', 2, 'M',  false, 1),
('abs_pareja_femenina',  'Pareja Femenina',         'absoluto', 'WP', 2, 'F',  false, 2),
('abs_pareja_mixta',     'Pareja Mixta',            'absoluto', 'MX', 2, null, true,  3),
('abs_trio',             'Trío (Grupo Femenino)',   'absoluto', 'WG', 3, 'F',  false, 4),
('abs_cuarteto',         'Cuarteto (Grupo Masculino)', 'absoluto', 'MG', 4, 'M', false, 5),
('base_pareja',          'Pareja',                  'base',     'P',  2, null, false, 1),
('base_trio',            'Trío',                    'base',     'T',  3, null, false, 2),
('base_cuarteto',        'Cuarteto',                'base',     'C',  4, null, false, 3)
on conflict (id) do nothing;

-- ===== RLS =====
alter table gimnastas           enable row level security;
alter table conjuntos           enable row level security;
alter table conjuntos_gimnastas enable row level security;
alter table tarifas             enable row level security;
alter table competiciones       enable row level security;
alter table competiciones_conjuntos enable row level security;
alter table competicion_documentos  enable row level security;
alter table integracion_google_calendar enable row level security;
alter table categorias          enable row level security;
alter table modalidades         enable row level security;
alter table temporadas          enable row level security;

-- Políticas (drop + create para idempotencia)
drop policy if exists "auth_all_gimnastas"           on gimnastas;
drop policy if exists "auth_all_conjuntos"           on conjuntos;
drop policy if exists "auth_all_conjuntos_gimnastas" on conjuntos_gimnastas;
drop policy if exists "auth_all_tarifas"             on tarifas;
drop policy if exists "auth_all_competiciones"       on competiciones;
drop policy if exists "auth_all_integracion_google" on integracion_google_calendar;
drop policy if exists "auth_read_categorias"         on categorias;
drop policy if exists "auth_read_modalidades"        on modalidades;
drop policy if exists "auth_read_temporadas"         on temporadas;

create policy "auth_all_gimnastas"           on gimnastas           for all    to authenticated using (true) with check (true);
create policy "auth_all_conjuntos"           on conjuntos           for all    to authenticated using (true) with check (true);
create policy "auth_all_conjuntos_gimnastas" on conjuntos_gimnastas for all    to authenticated using (true) with check (true);
create policy "auth_all_tarifas"             on tarifas             for all    to authenticated using (true) with check (true);
create policy "auth_all_competiciones"       on competiciones       for all    to authenticated using (true) with check (true);
create policy "auth_all_comp_conjuntos"      on competiciones_conjuntos for all to authenticated using (true) with check (true);
create policy "auth_all_comp_documentos"     on competicion_documentos  for all to authenticated using (true) with check (true);
create policy "auth_all_integracion_google"  on integracion_google_calendar for all to authenticated using (true) with check (true);
create policy "auth_read_categorias"         on categorias          for select to authenticated using (true);
create policy "auth_read_modalidades"        on modalidades         for select to authenticated using (true);
create policy "auth_read_temporadas"         on temporadas          for select to authenticated using (true);

-- ===== STORAGE: bucket tarifas =====
-- Ejecutar en Supabase SQL Editor si el bucket no existe aún.
insert into storage.buckets (id, name, public)
values ('tarifas', 'tarifas', false)
on conflict (id) do nothing;

drop policy if exists "auth_tarifas_insert" on storage.objects;
drop policy if exists "auth_tarifas_select" on storage.objects;
drop policy if exists "auth_tarifas_delete" on storage.objects;

create policy "auth_tarifas_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tarifas');

create policy "auth_tarifas_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'tarifas');

create policy "auth_tarifas_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'tarifas');

-- ===== STORAGE: bucket gimnastas (fotos de perfil) =====
insert into storage.buckets (id, name, public)
values ('gimnastas', 'gimnastas', false)
on conflict (id) do nothing;

drop policy if exists "auth_gimnastas_insert" on storage.objects;
drop policy if exists "auth_gimnastas_select" on storage.objects;
drop policy if exists "auth_gimnastas_update" on storage.objects;
drop policy if exists "auth_gimnastas_delete" on storage.objects;

create policy "auth_gimnastas_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'gimnastas');

create policy "auth_gimnastas_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'gimnastas');

create policy "auth_gimnastas_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'gimnastas');

create policy "auth_gimnastas_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'gimnastas');

-- ===== STORAGE: bucket carteles de competiciones =====
insert into storage.buckets (id, name, public)
values ('competiciones-carteles', 'competiciones-carteles', false)
on conflict (id) do nothing;

drop policy if exists "auth_competiciones_carteles_insert" on storage.objects;
drop policy if exists "auth_competiciones_carteles_select" on storage.objects;
drop policy if exists "auth_competiciones_carteles_update" on storage.objects;
drop policy if exists "auth_competiciones_carteles_delete" on storage.objects;

create policy "auth_competiciones_carteles_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'competiciones-carteles');

create policy "auth_competiciones_carteles_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'competiciones-carteles');

create policy "auth_competiciones_carteles_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'competiciones-carteles');

create policy "auth_competiciones_carteles_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'competiciones-carteles');

-- ===== STORAGE: bucket documentos de competiciones =====
insert into storage.buckets (id, name, public)
values ('competiciones-documentos', 'competiciones-documentos', false)
on conflict (id) do nothing;

drop policy if exists "auth_competiciones_docs_insert" on storage.objects;
drop policy if exists "auth_competiciones_docs_select" on storage.objects;
drop policy if exists "auth_competiciones_docs_update" on storage.objects;
drop policy if exists "auth_competiciones_docs_delete" on storage.objects;

create policy "auth_competiciones_docs_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'competiciones-documentos');

create policy "auth_competiciones_docs_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'competiciones-documentos');

create policy "auth_competiciones_docs_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'competiciones-documentos');

create policy "auth_competiciones_docs_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'competiciones-documentos');

-- ===== ANÁLISIS DE ELEMENTOS (Gemini) =====
do $$ begin
  create type tipo_analisis_elemento as enum ('equilibrio', 'dinamico');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type estado_analisis as enum ('pendiente', 'procesando', 'completado', 'error');
exception when duplicate_object then null;
end $$;

create table if not exists analisis (
  id uuid primary key default gen_random_uuid(),
  tipo_elemento tipo_analisis_elemento not null,
  modalidad_id text not null references modalidades(id),
  categoria_id text references categorias(id),
  notas_entrenador text,
  ruta_video text,
  tamano_video_bytes bigint,
  duracion_video_seg numeric(8,2),
  estado estado_analisis not null default 'pendiente',
  error_mensaje text,
  modelo_gemini text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists analisis_estado_idx on analisis (estado, created_at desc);
create index if not exists analisis_created_idx on analisis (created_at desc);

create table if not exists analisis_gimnastas (
  analisis_id uuid not null references analisis(id) on delete cascade,
  gimnasta_id uuid not null references gimnastas(id) on delete restrict,
  rol rol_acro,
  orden int not null default 0,
  primary key (analisis_id, gimnasta_id)
);

create table if not exists analisis_resultados (
  id uuid primary key default gen_random_uuid(),
  analisis_id uuid not null unique references analisis(id) on delete cascade,
  resultado jsonb not null,
  created_at timestamptz not null default now()
);

alter table analisis           enable row level security;
alter table analisis_gimnastas enable row level security;
alter table analisis_resultados enable row level security;

drop policy if exists "auth_all_analisis"            on analisis;
drop policy if exists "auth_all_analisis_gimnastas"  on analisis_gimnastas;
drop policy if exists "auth_all_analisis_resultados" on analisis_resultados;

create policy "auth_all_analisis"            on analisis            for all to authenticated using (true) with check (true);
create policy "auth_all_analisis_gimnastas"  on analisis_gimnastas  for all to authenticated using (true) with check (true);
create policy "auth_all_analisis_resultados" on analisis_resultados for all to authenticated using (true) with check (true);

-- ===== STORAGE: bucket vídeos de análisis =====
insert into storage.buckets (id, name, public, file_size_limit)
values ('videos-analisis', 'videos-analisis', false, 104857600)
on conflict (id) do update set file_size_limit = excluded.file_size_limit;

drop policy if exists "auth_videos_analisis_insert" on storage.objects;
drop policy if exists "auth_videos_analisis_select" on storage.objects;
drop policy if exists "auth_videos_analisis_delete" on storage.objects;

create policy "auth_videos_analisis_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'videos-analisis');

create policy "auth_videos_analisis_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'videos-analisis');

create policy "auth_videos_analisis_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'videos-analisis');

-- ===== PROTECCIÓN DEL HISTORIAL DE GRUPOS Y ASISTENCIA =====
-- Los grupos padre son contenedores y los subgrupos conservan la matrícula y
-- la asistencia. Estas restricciones evitan duplicados y borrados en cascada.
alter table if exists public.grupo_gimnastas
  add column if not exists no_asiste_octubre_2026 boolean not null default false;

do $$
begin
  if to_regclass('public.grupos') is null
    or to_regclass('public.grupo_gimnastas') is null
    or to_regclass('public.asistencias') is null then
    return;
  end if;

  alter table public.grupo_gimnastas alter column grupo_id set not null;
  alter table public.grupo_gimnastas alter column gimnasta_id set not null;
  alter table public.asistencias alter column grupo_id set not null;
  alter table public.asistencias alter column gimnasta_id set not null;

  alter table public.grupos drop constraint if exists grupos_padre_id_fkey;
  alter table public.grupos
    add constraint grupos_padre_id_fkey
    foreign key (padre_id) references public.grupos(id) on delete restrict;

  alter table public.grupo_gimnastas drop constraint if exists grupo_gimnastas_grupo_id_fkey;
  alter table public.grupo_gimnastas
    add constraint grupo_gimnastas_grupo_id_fkey
    foreign key (grupo_id) references public.grupos(id) on delete restrict;

  alter table public.asistencias drop constraint if exists asistencias_grupo_id_fkey;
  alter table public.asistencias
    add constraint asistencias_grupo_id_fkey
    foreign key (grupo_id) references public.grupos(id) on delete restrict;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.grupo_gimnastas'::regclass
      and conname = 'grupo_gimnastas_grupo_gimnasta_key'
  ) then
    alter table public.grupo_gimnastas
      add constraint grupo_gimnastas_grupo_gimnasta_key unique (grupo_id, gimnasta_id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.grupos'::regclass
      and conname = 'grupos_padre_distinto_check'
  ) then
    alter table public.grupos
      add constraint grupos_padre_distinto_check check (padre_id is distinct from id);
  end if;

  create index if not exists grupos_padre_id_idx on public.grupos (padre_id);
  create index if not exists asistencias_grupo_fecha_idx on public.asistencias (grupo_id, fecha);
end $$;

create index if not exists gimnastas_activo_apellidos_nombre_idx
  on public.gimnastas (activo, apellidos, nombre);
create index if not exists grupo_gimnastas_gimnasta_id_idx
  on public.grupo_gimnastas (gimnasta_id);
create index if not exists grupos_estado_padre_id_idx
  on public.grupos (estado, padre_id);
create index if not exists asistencias_gimnasta_estado_idx
  on public.asistencias (gimnasta_id, estado);

create or replace function public.contar_asistencias_presentes(
  p_gimnasta_ids uuid[]
)
returns table (gimnasta_id uuid, total bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select a.gimnasta_id, count(*)::bigint as total
  from public.asistencias a
  where a.estado = 'presente'
    and a.gimnasta_id = any(p_gimnasta_ids)
  group by a.gimnasta_id;
$$;

revoke all on function public.contar_asistencias_presentes(uuid[])
  from public, anon, authenticated;
grant execute on function public.contar_asistencias_presentes(uuid[])
  to service_role;

create index if not exists analisis_categoria_id_idx
  on public.analisis (categoria_id);
create index if not exists analisis_modalidad_id_idx
  on public.analisis (modalidad_id);
create index if not exists analisis_gimnastas_gimnasta_id_idx
  on public.analisis_gimnastas (gimnasta_id);
create index if not exists conjuntos_categoria_id_idx
  on public.conjuntos (categoria_id);
create index if not exists conjuntos_modalidad_id_idx
  on public.conjuntos (modalidad_id);
create index if not exists conjuntos_temporada_id_idx
  on public.conjuntos (temporada_id);
create index if not exists conjuntos_gimnastas_gimnasta_id_idx
  on public.conjuntos_gimnastas (gimnasta_id);

-- Observaciones mensuales y cambios efectivos de horario (2026-10-05).
alter table public.grupo_gimnastas
  add column observaciones_cobro jsonb not null default '{}'::jsonb;

create table public.cambios_horario_grupo (
  id uuid primary key default gen_random_uuid(),
  asignacion_id uuid references public.grupo_gimnastas(id) on delete set null,
  gimnasta_id uuid not null references public.gimnastas(id),
  grupo_origen_id uuid not null references public.grupos(id),
  grupo_destino_id uuid not null references public.grupos(id),
  grupo_origen_nombre text not null,
  grupo_destino_nombre text not null,
  nombre text not null,
  apellidos text not null,
  fecha_inicio date not null,
  horario_anterior jsonb not null,
  horario_nuevo jsonb not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','aplicado','cancelado','bloqueado')),
  ultimo_error text,
  created_at timestamptz not null default now(),
  aplicado_at timestamptz
);
create unique index cambios_horario_un_pendiente on public.cambios_horario_grupo(asignacion_id)
  where estado in ('pendiente','bloqueado');
create index cambios_horario_por_fecha on public.cambios_horario_grupo(fecha_inicio) where estado = 'pendiente';
alter table public.cambios_horario_grupo enable row level security;
-- Aplicación interna: las matrículas existentes son compartidas por los usuarios autenticados.
create policy auth_all_cambios_horario on public.cambios_horario_grupo
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.cambios_horario_grupo to authenticated;
grant all on public.cambios_horario_grupo to service_role;

create function public.guardar_edicion_asignacion(
  p_id uuid, p_grupo uuid, p_no_asiste boolean, p_mes date, p_observacion text,
  p_fecha date default null, p_destino uuid default null, p_horarios jsonb default null
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  matricula public.grupo_gimnastas%rowtype;
  origen public.grupos%rowtype;
  destino public.grupos%rowtype;
  perfil public.gimnastas%rowtype;
  anterior jsonb;
  dia text;
  tramo jsonb;
begin
  if auth.uid() is null and current_user <> 'service_role' then raise exception 'Inicia sesión para editar la matrícula'; end if;
  perform pg_advisory_xact_lock(hashtext('acrostella_cambios_horario'));
  select * into matricula from public.grupo_gimnastas where id=p_id and grupo_id=p_grupo for update;
  if not found then raise exception 'La matrícula ha cambiado. Actualiza la página'; end if;
  if p_mes is null or extract(day from p_mes) <> 1 or char_length(coalesce(p_observacion,'')) > 8000 then
    raise exception 'Revisa el mes y la observación (máximo 8000 caracteres)';
  end if;
  select * into origen from public.grupos where id=p_grupo;
  select * into perfil from public.gimnastas where id=matricula.gimnasta_id;
  if p_fecha is not null then
    select * into destino from public.grupos where id=p_destino and estado <> 'archivado';
    if not found or exists(select 1 from public.grupos where padre_id=p_destino and estado <> 'archivado') then
      raise exception 'Selecciona un grupo de entrenamiento activo';
    end if;
    if p_fecha < coalesce(origen.fecha_inicio,'2026-09-01'::date)
      or p_fecha < coalesce(destino.fecha_inicio,'2026-09-01'::date)
      or p_fecha > coalesce(destino.fecha_fin,'2027-06-30'::date) then
      raise exception 'La fecha está fuera del periodo de los grupos';
    end if;
    if jsonb_typeof(p_horarios) <> 'object' or p_horarios is null or p_horarios='{}'::jsonb then
      raise exception 'Selecciona los días y las horas del nuevo horario';
    end if;
    for dia, tramo in select key,value from jsonb_each(p_horarios) loop
      if dia not in ('Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo')
        or coalesce(tramo->>'hora_inicio','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or coalesce(tramo->>'hora_fin','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or (tramo->>'hora_fin') <= (tramo->>'hora_inicio')
        or ((coalesce(jsonb_array_length(destino.dias),0)>0 or coalesce(destino.horarios,'{}'::jsonb)<>'{}'::jsonb)
          and not (coalesce(destino.dias,'[]'::jsonb) ? dia) and not (coalesce(destino.horarios,'{}'::jsonb) ? dia)) then
        raise exception 'Revisa los días y las horas del nuevo horario';
      end if;
    end loop;
    if exists(select 1 from public.grupo_gimnastas m join public.grupos g on g.id=m.grupo_id
      where m.gimnasta_id=matricula.gimnasta_id and m.id<>p_id and g.estado<>'archivado'
        and (g.id=p_destino or (destino.padre_id is not null and g.padre_id=destino.padre_id))) then
      raise exception 'El gimnasta ya pertenece a otro grupo de esa categoría';
    end if;
    if exists(select 1 from public.cambios_horario_grupo where asignacion_id=p_id and estado='aplicado' and fecha_inicio>p_fecha) then
      raise exception 'La fecha no puede ser anterior a un cambio ya aplicado';
    end if;
    anterior := coalesce(nullif(matricula.horarios,'{}'::jsonb),origen.horarios,'{}'::jsonb);
    if (matricula.horarios is null or matricula.horarios='{}'::jsonb) and matricula.hora_inicio is not null and matricula.hora_fin is not null then
      select coalesce(jsonb_object_agg(d,jsonb_build_object('hora_inicio',left(matricula.hora_inicio::text,5),'hora_fin',left(matricula.hora_fin::text,5))),'{}'::jsonb)
        into anterior from jsonb_array_elements_text(origen.dias) d;
    end if;
  end if;
  update public.grupo_gimnastas set no_asiste_octubre_2026=p_no_asiste,
    observaciones_cobro=case when btrim(coalesce(p_observacion,''))='' then observaciones_cobro-to_char(p_mes,'YYYY-MM')
      else jsonb_set(observaciones_cobro,array[to_char(p_mes,'YYYY-MM')],to_jsonb(btrim(p_observacion)),true) end
    where id=p_id;
  update public.cambios_horario_grupo set estado='cancelado' where asignacion_id=p_id and estado in ('pendiente','bloqueado');
  if p_fecha is not null then
    insert into public.cambios_horario_grupo(asignacion_id,gimnasta_id,grupo_origen_id,grupo_destino_id,
      grupo_origen_nombre,grupo_destino_nombre,nombre,apellidos,fecha_inicio,horario_anterior,horario_nuevo)
    values(p_id,matricula.gimnasta_id,p_grupo,p_destino,origen.nombre,destino.nombre,coalesce(perfil.nombre,''),coalesce(perfil.apellidos,''),p_fecha,anterior,p_horarios);
  end if;
  perform public.aplicar_cambios_horario();
end $$;
revoke all on function public.guardar_edicion_asignacion(uuid,uuid,boolean,date,text,date,uuid,jsonb) from public, anon;
grant execute on function public.guardar_edicion_asignacion(uuid,uuid,boolean,date,text,date,uuid,jsonb) to authenticated, service_role;

create function public.aplicar_cambios_horario() returns integer
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  cambio public.cambios_horario_grupo%rowtype;
  destino public.grupos%rowtype;
  aplicados integer := 0;
begin
  if auth.uid() is null and current_user <> 'service_role' then raise exception 'Inicia sesión'; end if;
  perform pg_advisory_xact_lock(hashtext('acrostella_cambios_horario'));
  for cambio in select * from public.cambios_horario_grupo
    where estado='pendiente' and fecha_inicio <= (current_timestamp at time zone 'Europe/Madrid')::date
    order by fecha_inicio,created_at for update loop
    if cambio.asignacion_id is null or not exists(select 1 from public.grupo_gimnastas where id=cambio.asignacion_id and grupo_id=cambio.grupo_origen_id) then
      update public.cambios_horario_grupo set estado='cancelado',ultimo_error='La matrícula de origen ya no existe' where id=cambio.id;
      continue;
    end if;
    select * into destino from public.grupos where id=cambio.grupo_destino_id;
    if destino.estado='archivado' or exists(select 1 from public.grupos where padre_id=destino.id and estado<>'archivado')
      or exists(select 1 from public.grupo_gimnastas m join public.grupos g on g.id=m.grupo_id
        where m.gimnasta_id=cambio.gimnasta_id and m.id<>cambio.asignacion_id and g.estado<>'archivado'
          and (g.id=destino.id or (destino.padre_id is not null and g.padre_id=destino.padre_id))) then
      update public.cambios_horario_grupo set estado='bloqueado',ultimo_error='El destino ya no está disponible o existe otra matrícula en esa categoría' where id=cambio.id;
      continue;
    end if;
    update public.grupo_gimnastas set grupo_id=cambio.grupo_destino_id,horarios=cambio.horario_nuevo,hora_inicio=null,hora_fin=null where id=cambio.asignacion_id;
    update public.cambios_horario_grupo set estado='aplicado',aplicado_at=now(),ultimo_error=null where id=cambio.id;
    aplicados := aplicados+1;
  end loop;
  return aplicados;
end $$;
revoke all on function public.aplicar_cambios_horario() from public, anon;
grant execute on function public.aplicar_cambios_horario() to authenticated, service_role;

-- Persistent IPv6 worker: only the roster columns, no documents or mutations.
-- Password is provisioned separately; never commit credentials.
create role acrostella_whatsapp_reader login noinherit nosuperuser nocreatedb
  nocreaterole noreplication nobypassrls connection limit 2;
alter role acrostella_whatsapp_reader set default_transaction_read_only = on;
alter role acrostella_whatsapp_reader set statement_timeout = '10s';
grant connect on database postgres to acrostella_whatsapp_reader;
grant usage on schema public to acrostella_whatsapp_reader;
grant select (id,nombre,padre_id,estado,fecha_inicio,fecha_fin,dias,horarios)
  on public.grupos to acrostella_whatsapp_reader;
grant select (grupo_id,gimnasta_id,hora_inicio,hora_fin,horarios)
  on public.grupo_gimnastas to acrostella_whatsapp_reader;
grant select (id,telefono,activo) on public.gimnastas to acrostella_whatsapp_reader;
create policy whatsapp_reader_grupos on public.grupos for select
  to acrostella_whatsapp_reader using (true);
create policy whatsapp_reader_matriculas on public.grupo_gimnastas for select
  to acrostella_whatsapp_reader using (true);
create policy whatsapp_reader_telefonos on public.gimnastas for select
  to acrostella_whatsapp_reader using (true);

-- Minimal profile metadata for the private VM. No documents, Storage or write grants.
grant select (nombre,apellidos,ruta_foto,telefono_secundario) on public.gimnastas to acrostella_whatsapp_reader;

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
  action text not null check (action in ('refresh','connect','verify')),
  category text,
  target text,
  status text not null default 'pending' check (status in ('pending','processing','completed','error')),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  error text,
  constraint whatsapp_panel_commands_verify_check check (
    (action='verify' and category is not null and category in ('escuela-mj','escuela-lx','escuela-v','temporada') and target is not null and target ~ '^[0-9-]+@g[.]us$')
    or (action in ('refresh','connect') and category is null and target is null)
  )
);
create unique index whatsapp_panel_command_pending on public.whatsapp_panel_commands(action,coalesce(category,''))
  where status in ('pending','processing');
create index whatsapp_panel_command_created on public.whatsapp_panel_commands(created_at);
alter table public.whatsapp_panel_commands enable row level security;
revoke all on public.whatsapp_panel_commands from public, anon, authenticated;
grant select, insert (requester_id,action,category,target) on public.whatsapp_panel_commands to authenticated;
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

-- Festivos globales de planificación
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

-- Revisión previa de WhatsApp (whatsapp_review_before_apply).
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

-- Bajas expresas y notificación de propuestas: whatsapp_explicit_departures.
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

-- Expediente del alumno (migración 20261024150641)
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


-- Control de modificaciones: 20261027211340
create schema if not exists acrostella_controles;
revoke all on schema acrostella_controles from public,anon;
grant usage on schema acrostella_controles to authenticated;

create table public.controles_modificaciones (
 id uuid primary key default gen_random_uuid(),
 grupo_id uuid not null references public.grupos(id) on delete restrict,
 base_id uuid references public.controles_modificaciones(id) on delete restrict,
 tipo text not null check(tipo in ('base','modificaciones')),
 estado text not null check(estado in ('borrador','aplicado')),
 referencia text not null check(char_length(btrim(referencia)) between 1 and 120),
 datos jsonb not null check(jsonb_typeof(datos)='object' and datos->>'version'='1' and jsonb_typeof(datos->'filas')='array'),
 creado_por uuid not null,
 created_at timestamptz not null default now(),
 aplicado_at timestamptz,
 aplicado_por uuid,
 check ((estado='aplicado') = (aplicado_at is not null and aplicado_por is not null)),
 check ((tipo='base') = (base_id is null))
);
create index controles_grupo_fecha on public.controles_modificaciones(grupo_id,created_at desc,id desc);
create unique index controles_una_base on public.controles_modificaciones(grupo_id) where tipo='base';
alter table public.controles_modificaciones enable row level security;
revoke all on public.controles_modificaciones from public,anon,authenticated,acrostella_whatsapp_reader;
grant select on public.controles_modificaciones to authenticated;
create policy equipo_lee_controles on public.controles_modificaciones for select to authenticated
 using((select auth.uid()) is not null and coalesce((select auth.jwt()->>'is_anonymous'),'false')<>'true');

-- Las instantáneas son inmutables; la confirmación avanza la cadena bajo un bloqueo por categoría.
create function acrostella_controles.guardar(p_grupo uuid,p_base uuid,p_referencia text,p_datos jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); ultimo uuid; nuevo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 if not exists(select 1 from public.grupos where id=p_grupo) or p_datos->'grupo'->>'id' is distinct from p_grupo::text
  or p_datos->>'version' is distinct from '1' or jsonb_typeof(p_datos->'filas') is distinct from 'array'
  or jsonb_array_length(p_datos->'filas')>1000 or octet_length(p_datos::text)>2000000
  or p_referencia is null or char_length(btrim(p_referencia)) not between 1 and 120 then raise exception 'Revisa los datos del control.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||p_grupo::text));
 select id into ultimo from public.controles_modificaciones where grupo_id=p_grupo and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if p_base is distinct from ultimo then raise exception 'La referencia ha cambiado. Actualiza la página y prepara el control de nuevo.'; end if;
 insert into public.controles_modificaciones(grupo_id,base_id,tipo,estado,referencia,datos,creado_por,aplicado_at,aplicado_por)
 values(p_grupo,p_base,case when p_base is null then 'base' else 'modificaciones' end,
  case when p_base is null then 'aplicado' else 'borrador' end,btrim(p_referencia),p_datos,usuario,
  case when p_base is null then clock_timestamp() end,case when p_base is null then usuario end) returning id into nuevo;
 return nuevo;
end $$;
create function acrostella_controles.confirmar(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); control public.controles_modificaciones%rowtype; ultimo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 select * into control from public.controles_modificaciones where id=p_id;
 if not found then raise exception 'El control no existe.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||control.grupo_id::text));
 select * into control from public.controles_modificaciones where id=p_id for update;
 if control.estado='aplicado' then return; end if;
 select id into ultimo from public.controles_modificaciones where grupo_id=control.grupo_id and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if control.base_id is distinct from ultimo then raise exception 'Ya hay un control posterior aplicado. Prepara uno nuevo desde la referencia actual.'; end if;
 update public.controles_modificaciones set estado='aplicado',aplicado_at=clock_timestamp(),aplicado_por=usuario where id=p_id;
end $$;
revoke all on function acrostella_controles.guardar(uuid,uuid,text,jsonb),acrostella_controles.confirmar(uuid) from public,anon;
grant execute on function acrostella_controles.guardar(uuid,uuid,text,jsonb),acrostella_controles.confirmar(uuid) to authenticated;
create function public.guardar_control_modificaciones(p_grupo uuid,p_base uuid,p_referencia text,p_datos jsonb)
returns uuid language sql security invoker set search_path='' as $$select acrostella_controles.guardar(p_grupo,p_base,p_referencia,p_datos)$$;
create function public.confirmar_control_modificaciones(p_id uuid) returns void
language sql security invoker set search_path='' as $$select acrostella_controles.confirmar(p_id)$$;
revoke all on function public.guardar_control_modificaciones(uuid,uuid,text,jsonb),public.confirmar_control_modificaciones(uuid) from public,anon;
grant execute on function public.guardar_control_modificaciones(uuid,uuid,text,jsonb),public.confirmar_control_modificaciones(uuid) to authenticated;

-- Evidencias anexas: no reescribir la referencia aplicada ni recrear fichas eliminadas.
create table public.control_modificaciones_antecedentes (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupos(id) on delete restrict,
  referencia_id uuid references public.controles_modificaciones(id) on delete restrict,
  gimnasta_id uuid,
  motivo text not null check (motivo in ('documento','eliminacion')),
  constatada_hasta date not null,
  fecha_baja date,
  fuente text not null check (length(btrim(fuente)) > 0),
  datos jsonb not null check (jsonb_typeof(datos)='object'),
  evidencia jsonb not null default '{}'::jsonb check (jsonb_typeof(evidencia)='object'),
  created_at timestamptz not null default now(),
  creado_por uuid default auth.uid()
);
create index antecedentes_referencia_fecha on public.control_modificaciones_antecedentes(referencia_id,constatada_hasta);
alter table public.control_modificaciones_antecedentes enable row level security;
revoke all on public.control_modificaciones_antecedentes from public,anon,authenticated,acrostella_whatsapp_reader;
grant select on public.control_modificaciones_antecedentes to authenticated;
create policy equipo_lee_antecedentes on public.control_modificaciones_antecedentes for select to authenticated
using ((select auth.uid()) is not null and coalesce((select auth.jwt()->>'is_anonymous'),'false')<>'true');

-- Guardar identidad y matrículas ANTES de que actúen las cascadas de una eliminación.
-- Sin FK a gimnastas: este registro debe sobrevivir precisamente a su borrado.
create function acrostella_controles.archivar_baja()
returns trigger language plpgsql security definer set search_path='' as $$
declare categoria record; referencia public.controles_modificaciones%rowtype; anterior jsonb;
begin
  for categoria in
    with recursive ascendencia as (
      select g.id,g.padre_id,array[g.id] camino from public.grupo_gimnastas m
      join public.grupos g on g.id=m.grupo_id where m.gimnasta_id=old.id
      union all
      select g.id,g.padre_id,a.camino||g.id from public.grupos g
      join ascendencia a on a.padre_id=g.id where not(g.id=any(a.camino)) and cardinality(a.camino)<16
    ) select distinct id from ascendencia where padre_id is null
  loop
    select * into referencia from public.controles_modificaciones
      where grupo_id=categoria.id and estado='aplicado' order by aplicado_at desc,id desc limit 1;
    select f into anterior from jsonb_array_elements(coalesce(referencia.datos->'filas','[]'::jsonb)) f
      where f->>'id'=old.id::text limit 1;
    insert into public.control_modificaciones_antecedentes
      (grupo_id,referencia_id,gimnasta_id,motivo,constatada_hasta,fuente,datos,evidencia)
    values (categoria.id,referencia.id,old.id,'eliminacion',(current_timestamp at time zone 'Europe/Madrid')::date,
      'Eliminación de ficha registrada en AcroStella',
      jsonb_build_object('situacion',anterior,'perfil',jsonb_build_object('id',old.id,'nombre',old.nombre,
        'apellidos',old.apellidos,'telefono',old.telefono,'activo',old.activo,'en_prueba',old.en_prueba,'created_at',old.created_at),
        'matriculas',coalesce((select jsonb_agg(to_jsonb(m)||jsonb_build_object('grupo',to_jsonb(g)))
          from public.grupo_gimnastas m join public.grupos g on g.id=m.grupo_id where m.gimnasta_id=old.id),'[]'::jsonb)),
      jsonb_build_object('eliminado_at',current_timestamp,'fecha_salida_exacta',false));
  end loop;
  return old;
end $$;
revoke all on function acrostella_controles.archivar_baja() from public,anon,authenticated;
create trigger conservar_antecedentes_baja before delete on public.gimnastas
  for each row execute function acrostella_controles.archivar_baja();


-- Conservar también una ficha retirada previamente de todos sus grupos.
alter table public.control_modificaciones_antecedentes alter column grupo_id drop not null;
create or replace function acrostella_controles.archivar_baja()
returns trigger language plpgsql security definer set search_path='' as $$
declare categoria uuid; categorias uuid[]; referencia public.controles_modificaciones%rowtype; anterior jsonb;
begin
  with recursive ascendencia as (
    select g.id,g.padre_id,array[g.id] camino from public.grupo_gimnastas m
    join public.grupos g on g.id=m.grupo_id where m.gimnasta_id=old.id
    union all
    select g.id,g.padre_id,a.camino||g.id from public.grupos g
    join ascendencia a on a.padre_id=g.id where not(g.id=any(a.camino)) and cardinality(a.camino)<16
  ), destinos as (
    select id from ascendencia where padre_id is null
    union
    select c.grupo_id from public.controles_modificaciones c
    cross join lateral jsonb_array_elements(c.datos->'filas') f
    where c.estado='aplicado' and f->>'id'=old.id::text
  ) select array_agg(id) into categorias from destinos;
  if categorias is null then categorias:=array[null::uuid]; end if;
  foreach categoria in array categorias loop
    select * into referencia from public.controles_modificaciones
      where grupo_id=categoria and estado='aplicado' order by aplicado_at desc,id desc limit 1;
    select f into anterior from jsonb_array_elements(coalesce(referencia.datos->'filas','[]'::jsonb)) f
      where f->>'id'=old.id::text limit 1;
    insert into public.control_modificaciones_antecedentes
      (grupo_id,referencia_id,gimnasta_id,motivo,constatada_hasta,fuente,datos,evidencia)
    values (categoria,referencia.id,old.id,'eliminacion',(current_timestamp at time zone 'Europe/Madrid')::date,
      'Eliminación de ficha registrada en AcroStella',
      jsonb_build_object('situacion',anterior,'perfil',jsonb_build_object('id',old.id,'nombre',old.nombre,
        'apellidos',old.apellidos,'telefono',old.telefono,'activo',old.activo,'en_prueba',old.en_prueba,'created_at',old.created_at),
        'matriculas',coalesce((select jsonb_agg(to_jsonb(m)||jsonb_build_object('grupo',to_jsonb(g)))
          from public.grupo_gimnastas m join public.grupos g on g.id=m.grupo_id where m.gimnasta_id=old.id),'[]'::jsonb)),
      jsonb_build_object('eliminado_at',current_timestamp,'fecha_salida_exacta',false));
  end loop;
  return old;
end $$;
revoke all on function acrostella_controles.archivar_baja() from public,anon,authenticated;


-- Los borradores incompletos no deben poder avanzar la referencia desde un cliente antiguo.
create or replace function acrostella_controles.confirmar(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); control public.controles_modificaciones%rowtype; ultimo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then
  raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 select * into control from public.controles_modificaciones where id=p_id;
 if not found then raise exception 'El control no existe.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||control.grupo_id::text));
 select * into control from public.controles_modificaciones where id=p_id for update;
 if control.estado='aplicado' then return; end if;
 if control.datos->>'revisionBajas' is distinct from '1' then
  raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 select id into ultimo from public.controles_modificaciones where grupo_id=control.grupo_id and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if control.base_id is distinct from ultimo then raise exception 'Ya hay un control posterior aplicado. Prepara uno nuevo desde la referencia actual.'; end if;
 if exists (
  select 1 from public.control_modificaciones_antecedentes a
  where a.referencia_id=control.base_id and a.grupo_id=control.grupo_id
    and a.constatada_hasta<=(control.datos->>'fecha')::date and jsonb_typeof(a.datos->'situacion')='object'
    and not exists(select 1 from public.controles_modificaciones b cross join lateral jsonb_array_elements(b.datos->'filas') f
      where b.id=control.base_id and f->>'id'=a.datos->'situacion'->>'id')
    and not exists(select 1 from jsonb_array_elements(coalesce(control.datos->'antecedentes','[]'::jsonb)) f
      where f->>'id'=a.id::text)
 ) then raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 update public.controles_modificaciones set estado='aplicado',aplicado_at=clock_timestamp(),aplicado_por=usuario where id=p_id;
end $$;
revoke all on function acrostella_controles.confirmar(uuid) from public,anon;
grant execute on function acrostella_controles.confirmar(uuid) to authenticated;

-- Los borradores incompletos no deben poder avanzar la referencia desde un cliente antiguo.
create or replace function acrostella_controles.confirmar(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); control public.controles_modificaciones%rowtype; ultimo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then
  raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 select * into control from public.controles_modificaciones where id=p_id;
 if not found then raise exception 'El control no existe.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||control.grupo_id::text));
 select * into control from public.controles_modificaciones where id=p_id for update;
 if control.estado='aplicado' then return; end if;
 if control.datos->>'revisionBajas' is distinct from '1' then
  raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 select id into ultimo from public.controles_modificaciones where grupo_id=control.grupo_id and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if control.base_id is distinct from ultimo then raise exception 'Ya hay un control posterior aplicado. Prepara uno nuevo desde la referencia actual.'; end if;
 if exists (
  select 1 from public.control_modificaciones_antecedentes a
  where a.referencia_id=control.base_id and a.grupo_id=control.grupo_id
    and a.constatada_hasta<=(control.datos->>'fecha')::date and jsonb_typeof(a.datos->'situacion')='object'
    and not exists(select 1 from public.controles_modificaciones b cross join lateral jsonb_array_elements(b.datos->'filas') f
      where b.id=control.base_id and f->>'id'=a.datos->'situacion'->>'id')
    and not exists(select 1 from jsonb_array_elements(coalesce(control.datos->'antecedentes','[]'::jsonb)) f
      where f->>'id'=a.id::text and f->'situacion'=a.datos->'situacion')
 ) then raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 update public.controles_modificaciones set estado='aplicado',aplicado_at=clock_timestamp(),aplicado_por=usuario where id=p_id;
end $$;
revoke all on function acrostella_controles.confirmar(uuid) from public,anon;
grant execute on function acrostella_controles.confirmar(uuid) to authenticated;

-- Comparar meses naturales sin reescribir bases ni controles aplicados.
-- Los borradores incompletos no deben poder avanzar la referencia desde un cliente antiguo.
create or replace function acrostella_controles.confirmar(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); control public.controles_modificaciones%rowtype; ultimo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then
  raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 select * into control from public.controles_modificaciones where id=p_id;
 if not found then raise exception 'El control no existe.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||control.grupo_id::text));
 select * into control from public.controles_modificaciones where id=p_id for update;
 if control.estado='aplicado' then return; end if;
 if control.datos->'comparacionMensual'->>'version' is distinct from '1'
   or jsonb_typeof(control.datos->'comparacionMensual'->'filas') is distinct from 'array'
   or control.datos->'comparacionMensual'->>'mesAnterior' is distinct from
     to_char(to_date(control.datos->>'mes','YYYY-MM')-interval '1 month','YYYY-MM') then
  raise exception 'Descarga un control nuevo con la comparación mensual antes de confirmarlo.'; end if;
 if control.datos->>'revisionBajas' is distinct from '1' then
  raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 select id into ultimo from public.controles_modificaciones where grupo_id=control.grupo_id and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if control.base_id is distinct from ultimo then raise exception 'Ya hay un control posterior aplicado. Prepara uno nuevo desde la referencia actual.'; end if;
 if exists (
  select 1 from public.control_modificaciones_antecedentes a
  where a.referencia_id=control.base_id and a.grupo_id=control.grupo_id
    and a.constatada_hasta<=(control.datos->>'fecha')::date and jsonb_typeof(a.datos->'situacion')='object'
    and not exists(select 1 from public.controles_modificaciones b cross join lateral jsonb_array_elements(b.datos->'filas') f
      where b.id=control.base_id and f->>'id'=a.datos->'situacion'->>'id')
    and not exists(select 1 from jsonb_array_elements(coalesce(control.datos->'antecedentes','[]'::jsonb)) f
      where f->>'id'=a.id::text and f->'situacion'=a.datos->'situacion')
 ) then raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 update public.controles_modificaciones set estado='aplicado',aplicado_at=clock_timestamp(),aplicado_por=usuario where id=p_id;
end $$;
revoke all on function acrostella_controles.confirmar(uuid) from public,anon;
grant execute on function acrostella_controles.confirmar(uuid) to authenticated;

-- Se retira la exigencia mensual: manda el último control entregado a jefatura.
-- Los borradores incompletos no deben poder avanzar la referencia desde un cliente antiguo.
create or replace function acrostella_controles.confirmar(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); control public.controles_modificaciones%rowtype; ultimo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then
  raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 select * into control from public.controles_modificaciones where id=p_id;
 if not found then raise exception 'El control no existe.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||control.grupo_id::text));
 select * into control from public.controles_modificaciones where id=p_id for update;
 if control.estado='aplicado' then return; end if;
 if control.datos->>'revisionBajas' is distinct from '1' then
  raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 select id into ultimo from public.controles_modificaciones where grupo_id=control.grupo_id and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if control.base_id is distinct from ultimo then raise exception 'Ya hay un control posterior aplicado. Prepara uno nuevo desde la referencia actual.'; end if;
 if exists (
  select 1 from public.control_modificaciones_antecedentes a
  where a.referencia_id=control.base_id and a.grupo_id=control.grupo_id
    and a.constatada_hasta<=(control.datos->>'fecha')::date and jsonb_typeof(a.datos->'situacion')='object'
    and not exists(select 1 from public.controles_modificaciones b cross join lateral jsonb_array_elements(b.datos->'filas') f
      where b.id=control.base_id and f->>'id'=a.datos->'situacion'->>'id')
    and not exists(select 1 from jsonb_array_elements(coalesce(control.datos->'antecedentes','[]'::jsonb)) f
      where f->>'id'=a.id::text and f->'situacion'=a.datos->'situacion')
 ) then raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 update public.controles_modificaciones set estado='aplicado',aplicado_at=clock_timestamp(),aplicado_por=usuario where id=p_id;
end $$;
revoke all on function acrostella_controles.confirmar(uuid) from public,anon;
grant execute on function acrostella_controles.confirmar(uuid) to authenticated;

-- La situación anterior pertenece al último control enviado, no al mes natural previo.
-- Se retira la exigencia mensual: manda el último control entregado a jefatura.
-- Los borradores incompletos no deben poder avanzar la referencia desde un cliente antiguo.
create or replace function acrostella_controles.confirmar(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); control public.controles_modificaciones%rowtype; ultimo uuid;
begin
 if usuario is null or not exists(select 1 from auth.users where id=usuario and not is_anonymous) then
  raise exception 'Inicia sesión con una cuenta del club.' using errcode='42501'; end if;
 select * into control from public.controles_modificaciones where id=p_id;
 if not found then raise exception 'El control no existe.'; end if;
 perform pg_advisory_xact_lock(hashtext('control_modificaciones:'||control.grupo_id::text));
 select * into control from public.controles_modificaciones where id=p_id for update;
 if control.estado='aplicado' then return; end if;
 if control.datos->'pagoAnterior'->>'version' is distinct from '1'
   or control.datos->'pagoAnterior'->>'controlId' is distinct from control.base_id::text
   or jsonb_typeof(control.datos->'pagoAnterior'->'importes') is distinct from 'object' then
  raise exception 'Prepara un control nuevo con los importes del último control enviado a jefatura.'; end if;
 if control.datos->>'revisionBajas' is distinct from '1' then
  raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 select id into ultimo from public.controles_modificaciones where grupo_id=control.grupo_id and estado='aplicado' order by aplicado_at desc,id desc limit 1;
 if control.base_id is distinct from ultimo then raise exception 'Ya hay un control posterior aplicado. Prepara uno nuevo desde la referencia actual.'; end if;
 if exists (
  select 1 from public.control_modificaciones_antecedentes a
  where a.referencia_id=control.base_id and a.grupo_id=control.grupo_id
    and a.constatada_hasta<=(control.datos->>'fecha')::date and jsonb_typeof(a.datos->'situacion')='object'
    and not exists(select 1 from public.controles_modificaciones b cross join lateral jsonb_array_elements(b.datos->'filas') f
      where b.id=control.base_id and f->>'id'=a.datos->'situacion'->>'id')
    and not exists(select 1 from jsonb_array_elements(coalesce(control.datos->'antecedentes','[]'::jsonb)) f
      where f->>'id'=a.id::text and f->'situacion'=a.datos->'situacion')
 ) then raise exception 'Los antecedentes han cambiado. Descarga un control actualizado con las bajas recuperadas.'; end if;
 update public.controles_modificaciones set estado='aplicado',aplicado_at=clock_timestamp(),aplicado_por=usuario where id=p_id;
end $$;
revoke all on function acrostella_controles.confirmar(uuid) from public,anon;
grant execute on function acrostella_controles.confirmar(uuid) to authenticated;


-- Gestión de usuarios y permisos (20261111210114; aplicada).
-- Gestión de cuentas del club. Los usuarios existentes conservan acceso superior.
-- La identidad propietaria se fija una sola vez desde el correo verificado, nunca desde user_metadata.
begin;
lock table auth.users in share row exclusive mode;
create schema acrostella_auth;
revoke all on schema acrostella_auth from public,anon;
grant usage on schema acrostella_auth to authenticated;

create table acrostella_auth.permisos (id text primary key,dependencias text[] not null default '{}');
create table acrostella_auth.roles (id text primary key,nombre text not null,nivel integer not null,permisos text[] not null);
insert into acrostella_auth.permisos(id,dependencias) values
('dashboard.ver',array[]::text[]),
('gimnastas.ver',array[]::text[]),
('gimnastas.crear',array['gimnastas.ver']::text[]),
('gimnastas.editar',array['gimnastas.ver']::text[]),
('gimnastas.archivar',array['gimnastas.ver']::text[]),
('gimnastas.eliminar',array['gimnastas.ver','conjuntos.ver']::text[]),
('expedientes.ver',array['gimnastas.ver','grupos.ver','asistencia.ver','conjuntos.ver']::text[]),
('observaciones.crear',array['expedientes.ver']::text[]),
('observaciones.corregir',array['expedientes.ver']::text[]),
('observaciones.anular',array['expedientes.ver']::text[]),
('expedientes.exportar',array['expedientes.ver']::text[]),
('grupos.ver',array['gimnastas.ver']::text[]),
('grupos.crear',array['grupos.ver']::text[]),
('grupos.editar',array['grupos.ver']::text[]),
('grupos.eliminar',array['grupos.editar']::text[]),
('grupos.matriculas',array['cobros.ver']::text[]),
('grupos.horarios',array['grupos.matriculas']::text[]),
('grupos.exportar',array['grupos.ver']::text[]),
('asistencia.ver',array['grupos.ver']::text[]),
('asistencia.registrar',array['asistencia.ver']::text[]),
('asistencia.editar',array['asistencia.registrar']::text[]),
('asistencia.eliminar',array['asistencia.ver']::text[]),
('asistencia.exportar',array['asistencia.ver']::text[]),
('conjuntos.ver',array['gimnastas.ver']::text[]),
('conjuntos.crear',array['conjuntos.ver']::text[]),
('conjuntos.editar',array['conjuntos.ver']::text[]),
('conjuntos.eliminar',array['conjuntos.ver','conjuntos.tarifas']::text[]),
('conjuntos.tarifas',array['conjuntos.ver']::text[]),
('competiciones.ver',array['conjuntos.ver']::text[]),
('competiciones.crear',array['competiciones.ver']::text[]),
('competiciones.editar',array['competiciones.ver']::text[]),
('competiciones.eliminar',array['competiciones.editar','competiciones.documentos','competiciones.participantes']::text[]),
('competiciones.participantes',array['competiciones.ver']::text[]),
('competiciones.documentos',array['competiciones.ver']::text[]),
('cobros.ver',array['grupos.ver','asistencia.ver']::text[]),
('cobros.editar',array['cobros.ver']::text[]),
('cobros.exportar',array['cobros.ver']::text[]),
('cobros.preparar',array['cobros.exportar']::text[]),
('cobros.confirmar',array['cobros.ver']::text[]),
('whatsapp.ver',array['grupos.ver']::text[]),
('whatsapp.actualizar',array['whatsapp.ver']::text[]),
('whatsapp.verificar',array['whatsapp.ver']::text[]),
('whatsapp.aplicar',array['whatsapp.verificar']::text[]),
('whatsapp.vincular',array['whatsapp.ver']::text[]),
('configuracion.ver',array[]::text[]),
('configuracion.festivos',array['configuracion.ver']::text[]),
('analisis.ver',array['gimnastas.ver']::text[]),
('analisis.gestionar',array['analisis.ver']::text[]),
('usuarios.ver',array[]::text[]),
('usuarios.crear',array['usuarios.ver']::text[]),
('usuarios.editar',array['usuarios.ver']::text[]),
('usuarios.permisos',array['usuarios.editar']::text[]),
('usuarios.desactivar',array['usuarios.editar']::text[]);
insert into acrostella_auth.roles(id,nombre,nivel,permisos) values
('administrador_superior','Administrador superior',100,array['dashboard.ver','gimnastas.ver','gimnastas.crear','gimnastas.editar','gimnastas.archivar','gimnastas.eliminar','expedientes.ver','observaciones.crear','observaciones.corregir','observaciones.anular','expedientes.exportar','grupos.ver','grupos.crear','grupos.editar','grupos.eliminar','grupos.matriculas','grupos.horarios','grupos.exportar','asistencia.ver','asistencia.registrar','asistencia.editar','asistencia.eliminar','asistencia.exportar','conjuntos.ver','conjuntos.crear','conjuntos.editar','conjuntos.eliminar','conjuntos.tarifas','competiciones.ver','competiciones.crear','competiciones.editar','competiciones.eliminar','competiciones.participantes','competiciones.documentos','cobros.ver','cobros.editar','cobros.exportar','cobros.preparar','cobros.confirmar','whatsapp.ver','whatsapp.actualizar','whatsapp.verificar','whatsapp.aplicar','whatsapp.vincular','configuracion.ver','configuracion.festivos','analisis.ver','analisis.gestionar','usuarios.ver','usuarios.crear','usuarios.editar','usuarios.permisos','usuarios.desactivar']::text[]),
('administrador','Administrador',80,array['dashboard.ver','gimnastas.ver','gimnastas.crear','gimnastas.editar','gimnastas.archivar','gimnastas.eliminar','expedientes.ver','observaciones.crear','observaciones.corregir','observaciones.anular','expedientes.exportar','grupos.ver','grupos.crear','grupos.editar','grupos.eliminar','grupos.matriculas','grupos.horarios','grupos.exportar','asistencia.ver','asistencia.registrar','asistencia.editar','asistencia.eliminar','asistencia.exportar','conjuntos.ver','conjuntos.crear','conjuntos.editar','conjuntos.eliminar','conjuntos.tarifas','competiciones.ver','competiciones.crear','competiciones.editar','competiciones.eliminar','competiciones.participantes','competiciones.documentos','cobros.ver','cobros.editar','cobros.exportar','cobros.preparar','configuracion.ver','configuracion.festivos','analisis.ver','analisis.gestionar','usuarios.ver','usuarios.crear','usuarios.editar','usuarios.desactivar']::text[]),
('entrenador_principal','Entrenador principal',50,array['dashboard.ver','gimnastas.ver','gimnastas.crear','gimnastas.editar','gimnastas.archivar','expedientes.ver','observaciones.crear','observaciones.corregir','observaciones.anular','expedientes.exportar','grupos.ver','grupos.crear','grupos.editar','grupos.matriculas','grupos.horarios','grupos.exportar','asistencia.ver','asistencia.registrar','asistencia.editar','asistencia.exportar','conjuntos.ver','conjuntos.crear','conjuntos.editar','conjuntos.tarifas','competiciones.ver','competiciones.crear','competiciones.editar','competiciones.participantes','competiciones.documentos','cobros.ver']::text[]),
('entrenador_auxiliar','Entrenador auxiliar',20,array['dashboard.ver','gimnastas.ver','expedientes.ver','observaciones.crear','grupos.ver','asistencia.ver','asistencia.registrar','conjuntos.ver']::text[]),
('personalizado','Personalizado',60,array[]::text[]);

create table acrostella_auth.usuarios (
 id uuid primary key references auth.users(id) on delete cascade,
 nombre text not null default '' check(char_length(nombre)<=80),apellidos text not null default '' check(char_length(apellidos)<=120),
 rol text not null references acrostella_auth.roles(id),etiqueta text not null default '' check(char_length(etiqueta)<=60),
 permisos text[] not null default '{}',activo boolean not null default false,es_propietario boolean not null default false,
 alta_pendiente boolean not null default true,version integer not null default 1 check(version>0),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(not es_propietario or (rol='administrador_superior' and activo and not alta_pendiente)),
 check(rol='personalizado' or cardinality(permisos)=0)
);
create unique index unico_propietario on acrostella_auth.usuarios(es_propietario) where es_propietario;
create table acrostella_auth.auditoria (
 id bigint generated always as identity primary key,actor_id uuid,usuario_id uuid,accion text not null,
 anterior jsonb,actual jsonb,created_at timestamptz not null default now()
);
alter table acrostella_auth.permisos enable row level security;
alter table acrostella_auth.roles enable row level security;
alter table acrostella_auth.usuarios enable row level security;
alter table acrostella_auth.auditoria enable row level security;
revoke all on all tables in schema acrostella_auth from public,anon,authenticated;

insert into acrostella_auth.usuarios(id,nombre,apellidos,rol,etiqueta,activo,es_propietario,alta_pendiente,created_at)
select u.id,coalesce(nullif(u.raw_user_meta_data->>'nombre',''),p.nombre,''),coalesce(u.raw_user_meta_data->>'apellidos',''),
 'administrador_superior','Administrador superior',true,coalesce(lower(u.email)=lower(current_setting('almeriagym.owner_email', true)),false),false,u.created_at
from auth.users u left join public.perfiles_internos p on p.id=u.id where not coalesce(u.is_anonymous,false);
do $$ begin
 if not exists(select 1 from auth.users a join acrostella_auth.usuarios u on u.id=a.id
   where u.es_propietario and a.email_confirmed_at is not null) then
  raise exception 'Falta la cuenta propietaria verificada: no se activa la gestión de usuarios.';
 end if;
end $$;

create function acrostella_auth.tiene_permiso(p_permiso text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select u.activo and not u.alta_pendiente and not coalesce(a.is_anonymous,false)
  and exists(select 1 from acrostella_auth.permisos where id=p_permiso)
  and (p_permiso not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id))
  and p_permiso=any(case when u.rol='personalizado' then u.permisos else r.permisos end)
 from acrostella_auth.usuarios u join acrostella_auth.roles r on r.id=u.rol join auth.users a on a.id=u.id where u.id=auth.uid()),false)
$$;
create function public.tiene_permiso(p_permiso text) returns boolean
language sql stable security invoker set search_path='' as $$ select acrostella_auth.tiene_permiso(p_permiso) $$;
create function acrostella_auth.exigir(p_permiso text) returns void
language plpgsql stable security definer set search_path='' as $$
begin if not acrostella_auth.tiene_permiso(p_permiso) then raise exception 'No tienes permiso para realizar esta acción.' using errcode='42501';end if;end $$;
create function acrostella_auth.contexto() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',u.id,'nombre',u.nombre,'apellidos',u.apellidos,'rol',u.rol,'etiqueta',u.etiqueta,
  'es_propietario',u.es_propietario,'activo',u.activo and not u.alta_pendiente,'version',u.version,
  'permisos',case when not u.activo or u.alta_pendiente then '{}'::text[] else array(select p from unnest(case when u.rol='personalizado' then u.permisos else r.permisos end) p where p not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id)) end)
 from acrostella_auth.usuarios u join acrostella_auth.roles r on r.id=u.rol join auth.users a on a.id=u.id
 where u.id=auth.uid() and not coalesce(a.is_anonymous,false)
$$;
create function public.mi_acceso() returns jsonb language sql stable security invoker set search_path='' as $$ select acrostella_auth.contexto() $$;

-- Nuevas altas de Auth no reciben privilegios por defecto, ni siquiera con metadatos manipulados.
create function acrostella_auth.alta_auth() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into acrostella_auth.usuarios(id,rol) values(new.id,'personalizado');return new;end $$;
create trigger alta_usuario_club after insert on auth.users for each row execute function acrostella_auth.alta_auth();

create function acrostella_auth.validar_gestion(p_id uuid,p_rol text,p_permisos text[],p_activo boolean,p_crear boolean)
returns void language plpgsql security definer set search_path='' as $$
declare actor acrostella_auth.usuarios; destino acrostella_auth.usuarios; nivel_actor integer; nivel_nuevo integer; efectivos text[];
begin
 perform acrostella_auth.exigir(case when p_crear then 'usuarios.crear' else 'usuarios.editar' end);
 select * into strict actor from acrostella_auth.usuarios where id=auth.uid();
 select nivel into nivel_actor from acrostella_auth.roles where id=actor.rol;
 select nivel,case when id='personalizado' then coalesce(p_permisos,'{}') else permisos end into nivel_nuevo,efectivos
  from acrostella_auth.roles where id=p_rol;
 if nivel_nuevo is null or p_activo is null or p_crear is null then raise exception 'Perfil o estado no válido.';end if;
 if p_rol<>'personalizado' and cardinality(coalesce(p_permisos,'{}'))<>0 then raise exception 'Los permisos de un perfil estándar no se modifican.';end if;
 if cardinality(efectivos)>(select count(*) from acrostella_auth.permisos) or
  exists(select 1 from unnest(efectivos) p where not exists(select 1 from acrostella_auth.permisos c where c.id=p)) or
  exists(select 1 from acrostella_auth.permisos c where c.id=any(efectivos) and not c.dependencias<@efectivos)
 then raise exception 'Permisos no válidos o faltan permisos necesarios.';end if;
 if p_id is not null then
  select * into strict destino from acrostella_auth.usuarios where id=p_id;
  if p_crear and not destino.alta_pendiente then raise exception 'La cuenta ya está configurada.';end if;
  if not p_crear and destino.alta_pendiente then perform acrostella_auth.exigir('usuarios.crear');end if;
  if destino.es_propietario then
   if actor.id<>destino.id or p_rol<>destino.rol or p_activo<>destino.activo then raise exception 'La cuenta propietaria está protegida.' using errcode='42501';end if;
   return;
  end if;
  if not actor.es_propietario and (actor.id=destino.id or not destino.alta_pendiente and
   (select nivel from acrostella_auth.roles where id=destino.rol)>=nivel_actor) then
   raise exception 'Solo la cuenta propietaria puede gestionar otros administradores superiores o tu propio nivel.' using errcode='42501';
  end if;
 end if;
 if not actor.es_propietario and (nivel_nuevo>=nivel_actor or exists(select 1 from unnest(efectivos) p where not acrostella_auth.tiene_permiso(p))) then
  raise exception 'No puedes asignar un nivel o permisos superiores a los tuyos.' using errcode='42501';
 end if;
end $$;
create function public.validar_gestion_usuario(p_id uuid,p_rol text,p_permisos text[],p_activo boolean,p_crear boolean)
returns void language sql security invoker set search_path='' as $$ select acrostella_auth.validar_gestion(p_id,p_rol,p_permisos,p_activo,p_crear) $$;

create function acrostella_auth.guardar_usuario(p_id uuid,p_nombre text,p_apellidos text,p_rol text,p_permisos text[],p_etiqueta text,p_activo boolean,p_version integer,p_crear boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare anterior acrostella_auth.usuarios; actual acrostella_auth.usuarios; ordenados text[];
begin
 -- Serialize against both actor demotion and concurrent edits of the target.
 perform id from acrostella_auth.usuarios where id in(auth.uid(),p_id) order by id for update;
 perform acrostella_auth.validar_gestion(p_id,p_rol,p_permisos,p_activo,p_crear);
 select * into strict anterior from acrostella_auth.usuarios where id=p_id;
 if anterior.version is distinct from p_version then raise exception 'La cuenta cambió. Recarga antes de guardar.' using errcode='40001';end if;
 if char_length(btrim(p_nombre)) not between 1 and 80 or char_length(btrim(p_apellidos)) not between 1 and 120
  or p_nombre is null or p_apellidos is null or char_length(coalesce(p_etiqueta,''))>60 then raise exception 'Revisa el nombre y los apellidos.';end if;
 select coalesce(array_agg(distinct p order by p),'{}') into ordenados from unnest(coalesce(p_permisos,'{}')) p;
 if not p_crear then
  if anterior.rol is distinct from p_rol or anterior.permisos is distinct from ordenados or anterior.etiqueta is distinct from p_etiqueta then
   perform acrostella_auth.exigir('usuarios.permisos');
  end if;
  if anterior.activo is distinct from p_activo then perform acrostella_auth.exigir('usuarios.desactivar');end if;
 end if;
 update acrostella_auth.usuarios set nombre=btrim(p_nombre),apellidos=btrim(p_apellidos),rol=p_rol,permisos=ordenados,
  etiqueta=case when p_rol='personalizado' then coalesce(nullif(btrim(p_etiqueta),''),'Personalizado') else (select nombre from acrostella_auth.roles where id=p_rol) end,
  activo=p_activo,alta_pendiente=false,version=version+1,updated_at=now() where id=p_id returning * into actual;
 insert into public.perfiles_internos(id,nombre) values(p_id,left(concat_ws(' ',actual.nombre,actual.apellidos),80))
  on conflict(id) do update set nombre=excluded.nombre;
 insert into acrostella_auth.auditoria(actor_id,usuario_id,accion,anterior,actual)
  values(auth.uid(),p_id,case when p_crear then 'crear' else 'actualizar' end,to_jsonb(anterior),to_jsonb(actual));
 return jsonb_build_object('id',actual.id,'version',actual.version);
end $$;
create function public.guardar_usuario_interno(p_id uuid,p_nombre text,p_apellidos text,p_rol text,p_permisos text[],p_etiqueta text,p_activo boolean,p_version integer,p_crear boolean)
returns jsonb language sql security invoker set search_path='' as $$ select acrostella_auth.guardar_usuario(p_id,p_nombre,p_apellidos,p_rol,p_permisos,p_etiqueta,p_activo,p_version,p_crear) $$;

create function acrostella_auth.listar_usuarios() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare resultado jsonb;
begin
 perform acrostella_auth.exigir('usuarios.ver');
 select jsonb_build_object('usuarios',coalesce((select jsonb_agg(jsonb_build_object(
  'id',u.id,'email',a.email,'nombre',u.nombre,'apellidos',u.apellidos,'rol',u.rol,'etiqueta',u.etiqueta,
  'activo',u.activo,'es_propietario',u.es_propietario,'alta_pendiente',u.alta_pendiente,'version',u.version,'created_at',u.created_at,
  'permisos',array(select p from unnest(case when u.rol='personalizado' then u.permisos else r.permisos end) p where p not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id))) order by u.created_at)
  from acrostella_auth.usuarios u join auth.users a on a.id=u.id join acrostella_auth.roles r on r.id=u.rol),'[]'::jsonb),
  'auditoria',coalesce((select jsonb_agg(to_jsonb(h)) from (
   select l.id,l.accion,l.created_at,coalesce(nullif(concat_ws(' ',a.nombre,a.apellidos),''),'Cuenta interna') as actor,
    coalesce(nullif(concat_ws(' ',u.nombre,u.apellidos),''),'Cuenta interna') as usuario
   from acrostella_auth.auditoria l left join acrostella_auth.usuarios a on a.id=l.actor_id
   left join acrostella_auth.usuarios u on u.id=l.usuario_id order by l.created_at desc,l.id desc limit 30) h),'[]'::jsonb)) into resultado;
 return resultado;
end $$;
create function public.listar_usuarios_internos() returns jsonb language sql stable security invoker set search_path='' as $$ select acrostella_auth.listar_usuarios() $$;

-- Add restrictive policies: preserve existing owner-scoped policies and worker privileges.
create policy acceso_select on public.gimnastas as restrictive for select to authenticated using ((select public.tiene_permiso('gimnastas.ver'))) ;
create policy acceso_insert on public.gimnastas as restrictive for insert to authenticated with check ((select public.tiene_permiso('gimnastas.crear')));
create policy acceso_update on public.gimnastas as restrictive for update to authenticated using ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.archivar'))) with check ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.archivar')));
create policy acceso_delete on public.gimnastas as restrictive for delete to authenticated using ((select public.tiene_permiso('gimnastas.eliminar'))) ;
create policy acceso_select on public.grupos as restrictive for select to authenticated using ((select public.tiene_permiso('grupos.ver'))) ;
create policy acceso_insert on public.grupos as restrictive for insert to authenticated with check ((select public.tiene_permiso('grupos.crear')));
create policy acceso_update on public.grupos as restrictive for update to authenticated using ((select public.tiene_permiso('grupos.editar'))) with check ((select public.tiene_permiso('grupos.editar')));
create policy acceso_delete on public.grupos as restrictive for delete to authenticated using ((select public.tiene_permiso('grupos.eliminar'))) ;
create policy acceso_select on public.grupo_gimnastas as restrictive for select to authenticated using ((select public.tiene_permiso('grupos.ver'))) ;
create policy acceso_insert on public.grupo_gimnastas as restrictive for insert to authenticated with check ((select public.tiene_permiso('grupos.matriculas')));
create policy acceso_update on public.grupo_gimnastas as restrictive for update to authenticated using ((select public.tiene_permiso('grupos.matriculas')) or (select public.tiene_permiso('grupos.horarios')) or (select public.tiene_permiso('cobros.editar'))) with check ((select public.tiene_permiso('grupos.matriculas')) or (select public.tiene_permiso('grupos.horarios')) or (select public.tiene_permiso('cobros.editar')));
create policy acceso_delete on public.grupo_gimnastas as restrictive for delete to authenticated using ((select public.tiene_permiso('grupos.matriculas'))) ;
create policy acceso_select on public.cambios_horario_grupo as restrictive for select to authenticated using ((select public.tiene_permiso('grupos.ver'))) ;
create policy acceso_insert on public.cambios_horario_grupo as restrictive for insert to authenticated with check ((select public.tiene_permiso('grupos.horarios')));
create policy acceso_update on public.cambios_horario_grupo as restrictive for update to authenticated using ((select public.tiene_permiso('grupos.horarios'))) with check ((select public.tiene_permiso('grupos.horarios')));
create policy acceso_delete on public.cambios_horario_grupo as restrictive for delete to authenticated using ((select public.tiene_permiso('grupos.horarios'))) ;
create policy acceso_select on public.asistencias as restrictive for select to authenticated using ((select public.tiene_permiso('asistencia.ver'))) ;
create policy acceso_insert on public.asistencias as restrictive for insert to authenticated with check ((select public.tiene_permiso('asistencia.registrar')) and (fecha=(current_timestamp at time zone 'Europe/Madrid')::date or (select public.tiene_permiso('asistencia.editar'))));
create policy acceso_update on public.asistencias as restrictive for update to authenticated using ((select public.tiene_permiso('asistencia.editar')) or ((select public.tiene_permiso('asistencia.registrar')) and fecha=(current_timestamp at time zone 'Europe/Madrid')::date)) with check ((select public.tiene_permiso('asistencia.editar')) or ((select public.tiene_permiso('asistencia.registrar')) and fecha=(current_timestamp at time zone 'Europe/Madrid')::date));
create policy acceso_delete on public.asistencias as restrictive for delete to authenticated using ((select public.tiene_permiso('asistencia.eliminar'))) ;
create policy acceso_select on public.conjuntos as restrictive for select to authenticated using ((select public.tiene_permiso('conjuntos.ver'))) ;
create policy acceso_insert on public.conjuntos as restrictive for insert to authenticated with check ((select public.tiene_permiso('conjuntos.crear')));
create policy acceso_update on public.conjuntos as restrictive for update to authenticated using ((select public.tiene_permiso('conjuntos.editar'))) with check ((select public.tiene_permiso('conjuntos.editar')));
create policy acceso_delete on public.conjuntos as restrictive for delete to authenticated using ((select public.tiene_permiso('conjuntos.eliminar'))) ;
create policy acceso_select on public.conjuntos_gimnastas as restrictive for select to authenticated using ((select public.tiene_permiso('conjuntos.ver'))) ;
create policy acceso_insert on public.conjuntos_gimnastas as restrictive for insert to authenticated with check ((select public.tiene_permiso('conjuntos.crear')) or (select public.tiene_permiso('conjuntos.editar')));
create policy acceso_update on public.conjuntos_gimnastas as restrictive for update to authenticated using ((select public.tiene_permiso('conjuntos.editar'))) with check ((select public.tiene_permiso('conjuntos.editar')));
create policy acceso_delete on public.conjuntos_gimnastas as restrictive for delete to authenticated using ((select public.tiene_permiso('conjuntos.eliminar')) or (select public.tiene_permiso('conjuntos.editar'))) ;
create policy acceso_select on public.tarifas as restrictive for select to authenticated using ((select public.tiene_permiso('conjuntos.ver'))) ;
create policy acceso_insert on public.tarifas as restrictive for insert to authenticated with check ((select public.tiene_permiso('conjuntos.tarifas')));
create policy acceso_update on public.tarifas as restrictive for update to authenticated using ((select public.tiene_permiso('conjuntos.tarifas'))) with check ((select public.tiene_permiso('conjuntos.tarifas')));
create policy acceso_delete on public.tarifas as restrictive for delete to authenticated using ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) ;
create policy acceso_select on public.competiciones as restrictive for select to authenticated using ((select public.tiene_permiso('competiciones.ver'))) ;
create policy acceso_insert on public.competiciones as restrictive for insert to authenticated with check ((select public.tiene_permiso('competiciones.crear')));
create policy acceso_update on public.competiciones as restrictive for update to authenticated using ((select public.tiene_permiso('competiciones.editar'))) with check ((select public.tiene_permiso('competiciones.editar')));
create policy acceso_delete on public.competiciones as restrictive for delete to authenticated using ((select public.tiene_permiso('competiciones.eliminar'))) ;
create policy acceso_select on public.competiciones_conjuntos as restrictive for select to authenticated using ((select public.tiene_permiso('competiciones.ver'))) ;
create policy acceso_insert on public.competiciones_conjuntos as restrictive for insert to authenticated with check ((select public.tiene_permiso('competiciones.participantes')));
create policy acceso_update on public.competiciones_conjuntos as restrictive for update to authenticated using ((select public.tiene_permiso('competiciones.participantes'))) with check ((select public.tiene_permiso('competiciones.participantes')));
create policy acceso_delete on public.competiciones_conjuntos as restrictive for delete to authenticated using ((select public.tiene_permiso('competiciones.participantes')) or (select public.tiene_permiso('competiciones.eliminar'))) ;
create policy acceso_select on public.competicion_documentos as restrictive for select to authenticated using ((select public.tiene_permiso('competiciones.ver'))) ;
create policy acceso_insert on public.competicion_documentos as restrictive for insert to authenticated with check ((select public.tiene_permiso('competiciones.documentos')));
create policy acceso_update on public.competicion_documentos as restrictive for update to authenticated using ((select public.tiene_permiso('competiciones.documentos'))) with check ((select public.tiene_permiso('competiciones.documentos')));
create policy acceso_delete on public.competicion_documentos as restrictive for delete to authenticated using ((select public.tiene_permiso('competiciones.documentos')) or (select public.tiene_permiso('competiciones.eliminar'))) ;
create policy acceso_select on public.festivos as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.festivos as restrictive for insert to authenticated with check ((select public.tiene_permiso('configuracion.festivos')));
create policy acceso_update on public.festivos as restrictive for update to authenticated using ((select public.tiene_permiso('configuracion.festivos'))) with check ((select public.tiene_permiso('configuracion.festivos')));
create policy acceso_delete on public.festivos as restrictive for delete to authenticated using ((select public.tiene_permiso('configuracion.festivos'))) ;
create policy acceso_select on public.gimnastas_prueba_meses as restrictive for select to authenticated using ((select public.tiene_permiso('gimnastas.ver'))) ;
create policy acceso_insert on public.gimnastas_prueba_meses as restrictive for insert to authenticated with check ((select public.tiene_permiso('gimnastas.editar')));
create policy acceso_update on public.gimnastas_prueba_meses as restrictive for update to authenticated using ((select public.tiene_permiso('gimnastas.editar'))) with check ((select public.tiene_permiso('gimnastas.editar')));
create policy acceso_delete on public.gimnastas_prueba_meses as restrictive for delete to authenticated using ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.eliminar'))) ;
create policy acceso_select on public.categorias as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.categorias as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.categorias as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.categorias as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.modalidades as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.modalidades as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.modalidades as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.modalidades as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.temporadas as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.temporadas as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.temporadas as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.temporadas as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.perfiles_internos as restrictive for select to authenticated using (coalesce(((select public.mi_acceso())->>'activo')::boolean,false)) ;
create policy acceso_insert on public.perfiles_internos as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.perfiles_internos as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.perfiles_internos as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.gimnasta_observaciones as restrictive for select to authenticated using ((select public.tiene_permiso('expedientes.ver'))) ;
create policy acceso_insert on public.gimnasta_observaciones as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.gimnasta_observaciones as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.gimnasta_observaciones as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.gimnasta_observacion_revisiones as restrictive for select to authenticated using ((select public.tiene_permiso('expedientes.ver'))) ;
create policy acceso_insert on public.gimnasta_observacion_revisiones as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.gimnasta_observacion_revisiones as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.gimnasta_observacion_revisiones as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.gimnasta_expediente_eventos as restrictive for select to authenticated using ((select public.tiene_permiso('expedientes.ver'))) ;
create policy acceso_insert on public.gimnasta_expediente_eventos as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.gimnasta_expediente_eventos as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.gimnasta_expediente_eventos as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.controles_modificaciones as restrictive for select to authenticated using ((select public.tiene_permiso('cobros.ver'))) ;
create policy acceso_insert on public.controles_modificaciones as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.controles_modificaciones as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.controles_modificaciones as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.control_modificaciones_antecedentes as restrictive for select to authenticated using ((select public.tiene_permiso('cobros.ver'))) ;
create policy acceso_insert on public.control_modificaciones_antecedentes as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.control_modificaciones_antecedentes as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.control_modificaciones_antecedentes as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.analisis as restrictive for select to authenticated using ((select public.tiene_permiso('analisis.ver'))) ;
create policy acceso_insert on public.analisis as restrictive for insert to authenticated with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_update on public.analisis as restrictive for update to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_delete on public.analisis as restrictive for delete to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) ;
create policy acceso_select on public.analisis_gimnastas as restrictive for select to authenticated using ((select public.tiene_permiso('analisis.ver'))) ;
create policy acceso_insert on public.analisis_gimnastas as restrictive for insert to authenticated with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_update on public.analisis_gimnastas as restrictive for update to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_delete on public.analisis_gimnastas as restrictive for delete to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) ;
create policy acceso_select on public.analisis_resultados as restrictive for select to authenticated using ((select public.tiene_permiso('analisis.ver'))) ;
create policy acceso_insert on public.analisis_resultados as restrictive for insert to authenticated with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_update on public.analisis_resultados as restrictive for update to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) with check ((select public.tiene_permiso('analisis.gestionar')));
create policy acceso_delete on public.analisis_resultados as restrictive for delete to authenticated using ((select public.tiene_permiso('analisis.gestionar'))) ;
create policy acceso_select on public.whatsapp_panel as restrictive for select to authenticated using ((select public.tiene_permiso('whatsapp.ver'))) ;
create policy acceso_insert on public.whatsapp_panel as restrictive for insert to authenticated with check (false);
create policy acceso_update on public.whatsapp_panel as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.whatsapp_panel as restrictive for delete to authenticated using (false) ;
create policy acceso_select on public.whatsapp_panel_commands as restrictive for select to authenticated using ((select public.tiene_permiso('whatsapp.ver'))) ;
create policy acceso_insert on public.whatsapp_panel_commands as restrictive for insert to authenticated with check (case action when 'refresh' then (select public.tiene_permiso('whatsapp.actualizar')) when 'connect' then (select public.tiene_permiso('whatsapp.vincular')) when 'preview' then (select public.tiene_permiso('whatsapp.verificar')) when 'apply' then (select public.tiene_permiso('whatsapp.aplicar')) else false end);
create policy acceso_update on public.whatsapp_panel_commands as restrictive for update to authenticated using (false) with check (false);
create policy acceso_delete on public.whatsapp_panel_commands as restrictive for delete to authenticated using (false) ;
create policy acceso_select on storage.objects as restrictive for select to authenticated using (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.ver'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.ver'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.ver'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.ver'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.ver'))) else false end) ;
create policy acceso_insert on storage.objects as restrictive for insert to authenticated with check (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.crear'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.crear')) or (select public.tiene_permiso('competiciones.editar'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.documentos'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.gestionar'))) else false end);
create policy acceso_update on storage.objects as restrictive for update to authenticated using (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.crear'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.editar'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.documentos'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.gestionar'))) else false end) with check (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.crear'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.editar'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.documentos'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.gestionar'))) else false end);
create policy acceso_delete on storage.objects as restrictive for delete to authenticated using (case bucket_id when 'gimnastas' then ((select public.tiene_permiso('gimnastas.editar')) or (select public.tiene_permiso('gimnastas.eliminar'))) when 'tarifas' then ((select public.tiene_permiso('conjuntos.tarifas')) or (select public.tiene_permiso('conjuntos.eliminar'))) when 'competiciones-carteles' then ((select public.tiene_permiso('competiciones.editar')) or (select public.tiene_permiso('competiciones.eliminar'))) when 'competiciones-documentos' then ((select public.tiene_permiso('competiciones.documentos')) or (select public.tiene_permiso('competiciones.eliminar'))) when 'videos-analisis' then ((select public.tiene_permiso('analisis.gestionar'))) else false end) ;


-- SECURITY DEFINER business RPCs must check the caller before bypassing table RLS.
-- Existing superior accounts keep the private WhatsApp boundary. Only an explicit
-- custom grant can delegate it; a superior without access cannot delegate it onward.
alter policy whatsapp_panel_owner on public.whatsapp_panel using ((select public.tiene_permiso('whatsapp.ver')));
alter policy whatsapp_commands_owner_read on public.whatsapp_panel_commands using (requester_id=(select auth.uid()) and (select public.tiene_permiso('whatsapp.ver')));
alter policy whatsapp_commands_owner_insert on public.whatsapp_panel_commands with check (requester_id=(select auth.uid()) and (select public.tiene_permiso('whatsapp.ver')));

do $$ declare nombre text; definicion text; comprobacion text;begin
 for nombre,comprobacion in select * from (values
  ('acrostella_expediente.guardar_observacion(uuid,text,text,uuid,integer,text)',
   'perform acrostella_auth.exigir(case when p_motivo is not null then ''observaciones.anular'' when p_observacion is not null then ''observaciones.corregir'' else ''observaciones.crear'' end);'),
  ('acrostella_controles.guardar(uuid,uuid,text,jsonb)','perform acrostella_auth.exigir(''cobros.preparar'');'),
  ('acrostella_controles.confirmar(uuid)','perform acrostella_auth.exigir(''cobros.confirmar'');')
 ) x(n,c) loop
  select pg_get_functiondef(nombre::regprocedure) into definicion;
  execute regexp_replace(definicion,'\m[Bb][Ee][Gg][Ii][Nn]\M','BEGIN '||comprobacion);
 end loop;
end $$;

-- Permission-sensitive UPDATEs cannot be bypassed via direct PostgREST calls.
-- Editing billing notes must not cancel/recreate schedules without the schedule permission.
do $$ declare definicion text; anterior text;begin
 select pg_get_functiondef('public.guardar_edicion_asignacion(uuid,uuid,boolean,date,text,date,uuid,jsonb)'::regprocedure) into definicion;
 anterior:='update public.cambios_horario_grupo set estado=''cancelado'' where asignacion_id=p_id and estado in (''pendiente'',''bloqueado'');';
 if position(anterior in definicion)=0 then raise exception 'La función de matrícula ha cambiado; hay que revisar la migración.';end if;
 definicion:=replace(definicion,anterior,'if current_user<>''authenticated'' or acrostella_auth.tiene_permiso(''grupos.horarios'') then '||anterior||' end if;');
 definicion:=replace(definicion,'perform public.aplicar_cambios_horario();','if current_user<>''authenticated'' or acrostella_auth.tiene_permiso(''grupos.horarios'') then perform public.aplicar_cambios_horario(); end if;');
 execute definicion;
end $$;

create function acrostella_auth.validar_cambio() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user<>'authenticated' then return new;end if;
 if tg_table_name='gimnastas' then
  if new.activo is distinct from old.activo then perform acrostella_auth.exigir('gimnastas.archivar');end if;
  if (to_jsonb(new)-array['activo','fecha_inactivacion','updated_at']) is distinct from (to_jsonb(old)-array['activo','fecha_inactivacion','updated_at']) then
   perform acrostella_auth.exigir('gimnastas.editar');end if;
 elsif tg_table_name='grupo_gimnastas' then
  if (to_jsonb(new)-array['hora_inicio','hora_fin','horarios','observaciones_cobro','no_asiste_octubre_2026','updated_at']) is distinct from
    (to_jsonb(old)-array['hora_inicio','hora_fin','horarios','observaciones_cobro','no_asiste_octubre_2026','updated_at']) then perform acrostella_auth.exigir('grupos.matriculas');end if;
  if new.hora_inicio is distinct from old.hora_inicio or new.hora_fin is distinct from old.hora_fin or new.horarios is distinct from old.horarios then perform acrostella_auth.exigir('grupos.horarios');end if;
  if new.observaciones_cobro is distinct from old.observaciones_cobro or new.no_asiste_octubre_2026 is distinct from old.no_asiste_octubre_2026 then perform acrostella_auth.exigir('cobros.editar');end if;
 end if;
 return new;
end $$;
create trigger acceso_cambio_gimnasta before update on public.gimnastas for each row execute function acrostella_auth.validar_cambio();
create trigger acceso_cambio_matricula before update on public.grupo_gimnastas for each row execute function acrostella_auth.validar_cambio();

revoke all on all functions in schema acrostella_auth from public,anon;
grant execute on function acrostella_auth.tiene_permiso(text),acrostella_auth.exigir(text),acrostella_auth.contexto(),
 acrostella_auth.validar_gestion(uuid,text,text[],boolean,boolean),acrostella_auth.guardar_usuario(uuid,text,text,text,text[],text,boolean,integer,boolean),
 acrostella_auth.listar_usuarios() to authenticated;
revoke all on function public.tiene_permiso(text),public.mi_acceso(),public.validar_gestion_usuario(uuid,text,text[],boolean,boolean),
 public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean),public.listar_usuarios_internos() from public,anon;
grant execute on function public.tiene_permiso(text),public.mi_acceso(),public.validar_gestion_usuario(uuid,text,text[],boolean,boolean),
 public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean),public.listar_usuarios_internos() to authenticated;
notify pgrst,'reload schema';
commit;

-- Perfiles reutilizables (20261111214431)
-- Perfiles compartidos: solo el propietario modifica la biblioteca; no se confía en JWT/metadata.
begin;
select pg_advisory_xact_lock(197842611);
alter table acrostella_auth.roles add column version integer not null default 1 check(version>0),
 add column sistema boolean not null default false,
 add column whatsapp_explicito boolean not null default false;
update acrostella_auth.roles set sistema=true;
create unique index perfiles_nombre_unico on acrostella_auth.roles(lower(btrim(nombre)));
alter table acrostella_auth.auditoria add column perfil_id text;

create or replace function acrostella_auth.tiene_permiso(p_permiso text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select u.activo and not u.alta_pendiente and not coalesce(a.is_anonymous,false)
  and exists(select 1 from acrostella_auth.permisos where id=p_permiso)
  and (p_permiso not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or r.whatsapp_explicito or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id))
  and p_permiso=any(case when u.rol='personalizado' then u.permisos else r.permisos end)
 from acrostella_auth.usuarios u join acrostella_auth.roles r on r.id=u.rol join auth.users a on a.id=u.id where u.id=auth.uid()),false)
$$;
create or replace function acrostella_auth.contexto() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',u.id,'nombre',u.nombre,'apellidos',u.apellidos,'rol',u.rol,
  'etiqueta',case when u.rol='personalizado' then u.etiqueta else r.nombre end,'nivel',r.nivel,'perfil_version',r.version,
  'es_propietario',u.es_propietario,'activo',u.activo and not u.alta_pendiente,'version',u.version,
  'permisos',case when not u.activo or u.alta_pendiente then '{}'::text[] else array(select p from unnest(case when u.rol='personalizado' then u.permisos else r.permisos end) p where p not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or r.whatsapp_explicito or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id)) end)
 from acrostella_auth.usuarios u join acrostella_auth.roles r on r.id=u.rol join auth.users a on a.id=u.id
 where u.id=auth.uid() and not coalesce(a.is_anonymous,false)
$$;

create function acrostella_auth.exigir_propietario() returns void
language plpgsql stable security definer set search_path='' as $$
begin
 perform acrostella_auth.exigir('usuarios.permisos');
 if not exists(select 1 from acrostella_auth.usuarios where id=auth.uid() and es_propietario) then
  raise exception 'Solo la cuenta propietaria puede gestionar perfiles compartidos.' using errcode='42501';
 end if;
end $$;
create function acrostella_auth.validar_permisos_perfil(p_permisos text[]) returns text[]
language plpgsql stable security definer set search_path='' as $$
declare ordenados text[];
begin
 if cardinality(p_permisos)>(select count(*) from acrostella_auth.permisos) or
  exists(select 1 from unnest(p_permisos) p where not exists(select 1 from acrostella_auth.permisos c where c.id=p)) or
  exists(select 1 from acrostella_auth.permisos c where c.id=any(p_permisos) and not c.dependencias<@p_permisos)
 then raise exception 'Permisos no válidos o faltan permisos necesarios.' using errcode='22023';end if;
 select coalesce(array_agg(distinct p order by p),'{}') into ordenados from unnest(p_permisos) p;
 return ordenados;
end $$;
create function acrostella_auth.comprobar_version_perfil(p_rol text,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(197842611);
 if p_rol<>'personalizado' and p_version is not null and not exists(select 1 from acrostella_auth.roles where id=p_rol and version=p_version) then
  raise exception 'El perfil cambió. Recarga antes de guardar.' using errcode='40001';
 end if;
end $$;

create function acrostella_auth.guardar_perfil(p_id text,p_nombre text,p_permisos text[],p_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare anterior acrostella_auth.roles; actual acrostella_auth.roles; permisos_validos text[]; afectados jsonb;
begin
 perform pg_advisory_xact_lock(197842611);
 perform acrostella_auth.exigir_propietario();
 if p_nombre is null or char_length(btrim(p_nombre)) not between 2 and 60 then raise exception 'Nombre de perfil no válido.' using errcode='22023';end if;
 permisos_validos:=acrostella_auth.validar_permisos_perfil(coalesce(p_permisos,'{}'));
 if p_id is null then
  if p_version is not null then raise exception 'Recarga los perfiles.' using errcode='40001';end if;
  insert into acrostella_auth.roles(id,nombre,nivel,permisos,whatsapp_explicito)
   values('perfil_'||gen_random_uuid()::text,btrim(p_nombre),60,permisos_validos,exists(select 1 from unnest(permisos_validos) p where p like 'whatsapp.%')) returning * into actual;
 else
  select * into strict anterior from acrostella_auth.roles where id=p_id for update;
  if p_id in('administrador_superior','personalizado') then raise exception 'Este perfil de sistema está protegido.' using errcode='42501';end if;
  if anterior.version is distinct from p_version then raise exception 'El perfil cambió. Recarga antes de guardar.' using errcode='40001';end if;
  perform id from acrostella_auth.usuarios where rol=p_id order by id for update;
  update acrostella_auth.roles set nombre=btrim(p_nombre),permisos=permisos_validos,version=version+1,
   whatsapp_explicito=exists(select 1 from unnest(permisos_validos) p where p like 'whatsapp.%') where id=p_id returning * into actual;
  update acrostella_auth.usuarios set etiqueta=actual.nombre,version=version+1,updated_at=now() where rol=p_id;
 end if;
 select coalesce(jsonb_agg(id),'[]'::jsonb) into afectados from acrostella_auth.usuarios where rol=actual.id;
 insert into acrostella_auth.auditoria(actor_id,perfil_id,accion,anterior,actual)
  values(auth.uid(),actual.id,case when p_id is null then 'perfil_creado' else 'perfil_actualizado' end,
   case when p_id is null then null else to_jsonb(anterior) end,to_jsonb(actual)||jsonb_build_object('usuarios',afectados));
 return jsonb_build_object('id',actual.id,'version',actual.version);
end $$;
create function public.guardar_perfil_usuario(p_id text,p_nombre text,p_permisos text[],p_version integer) returns jsonb
language sql security invoker set search_path='' as $$ select acrostella_auth.guardar_perfil(p_id,p_nombre,p_permisos,p_version) $$;

create function acrostella_auth.eliminar_perfil(p_id text,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare anterior acrostella_auth.roles;
begin
 perform pg_advisory_xact_lock(197842611);perform acrostella_auth.exigir_propietario();
 select * into strict anterior from acrostella_auth.roles where id=p_id for update;
 if anterior.sistema then raise exception 'No se elimina un perfil de sistema.' using errcode='42501';end if;
 if anterior.version is distinct from p_version then raise exception 'El perfil cambió. Recarga antes de eliminarlo.' using errcode='40001';end if;
 if exists(select 1 from acrostella_auth.usuarios where rol=p_id) then raise exception 'Hay usuarios asignados a este perfil.' using errcode='23503';end if;
 delete from acrostella_auth.roles where id=p_id;
 insert into acrostella_auth.auditoria(actor_id,perfil_id,accion,anterior) values(auth.uid(),p_id,'perfil_eliminado',to_jsonb(anterior));
end $$;
create function public.eliminar_perfil_usuario(p_id text,p_version integer) returns void
language sql security invoker set search_path='' as $$ select acrostella_auth.eliminar_perfil(p_id,p_version) $$;

create or replace function acrostella_auth.validar_gestion(p_id uuid,p_rol text,p_permisos text[],p_activo boolean,p_crear boolean)
returns void language plpgsql security definer set search_path='' as $$
declare actor acrostella_auth.usuarios; destino acrostella_auth.usuarios; nivel_actor integer; nivel_nuevo integer; efectivos text[];
begin
 perform acrostella_auth.exigir(case when p_crear then 'usuarios.crear' else 'usuarios.editar' end);
 select * into strict actor from acrostella_auth.usuarios where id=auth.uid();
 select nivel into nivel_actor from acrostella_auth.roles where id=actor.rol;
 select nivel,case when id='personalizado' then coalesce(p_permisos,'{}') else permisos end into nivel_nuevo,efectivos
  from acrostella_auth.roles where id=p_rol;
 if nivel_nuevo is null or p_activo is null or p_crear is null then raise exception 'Perfil o estado no válido.';end if;
 if p_rol<>'personalizado' and cardinality(coalesce(p_permisos,'{}'))<>0 then raise exception 'Los permisos de un perfil estándar no se modifican.';end if;
 if cardinality(efectivos)>(select count(*) from acrostella_auth.permisos) or
  exists(select 1 from unnest(efectivos) p where not exists(select 1 from acrostella_auth.permisos c where c.id=p)) or
  exists(select 1 from acrostella_auth.permisos c where c.id=any(efectivos) and not c.dependencias<@efectivos)
 then raise exception 'Permisos no válidos o faltan permisos necesarios.';end if;
 if p_id is not null then
  select * into strict destino from acrostella_auth.usuarios where id=p_id;
  if p_crear and not destino.alta_pendiente then raise exception 'La cuenta ya está configurada.';end if;
  if not p_crear and destino.alta_pendiente then perform acrostella_auth.exigir('usuarios.crear');end if;
  if destino.es_propietario then
   if actor.id<>destino.id or p_rol<>destino.rol or p_activo<>destino.activo then raise exception 'La cuenta propietaria está protegida.' using errcode='42501';end if;
   return;
  end if;
  if not actor.es_propietario and (actor.id=destino.id or not destino.alta_pendiente and
   (select nivel from acrostella_auth.roles where id=destino.rol)>=nivel_actor) then
   raise exception 'Solo la cuenta propietaria puede gestionar otros administradores superiores o tu propio nivel.' using errcode='42501';
  end if;
 end if;
 if p_id is not null and not actor.es_propietario and not destino.alta_pendiente and exists(
  select 1 from unnest(case when destino.rol='personalizado' then destino.permisos else (select permisos from acrostella_auth.roles where id=destino.rol) end) p
  where not acrostella_auth.tiene_permiso(p) and (p not like 'whatsapp.%' or destino.rol='personalizado' or (select whatsapp_explicito from acrostella_auth.roles where id=destino.rol) or exists(select 1 from public.whatsapp_panel where owner_id=destino.id))) then
  raise exception 'No puedes gestionar una cuenta con permisos fuera de tu acceso.' using errcode='42501';
 end if;
 if not actor.es_propietario and (nivel_nuevo>=nivel_actor or exists(select 1 from unnest(efectivos) p where not acrostella_auth.tiene_permiso(p))) then
  raise exception 'No puedes asignar un nivel o permisos superiores a los tuyos.' using errcode='42501';
 end if;
end $$;

create or replace function acrostella_auth.guardar_usuario(p_id uuid,p_nombre text,p_apellidos text,p_rol text,p_permisos text[],p_etiqueta text,p_activo boolean,p_version integer,p_crear boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare anterior acrostella_auth.usuarios; actual acrostella_auth.usuarios; ordenados text[];
begin
 perform pg_advisory_xact_lock(197842611);
 -- Serialize against both actor demotion and concurrent edits of the target.
 perform id from acrostella_auth.usuarios where id in(auth.uid(),p_id) order by id for update;
 perform acrostella_auth.validar_gestion(p_id,p_rol,p_permisos,p_activo,p_crear);
 select * into strict anterior from acrostella_auth.usuarios where id=p_id;
 if anterior.version is distinct from p_version then raise exception 'La cuenta cambió. Recarga antes de guardar.' using errcode='40001';end if;
 if char_length(btrim(p_nombre)) not between 1 and 80 or char_length(btrim(p_apellidos)) not between 1 and 120
  or p_nombre is null or p_apellidos is null or char_length(coalesce(p_etiqueta,''))>60 then raise exception 'Revisa el nombre y los apellidos.';end if;
 select coalesce(array_agg(distinct p order by p),'{}') into ordenados from unnest(coalesce(p_permisos,'{}')) p;
 if not p_crear then
  if anterior.rol is distinct from p_rol or anterior.permisos is distinct from ordenados or anterior.etiqueta is distinct from p_etiqueta then
   perform acrostella_auth.exigir('usuarios.permisos');
  end if;
  if anterior.activo is distinct from p_activo then perform acrostella_auth.exigir('usuarios.desactivar');end if;
 end if;
 update acrostella_auth.usuarios set nombre=btrim(p_nombre),apellidos=btrim(p_apellidos),rol=p_rol,permisos=ordenados,
  etiqueta=case when p_rol='personalizado' then coalesce(nullif(btrim(p_etiqueta),''),'Personalizado') else (select nombre from acrostella_auth.roles where id=p_rol) end,
  activo=p_activo,alta_pendiente=false,version=version+1,updated_at=now() where id=p_id returning * into actual;
 insert into public.perfiles_internos(id,nombre) values(p_id,left(concat_ws(' ',actual.nombre,actual.apellidos),80))
  on conflict(id) do update set nombre=excluded.nombre;
 insert into acrostella_auth.auditoria(actor_id,usuario_id,accion,anterior,actual)
  values(auth.uid(),p_id,case when p_crear then 'crear' else 'actualizar' end,to_jsonb(anterior),to_jsonb(actual));
 return jsonb_build_object('id',actual.id,'version',actual.version);
end $$;

-- Versiones de perfil incluidas por los clientes nuevos. Las firmas anteriores conservan compatibilidad mediante el valor por defecto.
drop function public.validar_gestion_usuario(uuid,text,text[],boolean,boolean);
create function public.validar_gestion_usuario(p_id uuid,p_rol text,p_permisos text[],p_activo boolean,p_crear boolean,p_version_perfil integer default null)
returns void language plpgsql security invoker set search_path='' as $$
begin
 perform acrostella_auth.comprobar_version_perfil(p_rol,p_version_perfil);
 perform acrostella_auth.validar_gestion(p_id,p_rol,p_permisos,p_activo,p_crear);
end $$;
drop function public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean);
create function public.guardar_usuario_interno(p_id uuid,p_nombre text,p_apellidos text,p_rol text,p_permisos text[],p_etiqueta text,p_activo boolean,p_version integer,p_crear boolean,p_version_perfil integer default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform acrostella_auth.comprobar_version_perfil(p_rol,p_version_perfil);
 return acrostella_auth.guardar_usuario(p_id,p_nombre,p_apellidos,p_rol,p_permisos,p_etiqueta,p_activo,p_version,p_crear);
end $$;

create or replace function acrostella_auth.listar_usuarios() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform acrostella_auth.exigir('usuarios.ver');
 return jsonb_build_object('usuarios',coalesce((select jsonb_agg(jsonb_build_object(
  'id',u.id,'email',a.email,'nombre',u.nombre,'apellidos',u.apellidos,'rol',u.rol,
  'etiqueta',case when u.rol='personalizado' then u.etiqueta else r.nombre end,'nivel',r.nivel,'perfil_version',r.version,
  'activo',u.activo,'es_propietario',u.es_propietario,'alta_pendiente',u.alta_pendiente,'version',u.version,'created_at',u.created_at,
  'permisos',array(select p from unnest(case when u.rol='personalizado' then u.permisos else r.permisos end) p where p not like 'whatsapp.%' or u.es_propietario or u.rol='personalizado' or r.whatsapp_explicito or exists(select 1 from public.whatsapp_panel w where w.owner_id=u.id))) order by u.created_at)
  from acrostella_auth.usuarios u join auth.users a on a.id=u.id join acrostella_auth.roles r on r.id=u.rol),'[]'::jsonb),
 'perfiles',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'nombre',r.nombre,'nivel',r.nivel,'permisos',r.permisos,
   'version',r.version,'sistema',r.sistema,'usuarios',(select count(*) from acrostella_auth.usuarios u where u.rol=r.id)) order by r.nivel desc,r.nombre) from acrostella_auth.roles r),'[]'::jsonb),
 'auditoria',coalesce((select jsonb_agg(to_jsonb(h)) from (
   select l.id,l.accion,l.created_at,coalesce(nullif(concat_ws(' ',a.nombre,a.apellidos),''),'Cuenta interna') as actor,
    case when l.perfil_id is not null then coalesce(l.actual->>'nombre',l.anterior->>'nombre','Perfil')
     else coalesce(nullif(concat_ws(' ',u.nombre,u.apellidos),''),'Cuenta interna') end as usuario
   from acrostella_auth.auditoria l left join acrostella_auth.usuarios a on a.id=l.actor_id
   left join acrostella_auth.usuarios u on u.id=l.usuario_id order by l.created_at desc,l.id desc limit 30) h),'[]'::jsonb));
end $$;


revoke all on function acrostella_auth.exigir_propietario(),acrostella_auth.validar_permisos_perfil(text[]),acrostella_auth.comprobar_version_perfil(text,integer),
 acrostella_auth.guardar_perfil(text,text,text[],integer),acrostella_auth.eliminar_perfil(text,integer) from public,anon;
grant execute on function acrostella_auth.comprobar_version_perfil(text,integer),acrostella_auth.guardar_perfil(text,text,text[],integer),acrostella_auth.eliminar_perfil(text,integer) to authenticated;
revoke all on function public.guardar_perfil_usuario(text,text,text[],integer),public.eliminar_perfil_usuario(text,integer),
 public.validar_gestion_usuario(uuid,text,text[],boolean,boolean,integer),public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean,integer) from public,anon;
grant execute on function public.guardar_perfil_usuario(text,text,text[],integer),public.eliminar_perfil_usuario(text,integer),
 public.validar_gestion_usuario(uuid,text,text[],boolean,boolean,integer),public.guardar_usuario_interno(uuid,text,text,text,text[],text,boolean,integer,boolean,integer) to authenticated;
commit;
