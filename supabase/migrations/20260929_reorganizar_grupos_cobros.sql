begin;

insert into public.grupos (nombre, sede, entrenador, dias, horarios, estado)
select 'Grupo de Club', 'Club Stella Maris', 'Responsable de ejemplo', '[]'::jsonb, '{}'::jsonb, 'activo'
where not exists (select 1 from public.grupos where nombre = 'Grupo de Club');

insert into public.grupos (nombre, sede, entrenador, dias, horarios, estado)
select 'Grupo de Escuela', 'Escuela Stella Maris', 'Responsable de ejemplo', '[]'::jsonb, '{}'::jsonb, 'activo'
where not exists (select 1 from public.grupos where nombre = 'Grupo de Escuela');

update public.grupos grupo
set padre_id = (select id from public.grupos where nombre = 'Grupo de Escuela' order by created_at limit 1)
where grupo.padre_id is null
  and grupo.nombre like 'Escuela %'
  and grupo.nombre <> 'Grupo de Escuela';

update public.grupos grupo
set padre_id = (select id from public.grupos where nombre = 'Grupo de Club' order by created_at limit 1)
where grupo.padre_id is null
  and (grupo.nombre ilike '%Tecnificación%' or grupo.nombre ilike '%Pretemporada%')
  and grupo.nombre <> 'Grupo de Club';

update public.grupos
set dias = '["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"]'::jsonb
where nombre = 'Grupo de Club';

update public.grupos
set dias = '["Lunes","Martes","Miércoles","Jueves","Viernes"]'::jsonb
where nombre = 'Grupo de Escuela';

with asignaciones_subgrupo as (
  select
    padre.id as grupo_padre_id,
    gg.gimnasta_id,
    gg.hora_inicio,
    gg.hora_fin,
    case
      when jsonb_typeof(gg.horarios) = 'object' and gg.horarios <> '{}'::jsonb then gg.horarios
      else coalesce(subgrupo.horarios, '{}'::jsonb)
    end as horarios
  from public.grupo_gimnastas gg
  join public.grupos subgrupo on subgrupo.id = gg.grupo_id
  join public.grupos padre on padre.id = subgrupo.padre_id
  join public.grupos categoria on categoria.id = padre.padre_id
  where categoria.nombre in ('Grupo de Club', 'Grupo de Escuela')
)
insert into public.grupo_gimnastas (grupo_id, gimnasta_id, hora_inicio, hora_fin, horarios)
select grupo_padre_id, gimnasta_id, hora_inicio, hora_fin, horarios
from asignaciones_subgrupo
on conflict (grupo_id, gimnasta_id) do update
set hora_inicio = excluded.hora_inicio,
    hora_fin = excluded.hora_fin,
    horarios = excluded.horarios;

delete from public.grupo_gimnastas gg
using public.grupos subgrupo, public.grupos padre, public.grupos categoria
where gg.grupo_id = subgrupo.id
  and subgrupo.padre_id = padre.id
  and padre.padre_id = categoria.id
  and categoria.nombre in ('Grupo de Club', 'Grupo de Escuela');

update public.grupos subgrupo
set estado = 'archivado'
from public.grupos padre, public.grupos categoria
where subgrupo.padre_id = padre.id
  and padre.padre_id = categoria.id
  and categoria.nombre in ('Grupo de Club', 'Grupo de Escuela');

commit;
