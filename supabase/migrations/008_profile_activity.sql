grant update (roll_number) on public.profiles to authenticated;

-- The function accepts no user ID; auth.uid() always scopes results to the caller.
create or replace function public.get_my_profile_activity()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with activity as (
    select 'community'::text as kind, h.title::text as title, h.status::text as status, h.created_at
    from public.help_requests h
    where h.user_id = (select auth.uid())

    union all

    select 'lost_found'::text, p.item_name::text, p.status::text, p.created_at
    from public.lost_found_posts p
    where p.user_id = (select auth.uid())

    union all

    select 'lost_found_claim'::text, 'Claim: ' || p.item_name, c.status::text, c.created_at
    from public.lost_found_claims c
    join public.lost_found_posts p on p.id = c.post_id
    where c.claimant_id = (select auth.uid())

    union all

    select 'safety'::text, c.title::text, c.status::text, c.created_at
    from public.complaints c
    where c.user_id = (select auth.uid())

    union all

    select 'support'::text, s.type::text || ' support request', s.status::text, s.created_at
    from public.support_requests s
    where s.user_id = (select auth.uid())

    union all

    select 'accommodation'::text, a.title::text, a.status::text, a.created_at
    from public.accommodation_listings a
    where a.owner_id = (select auth.uid())

    union all

    select 'marketplace'::text, m.title::text, case when m.is_sold then 'sold' else m.status end, m.created_at
    from public.marketplace_listings m
    where m.seller_id = (select auth.uid())
  ),
  recent_activity as (
    select kind, title, status, created_at
    from activity
    order by created_at desc
    limit 30
  ),
  activity_counts as (
    select kind, count(*) as total
    from activity
    group by kind
  )
  select jsonb_build_object(
    'counts',
    coalesce(
      (select jsonb_object_agg(kind, total) from activity_counts),
      '{}'::jsonb
    ),
    'items',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'kind', kind,
            'title', title,
            'status', status,
            'createdAt', created_at
          )
          order by created_at desc
        )
        from recent_activity
      ),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.get_my_profile_activity() from public, anon, authenticated;
grant execute on function public.get_my_profile_activity() to authenticated;
