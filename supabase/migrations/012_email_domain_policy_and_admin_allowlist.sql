create table public.admin_email_allowlist (
  email text primary key check (email = lower(btrim(email))),
  created_at timestamptz not null default now()
);

alter table public.admin_email_allowlist enable row level security;
revoke all on table public.admin_email_allowlist from public, anon, authenticated;

insert into public.admin_email_allowlist (email)
values ('raghavgaba0910@gmail.com')
on conflict (email) do nothing;

create or replace function public.enforce_auth_email_policy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(coalesce(new.email, '')));
  is_allowlisted_admin boolean;
begin
  if normalized_email = '' then
    raise exception 'An email address is required' using errcode = '23514';
  end if;

  select exists (
    select 1
    from public.admin_email_allowlist allowlist
    where allowlist.email = normalized_email
  ) into is_allowlisted_admin;

  if is_allowlisted_admin then
    new.email := normalized_email;
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('role', 'admin');
  elsif right(normalized_email, length('@coeruniversity.ac.in')) = '@coeruniversity.ac.in' then
    new.email := normalized_email;
  else
    raise exception 'Use your @coeruniversity.ac.in address, or a pre-approved administrator email'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_auth_email_policy() from public, anon, authenticated;

drop trigger if exists auth_users_email_policy_insert on auth.users;
create trigger auth_users_email_policy_insert
  before insert on auth.users
  for each row execute function public.enforce_auth_email_policy();

drop trigger if exists auth_users_email_policy_update on auth.users;
create trigger auth_users_email_policy_update
  before update of email on auth.users
  for each row execute function public.enforce_auth_email_policy();

update auth.users user_record
set raw_app_meta_data = coalesce(user_record.raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('role', 'admin')
from public.admin_email_allowlist allowlist
where lower(user_record.email) = allowlist.email;
