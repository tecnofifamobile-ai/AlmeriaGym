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
