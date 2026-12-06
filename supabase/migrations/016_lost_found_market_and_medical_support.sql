-- 1. Add contact details to Lost & Found posts
alter table public.lost_found_posts
  add column if not exists contact_name text not null default '',
  add column if not exists contact_phone text not null default '';

grant select (contact_name, contact_phone) on public.lost_found_posts to authenticated;
grant insert (contact_name, contact_phone) on public.lost_found_posts to authenticated;

-- 2. Add item photo and contact details to UniMarket listings
alter table public.marketplace_listings
  add column if not exists image_path text,
  add column if not exists contact_name text not null default '',
  add column if not exists contact_phone text not null default '';

grant select (image_path, contact_name, contact_phone) on public.marketplace_listings to authenticated;
grant insert (image_path, contact_name, contact_phone) on public.marketplace_listings to authenticated;

-- 3. Add medicine and hospital support options to support_type enum
alter type public.support_type add value if not exists 'medicines';
alter type public.support_type add value if not exists 'hospital';

