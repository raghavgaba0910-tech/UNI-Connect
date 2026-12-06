-- Add semester (1..10) and limit year_of_study to 1..5 on public.profiles
alter table public.profiles
  add column if not exists semester smallint check (semester between 1 and 10);

update public.profiles
set year_of_study = null
where year_of_study is not null and year_of_study not between 1 and 5;

do $$
declare
  constraint_name text;
begin
  select c.conname into constraint_name
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'profiles'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%year_of_study%';

  if constraint_name is not null then
    execute format('alter table public.profiles drop constraint %I', constraint_name);
  end if;
end;
$$;

alter table public.profiles
  add constraint profiles_year_of_study_check check (year_of_study between 1 and 5);

grant select (semester) on public.profiles to authenticated;
grant insert (semester) on public.profiles to authenticated;
grant update (semester) on public.profiles to authenticated;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  raw_year text := btrim(coalesce(metadata ->> 'year_of_study', ''));
  raw_semester text := btrim(coalesce(metadata ->> 'semester', ''));
begin
  insert into public.profiles (id, display_name, roll_number, department, year_of_study, semester)
  values (
    new.id,
    left(coalesce(nullif(btrim(metadata ->> 'display_name'), ''), ''), 100),
    nullif(left(btrim(metadata ->> 'roll_number'), 40), ''),
    nullif(left(btrim(metadata ->> 'department'), 100), ''),
    case when raw_year ~ '^[1-5]$' then raw_year::smallint else null end,
    case when raw_semester ~ '^([1-9]|10)$' then raw_semester::smallint else null end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

