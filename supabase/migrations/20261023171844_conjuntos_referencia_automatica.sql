-- Additive: UUIDs, historical names and membership relations stay intact.
-- ALWAYS rejects client-supplied insert values; UNIQUE also protects against
-- sequence resets. Deleting a conjunto does not recycle its number.
alter table public.conjuntos
  add column numero integer generated always as identity;

alter table public.conjuntos
  add constraint conjuntos_numero_key unique (numero);

comment on column public.conjuntos.numero is
  'Automatic global reference AC-001. Never derive from row counts or recycle.';
