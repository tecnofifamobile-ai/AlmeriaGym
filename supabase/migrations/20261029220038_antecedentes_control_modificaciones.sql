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
