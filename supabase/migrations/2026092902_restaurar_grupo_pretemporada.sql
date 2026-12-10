begin;

with grupo_pretemporada as (
  select g.id
  from public.grupos g
  where (
      g.nombre ilike '%pretemporada%'
      or g.nombre ilike '%pre-temporada%'
      or g.nombre ilike '%previo de temporada%'
      or g.nombre ilike '%previa de temporada%'
    )
    and exists (
      select 1
      from public.grupo_gimnastas gg
      where gg.grupo_id = g.id
    )
  order by g.created_at
  limit 1
)
update public.grupos g
set nombre = 'Grupo de Pretemporada',
    padre_id = null,
    estado = 'activo',
    fecha_inicio = date '2026-09-01',
    fecha_fin = date '2026-09-15'
from grupo_pretemporada objetivo
where g.id = objetivo.id;

update public.grupos
set fecha_inicio = date '2026-09-16',
    fecha_fin = date '2027-06-30'
where estado <> 'archivado'
  and (
    nombre ilike 'Escuela %'
    or nombre ilike '%Tecnificación%'
  );

commit;
