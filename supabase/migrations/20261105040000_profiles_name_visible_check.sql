update public.profiles
set name = null
where name is not null
  and char_length(regexp_replace(name, '[[:space:][:cntrl:] ​-‍⁠﻿⠀　]', '', 'g')) = 0;

alter table public.profiles drop constraint if exists profiles_name_not_blank_check;

alter table public.profiles
  add constraint profiles_name_not_blank_check check (
    name is null
    or char_length(regexp_replace(name, '[[:space:][:cntrl:] ​-‍⁠﻿⠀　]', '', 'g')) > 0
  );
