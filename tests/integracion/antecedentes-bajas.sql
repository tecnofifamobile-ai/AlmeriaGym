-- Verificación transaccional: los datos ficticios y sus avisos se revierten al final.
begin;
do $$
declare alumno uuid:=gen_random_uuid(); sin_grupo uuid:=gen_random_uuid(); grupo uuid;
  categoria uuid; base uuid; control uuid:=gen_random_uuid(); autor uuid:=gen_random_uuid(); total integer;
begin
  select id,padre_id into grupo,categoria from public.grupos where nombre='Escuela M&J';
  select id into base from public.controles_modificaciones where grupo_id=categoria and tipo='base';
  insert into public.gimnastas(id,nombre,apellidos,fecha_nacimiento,genero,telefono)
  values(alumno,'Prueba temporal','Auditoría de bajas','2015-01-01','F','600000001'),
        (sin_grupo,'Sin matrícula temporal','Auditoría de bajas','2015-01-01','F',null);
  insert into public.grupo_gimnastas(grupo_id,gimnasta_id,horarios)
  values(grupo,alumno,'{"Martes":{"hora_inicio":"16:00","hora_fin":"17:00"}}'::jsonb);
  insert into public.controles_modificaciones(id,grupo_id,base_id,tipo,estado,referencia,datos,creado_por,aplicado_at,aplicado_por)
  values(control,categoria,base,'modificaciones','aplicado','Referencia ficticia temporal',
    jsonb_build_object('version',1,'filas',jsonb_build_array(jsonb_build_object('id',alumno::text,
      'nombre','Auditoría de bajas, Prueba temporal','minutos',60,'precio',30,'activo',true,'prueba',false))),
    autor,clock_timestamp(),autor);
  delete from public.gimnastas where id in (alumno,sin_grupo);
  select count(*) into total from public.control_modificaciones_antecedentes
    where gimnasta_id=alumno and referencia_id=control and datos->'situacion'->>'id'=alumno::text
      and datos->'perfil'->>'nombre'='Prueba temporal' and jsonb_array_length(datos->'matriculas')=1;
  if total<>1 then raise exception 'No se conservó la referencia, identidad y matrícula'; end if;
  select count(*) into total from public.control_modificaciones_antecedentes where gimnasta_id=sin_grupo and grupo_id is null;
  if total<>1 then raise exception 'Se perdió una ficha sin matrícula'; end if;
  if has_table_privilege('anon','public.control_modificaciones_antecedentes','select')
    or has_table_privilege('authenticated','public.control_modificaciones_antecedentes','insert')
    or has_table_privilege('authenticated','public.control_modificaciones_antecedentes','update')
    or has_table_privilege('authenticated','public.control_modificaciones_antecedentes','delete') then
    raise exception 'Permisos inesperados';
  end if;
end $$;
do $$
declare referencia public.controles_modificaciones%rowtype; control uuid:=gen_random_uuid(); rechazado boolean;
begin
  select c.* into referencia from public.controles_modificaciones c
  where c.estado='aplicado' and exists(select 1 from public.control_modificaciones_antecedentes a where a.referencia_id=c.id and a.motivo='documento')
  order by c.aplicado_at desc limit 1;
  if referencia.id is null then raise exception 'Falta referencia documentada para la prueba de confirmación'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',referencia.creado_por,'is_anonymous',false)::text,true);
  insert into public.controles_modificaciones(id,grupo_id,base_id,tipo,estado,referencia,datos,creado_por)
  values(control,referencia.grupo_id,referencia.id,'modificaciones','borrador','Borrador ficticio de auditoría',
    (referencia.datos-'revisionBajas'-'antecedentes')||jsonb_build_object('fecha','2026-10-29','pagoAnterior',jsonb_build_object('version',1,'controlId',referencia.id,'periodo',referencia.referencia,'importes','{}'::jsonb)),referencia.creado_por);
  rechazado:=false;
  begin perform acrostella_controles.confirmar(control);
  exception when raise_exception then
    if sqlerrm not like 'Los antecedentes han cambiado.%' then raise; end if;
    rechazado:=true;
  end;
  if not rechazado then raise exception 'Se admitió un borrador anterior a la revisión de bajas'; end if;
  update public.controles_modificaciones set datos=datos||'{"revisionBajas":1}'::jsonb where id=control;
  rechazado:=false;
  begin perform acrostella_controles.confirmar(control);
  exception when raise_exception then
    if sqlerrm not like 'Los antecedentes han cambiado.%' then raise; end if;
    rechazado:=true;
  end;
  if not rechazado then raise exception 'Se admitió un borrador que omite la evidencia recuperada'; end if;
  update public.controles_modificaciones set datos=datos||jsonb_build_object('antecedentes',
    (select jsonb_agg(jsonb_build_object('id',a.id,'situacion',jsonb_set(a.datos->'situacion','{precio}','-1'::jsonb))) from public.control_modificaciones_antecedentes a where a.referencia_id=referencia.id)) where id=control;
  rechazado:=false;
  begin perform acrostella_controles.confirmar(control);
  exception when raise_exception then
    if sqlerrm not like 'Los antecedentes han cambiado.%' then raise; end if;
    rechazado:=true;
  end;
  if not rechazado then raise exception 'Se admitió una cuota antigua con el mismo identificador de evidencia'; end if;
  update public.controles_modificaciones set datos=datos||jsonb_build_object('antecedentes',
    (select jsonb_agg(jsonb_build_object('id',a.id,'situacion',a.datos->'situacion')) from public.control_modificaciones_antecedentes a where a.referencia_id=referencia.id)) where id=control;
  perform acrostella_controles.confirmar(control);
  perform acrostella_controles.confirmar(control);
  if not exists(select 1 from public.controles_modificaciones where id=control and estado='aplicado') then
    raise exception 'No se pudo confirmar el borrador completo'; end if;
end $$;
rollback;
