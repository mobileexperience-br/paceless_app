-- A name needs at least one letter, so digits-only values like 12345 are rejected.
create or replace function public.profile_name_valid(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is null or (
    value !~ '[[:cntrl:]]'
    and value !~ '[؜᠎​‎‏‪-‮⁠-⁯﻿-\U000E0000-\U000E007F\U000F0000-\U0010FFFF]'
    and value ~ '[[:alpha:]]'
  );
$$;
