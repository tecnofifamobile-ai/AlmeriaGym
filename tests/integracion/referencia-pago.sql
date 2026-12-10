-- Controles ficticios, sin fichas, matrículas ni eventos de WhatsApp. Todo se revierte.
begin;
do $$
declare base public.controles_modificaciones%rowtype; nuevo uuid:=gen_random_uuid(); rechazado boolean;
begin
 select * into base from public.controles_modificaciones where estado='aplicado' order by aplicado_at desc limit 1;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',base.creado_por,'is_anonymous',false)::text,true);
 insert into public.controles_modificaciones(id,grupo_id,base_id,tipo,estado,referencia,datos,creado_por)
 values(nuevo,base.grupo_id,base.id,'modificaciones','borrador','Comprobación temporal del pago anterior',
  (base.datos-'pagoAnterior')||jsonb_build_object('mes','2026-11','fecha','2026-10-30','revisionBajas',1,'antecedentes',
   (select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'situacion',a.datos->'situacion')),'[]'::jsonb)
    from public.control_modificaciones_antecedentes a where a.referencia_id=base.id)),base.creado_por);
 rechazado:=false;
 begin perform acrostella_controles.confirmar(nuevo);
 exception when raise_exception then
  if sqlerrm not like 'Prepara un control nuevo con los importes%' then raise; end if;
  rechazado:=true;
 end;
 if not rechazado then raise exception 'Se admitió un borrador sin referencia del pago'; end if;
 update public.controles_modificaciones set datos=datos||jsonb_build_object('pagoAnterior',
  jsonb_build_object('version',1,'controlId',gen_random_uuid(),'periodo',base.referencia,'importes','{}'::jsonb)) where id=nuevo;
 rechazado:=false;
 begin perform acrostella_controles.confirmar(nuevo);
 exception when raise_exception then
  if sqlerrm not like 'Prepara un control nuevo con los importes%' then raise; end if;
  rechazado:=true;
 end;
 if not rechazado then raise exception 'Se admitió la referencia de otro control'; end if;
 update public.controles_modificaciones set datos=jsonb_set(datos,'{pagoAnterior,controlId}',to_jsonb(base.id::text)) where id=nuevo;
 perform acrostella_controles.confirmar(nuevo);
 perform acrostella_controles.confirmar(nuevo);
 if not exists(select 1 from public.controles_modificaciones where id=nuevo and estado='aplicado') then
  raise exception 'No se admitió el control válido'; end if;
end $$;
rollback;
