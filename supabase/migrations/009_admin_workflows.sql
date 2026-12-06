-- Restrict complaint status changes to authenticated users covered by the staff RLS policy.
grant update (status) on public.complaints to authenticated;
