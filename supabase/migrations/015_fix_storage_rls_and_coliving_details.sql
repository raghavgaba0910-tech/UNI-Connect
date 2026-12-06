-- 1. Fix storage.objects RLS policies that directly queried public.complaints.user_id
--    as authenticated (blocked by column-level REVOKE SELECT (user_id) in migration 003,
--    which broke uploads across storage buckets including campus-listing-images).
create or replace function public.owns_complaint_folder(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (storage.foldername(object_name))[1] = (select auth.uid())::text
    and exists (
      select 1
      from public.complaints c
      where c.id::text = (storage.foldername(object_name))[2]
        and c.user_id = (select auth.uid())
    );
$$;

revoke all on function public.owns_complaint_folder(text) from public, anon;
grant execute on function public.owns_complaint_folder(text) to authenticated;

drop policy if exists "complaint_evidence_owner_upload" on storage.objects;
create policy "complaint_evidence_owner_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'complaint-evidence'
    and (select public.owns_complaint_folder(name))
  );

drop policy if exists "complaint_evidence_owner_or_staff_read" on storage.objects;
create policy "complaint_evidence_owner_or_staff_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'complaint-evidence'
    and (
      (select public.owns_complaint_folder(name))
      or (select public.current_app_role()) in ('admin', 'moderator')
    )
  );

drop policy if exists "listing_images_owner_upload" on storage.objects;
create policy "listing_images_owner_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'campus-listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 2. Add room details and contact details to CoLiving (accommodation_listings)
alter table public.accommodation_listings
  add column if not exists room_sharing text not null default 'double'
    check (room_sharing in ('single', 'double', 'triple', 'quad_plus', 'entire')),
  add column if not exists room_details text not null default '',
  add column if not exists contact_name text not null default '',
  add column if not exists contact_phone text not null default '';

grant select (room_sharing, room_details, contact_name, contact_phone)
  on public.accommodation_listings to authenticated;
grant insert (room_sharing, room_details, contact_name, contact_phone)
  on public.accommodation_listings to authenticated;

