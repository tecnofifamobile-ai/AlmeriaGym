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
