-- Add contact details to private student support requests so admins can reach the student
alter table public.support_requests
  add column if not exists contact_name text not null default '',
  add column if not exists contact_phone text not null default '';

grant select (contact_name, contact_phone) on public.support_requests to authenticated;
grant insert (contact_name, contact_phone) on public.support_requests to authenticated;

