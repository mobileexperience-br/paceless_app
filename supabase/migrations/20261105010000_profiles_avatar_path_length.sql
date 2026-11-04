alter table public.profiles drop constraint if exists profiles_avatar_path_length_check;

alter table public.profiles
  add constraint profiles_avatar_path_length_check
    check (avatar_path is null or char_length(avatar_path) <= 255) not valid;
