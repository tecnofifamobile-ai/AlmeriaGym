-- Indices recomendados por el asesor de rendimiento de Supabase para las
-- claves foraneas usadas en conjuntos y analisis.
create index if not exists analisis_categoria_id_idx
  on public.analisis (categoria_id);
create index if not exists analisis_modalidad_id_idx
  on public.analisis (modalidad_id);
create index if not exists analisis_gimnastas_gimnasta_id_idx
  on public.analisis_gimnastas (gimnasta_id);
create index if not exists conjuntos_categoria_id_idx
  on public.conjuntos (categoria_id);
create index if not exists conjuntos_modalidad_id_idx
  on public.conjuntos (modalidad_id);
create index if not exists conjuntos_temporada_id_idx
  on public.conjuntos (temporada_id);
create index if not exists conjuntos_gimnastas_gimnasta_id_idx
  on public.conjuntos_gimnastas (gimnasta_id);
