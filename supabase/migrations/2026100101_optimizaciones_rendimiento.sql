-- Indices para las lecturas mas frecuentes de gimnastas, grupos y asistencia.
create index if not exists gimnastas_activo_apellidos_nombre_idx
  on public.gimnastas (activo, apellidos, nombre);

create index if not exists grupo_gimnastas_gimnasta_id_idx
  on public.grupo_gimnastas (gimnasta_id);

create index if not exists grupos_estado_padre_id_idx
  on public.grupos (estado, padre_id);

create index if not exists asistencias_gimnasta_estado_idx
  on public.asistencias (gimnasta_id, estado);

-- Devuelve solo el agregado necesario para los limites de prueba. Evita
-- transferir todas las filas de asistencia y contarlas en el servidor web.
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
