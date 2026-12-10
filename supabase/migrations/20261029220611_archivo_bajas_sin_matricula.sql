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
