-- posts and connections policies referenced each other (42P17); check requests via a definer function instead.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.has_requested_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.connections c
    where c.post_id = p_post_id and c.initiator_id = (select auth.uid())
  );
$$;

revoke execute on function private.has_requested_post(uuid) from public, anon;
grant execute on function private.has_requested_post(uuid) to authenticated;

drop policy "Read active, own or connected posts" on public.posts;

create policy "Read active, own or connected posts"
on public.posts for select to authenticated
using (
  (status = 'open' and expires_at > now())
  or owner_id = (select auth.uid())
  or private.has_requested_post(id)
);
