-- Fichas ficticias de AlmeriaGym. Sin teléfonos, documentos ni fotos.
begin;

insert into public.grupos (id, nombre, sede, entrenador, dias, horarios)
values (
  'a1b20000-0000-4000-8000-000000000001', 'Grupo de Escuela · Demo', 'Pabellón de ejemplo',
  'Equipo de pruebas', '["Martes", "Jueves"]',
  '{"Martes":{"hora_inicio":"17:00","hora_fin":"18:00"},"Jueves":{"hora_inicio":"17:00","hora_fin":"18:00"}}'
)
on conflict (id) do nothing;

with altas as (
  insert into public.gimnastas (id, nombre, apellidos, fecha_nacimiento, genero, matricula_realizada, notas)
  values
    ('a1b20000-0000-4000-8000-000000000011', 'Fernando', 'Arraez', '2015-03-17', 'M', true, 'Ficha de prueba.'),
    ('a1b20000-0000-4000-8000-000000000012', 'Lucas', 'Berenguel', '2016-05-21', 'M', true, 'Ficha de prueba.'),
    ('a1b20000-0000-4000-8000-000000000013', 'Miguel', 'Rubí', '2015-11-06', 'M', true, 'Ficha de prueba.'),
    ('a1b20000-0000-4000-8000-000000000014', 'Adrián', 'Payán', '2016-08-12', 'M', true, 'Ficha de prueba.')
  on conflict (id) do nothing
  returning id
)
insert into public.grupo_gimnastas (grupo_id, gimnasta_id)
select 'a1b20000-0000-4000-8000-000000000001', id from altas
on conflict (grupo_id, gimnasta_id) do nothing;

commit;
