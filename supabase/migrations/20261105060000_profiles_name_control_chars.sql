update public.profiles
set name = nullif(
  regexp_replace(
    regexp_replace(name, '[[:cntrl:]]+', ' ', 'g'),
    '^[[:space:][:cntrl:]​-‍⁠﻿⠀　]+|[[:space:][:cntrl:]​-‍⁠﻿⠀　]+$',
    '',
    'g'
  ),
  ''
)
where name ~ '[[:cntrl:]]'
  or name ~ '^[[:space:][:cntrl:]​-‍⁠﻿⠀　]'
  or name ~ '[[:space:][:cntrl:]​-‍⁠﻿⠀　]$';

update public.profiles
set name = null
where name is not null
  and char_length(regexp_replace(name, '[[:space:][:cntrl:]​-‍⁠﻿⠀　ㅤ­͏؜឴឵᠋-᠏‎‏‪-‮⁠-⁯︀-️﻿￹-￻̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-︯]', '', 'g')) = 0;

alter table public.profiles drop constraint if exists profiles_name_not_blank_check;

alter table public.profiles
  add constraint profiles_name_not_blank_check check (
    name is null
    or (
      name !~ '[[:cntrl:]]'
      and char_length(regexp_replace(name, '[[:space:][:cntrl:]​-‍⁠﻿⠀　ㅤ­͏؜឴឵᠋-᠏‎‏‪-‮⁠-⁯︀-️﻿￹-￻̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-︯]', '', 'g')) > 0
    )
  );

create or replace function public.profiles_trim_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name is not null then
    new.name := regexp_replace(
      new.name,
      '^[[:space:][:cntrl:]​-‍⁠﻿⠀　]+|[[:space:][:cntrl:]​-‍⁠﻿⠀　]+$',
      '',
      'g'
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.profiles_validate_cpf() from public, anon, authenticated;
