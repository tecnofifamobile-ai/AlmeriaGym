-- Verificación transaccional: ninguna ficha, anotación ni notificación persiste.
begin;
select set_config('test.autor', (select id::text from auth.users where not is_anonymous order by id limit 1), true);
select set_config('test.otro', (select id::text from auth.users where not is_anonymous order by id offset 1 limit 1), true);
do $$ declare alumno uuid; begin
 insert into public.gimnastas(nombre,apellidos,fecha_nacimiento,genero,activo,en_prueba,max_dias_prueba,matricula_realizada)
 values('Prueba transaccional','Expediente','2010-01-01','F',true,false,2,false) returning id into alumno;
 perform set_config('test.alumno',alumno::text,true);
 if (select count(*) from public.gimnasta_expediente_eventos where gimnasta_id=alumno)<>1 then raise exception 'No se auditó la creación'; end if;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('test.autor'),'role','authenticated','is_anonymous',false)::text,true);
set local role authenticated;
do $$ declare nota uuid; begin
 nota:=public.guardar_observacion_expediente(current_setting('test.alumno')::uuid,'Primera versión','Autora de prueba');
 perform set_config('test.nota',nota::text,true);
 if not exists(select 1 from public.gimnasta_observaciones where id=nota and autor_id=auth.uid() and version=1) then raise exception 'Autor o versión incorrectos'; end if;
 if (select count(*) from public.gimnasta_expediente_eventos where gimnasta_id=current_setting('test.alumno')::uuid)<>1 then raise exception 'Una nota modificó la ficha'; end if;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('test.otro'),'role','authenticated','is_anonymous',false)::text,true);
do $$ begin
 if not exists(select 1 from public.gimnasta_observaciones where id=current_setting('test.nota')::uuid) then raise exception 'El equipo no puede consultar'; end if;
 begin
  perform public.guardar_observacion_expediente(current_setting('test.alumno')::uuid,'Cambio ajeno','Otra persona',current_setting('test.nota')::uuid,1);
  raise exception 'Se permitió editar una nota ajena';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.gimnasta_observaciones(gimnasta_id,contenido,autor_id,autor_nombre) values(current_setting('test.alumno')::uuid,'Falsificada',current_setting('test.autor')::uuid,'Falso');
  raise exception 'Se permitió falsear el autor';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('test.autor'),'role','authenticated','is_anonymous',false)::text,true);
do $$ begin
 perform public.guardar_observacion_expediente(current_setting('test.alumno')::uuid,'Segunda versión','Autora de prueba',current_setting('test.nota')::uuid,1);
 if not exists(select 1 from public.gimnasta_observacion_revisiones where observacion_id=current_setting('test.nota')::uuid and contenido='Primera versión' and version=1) then raise exception 'Revisión perdida'; end if;
 begin
  perform public.guardar_observacion_expediente(current_setting('test.alumno')::uuid,'Sobrescritura','Autora de prueba',current_setting('test.nota')::uuid,1);
  raise exception 'Se permitió sobrescribir una versión obsoleta';
 exception when serialization_failure then null; end;
 perform public.guardar_observacion_expediente(current_setting('test.alumno')::uuid,'','Autora de prueba',current_setting('test.nota')::uuid,2,'Anulación de prueba');
 if not exists(select 1 from public.gimnasta_observaciones where id=current_setting('test.nota')::uuid and anulada and version=3 and contenido='Segunda versión') then raise exception 'Anulación no trazable'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform 1 from public.gimnasta_observaciones; raise exception 'Acceso anónimo permitido'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_table_privilege('acrostella_whatsapp_reader','public.gimnasta_observaciones','SELECT') then raise exception 'Observaciones expuestas a WhatsApp'; end if;
end $$;
delete from public.gimnastas where id=current_setting('test.alumno')::uuid;
do $$ begin
 if exists(select 1 from public.gimnasta_observaciones where id=current_setting('test.nota')::uuid) or exists(select 1 from public.gimnasta_observacion_revisiones where observacion_id=current_setting('test.nota')::uuid) then raise exception 'Cascada incompleta'; end if;
end $$;
rollback;
select (select count(*) from public.gimnastas) gimnastas,
 (select count(*) from public.grupo_gimnastas) matriculas,
 (select count(*) from public.asistencias) asistencias,
 (select count(*) from public.gimnasta_observaciones) anotaciones;
