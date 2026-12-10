-- One optional additional contact; preserve existing numbers, rosters and permissions.
alter table public.gimnastas add column telefono_secundario text
  constraint gimnastas_telefono_secundario_formato check (
    telefono_secundario is null or (
      char_length(telefono_secundario) <= 20
      and telefono_secundario ~ '^\+?[0-9 ()-]+$'
      and char_length(regexp_replace(telefono_secundario, '[^0-9]', '', 'g')) between 7 and 15
    )
  );
comment on column public.gimnastas.telefono_secundario is 'Un único teléfono secundario opcional del tutor o gimnasta.';
