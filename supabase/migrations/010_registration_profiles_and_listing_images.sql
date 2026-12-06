create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  raw_year text := coalesce(new.raw_user_meta_data ->> 'year_of_study', '');
begin
  insert into public.profiles (id, display_name, roll_number, department, year_of_study)
  values (
    new.id,
    left(coalesce(nullif(btrim(metadata ->> 'display_name'), ''), ''), 100),
    nullif(left(btrim(metadata ->> 'roll_number'), 40), ''),
    nullif(left(btrim(metadata ->> 'department'), 100), ''),
    case when raw_year ~ '^[1-8]$' then raw_year::smallint else null end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke update (display_name) on public.profiles from authenticated;
grant update (roll_number, department, year_of_study) on public.profiles to authenticated;

alter table public.lost_found_posts add column if not exists image_path text;
alter table public.accommodation_listings add column if not exists image_path text;

grant select (image_path) on public.lost_found_posts to authenticated;
grant insert (image_path) on public.lost_found_posts to authenticated;
grant select (image_path) on public.accommodation_listings to authenticated;
grant insert (image_path) on public.accommodation_listings to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'campus-listing-images',
  'campus-listing-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "listing_images_owner_upload" on storage.objects;
create policy "listing_images_owner_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'campus-listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
