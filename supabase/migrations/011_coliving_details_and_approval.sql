do $$
begin
  create type public.accommodation_gender_preference as enum ('girls', 'boys', 'both');
exception
  when duplicate_object then null;
end;
$$;

alter table public.accommodation_listings
  add column if not exists address text not null default '',
  add column if not exists gender_preference public.accommodation_gender_preference not null default 'both';

grant select (address, gender_preference) on public.accommodation_listings to authenticated;
grant insert (address, gender_preference) on public.accommodation_listings to authenticated;

create or replace function public.review_accommodation_listing(p_listing_id uuid, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  reviewed_id uuid;
  reviewed_status text;
  reviewed_verified boolean;
begin
  if auth.uid() is null or public.current_app_role() <> 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_approve is null then
    raise exception 'A review decision is required' using errcode = '22023';
  end if;

  update public.accommodation_listings
  set is_verified = p_approve,
      status = case when p_approve then 'active' else 'hidden' end
  where id = p_listing_id
    and not is_verified
    and status = 'active'
  returning id, status, is_verified into reviewed_id, reviewed_status, reviewed_verified;

  if reviewed_id is null then
    raise exception 'Pending accommodation listing not found' using errcode = 'P0002';
  end if;

  insert into public.admin_audit_logs (admin_id, action, target_type, target_id, details)
  values (
    auth.uid(),
    case when p_approve then 'accommodation_approved' else 'accommodation_rejected' end,
    'accommodation',
    reviewed_id,
    jsonb_build_object('status', reviewed_status, 'is_verified', reviewed_verified)
  );

  return jsonb_build_object('id', reviewed_id, 'status', reviewed_status, 'is_verified', reviewed_verified);
end;
$$;

revoke all on function public.review_accommodation_listing(uuid, boolean) from public, anon, authenticated;
grant execute on function public.review_accommodation_listing(uuid, boolean) to authenticated;
