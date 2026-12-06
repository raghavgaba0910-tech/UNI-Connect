-- Remove the known legacy email-domain trigger and any leftover auth.users trigger
-- whose function rejects non-@coeruniversity.ac.in signups, while preserving
-- migration 012's allowlist-aware policy triggers.
drop trigger if exists restrict_email_domain_on_signup on auth.users;

do $$
declare
  legacy_trigger record;
begin
  for legacy_trigger in
    select t.tgname
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_proc p on p.oid = t.tgfoid
    where n.nspname = 'auth'
      and c.relname = 'users'
      and not t.tgisinternal
      and t.tgname not in (
        'auth_users_email_policy_insert',
        'auth_users_email_policy_update',
        'on_auth_user_created'
      )
      and pg_get_functiondef(p.oid) ilike '%Only signups from @coeruniversity.ac.in are permitted%'
  loop
    execute format('drop trigger if exists %I on auth.users', legacy_trigger.tgname);
  end loop;
end;
$$;
