-- Skill Relay schema: profiles, posts, connections with RLS and Realtime.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 32),
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  kind text not null check (kind in ('need', 'offer')),
  category text not null check (category in ('supabase', 'database', 'frontend', 'ai', 'devops', 'data', 'product', 'other')),
  title text not null check (char_length(btrim(title)) between 3 and 80),
  description text not null default '' check (char_length(description) <= 500),
  availability text not null check (availability in ('now', '30min')),
  meetup_hint text check (meetup_hint is null or char_length(meetup_hint) <= 80),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '4 hours',
  constraint posts_owner_id_fkey foreign key (owner_id) references public.profiles (id) on delete cascade
);

create index posts_open_created_idx on public.posts (created_at desc) where status = 'open';
create index posts_owner_idx on public.posts (owner_id);

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  initiator_id uuid not null default auth.uid(),
  -- Copied from posts.owner_id by trigger; never trusted from the client.
  post_owner_id uuid not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint connections_initiator_id_fkey foreign key (initiator_id) references public.profiles (id) on delete cascade,
  constraint connections_post_owner_id_fkey foreign key (post_owner_id) references public.profiles (id) on delete cascade,
  constraint connections_one_per_user_per_post unique (post_id, initiator_id),
  constraint connections_not_self check (initiator_id <> post_owner_id)
);

create index connections_owner_idx on public.connections (post_owner_id);
create index connections_initiator_idx on public.connections (initiator_id);

create function public.connections_set_post_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.owner_id into new.post_owner_id from public.posts p where p.id = new.post_id;
  if new.post_owner_id is null then
    raise exception 'post not found';
  end if;
  return new;
end;
$$;

create trigger connections_set_post_owner
before insert on public.connections
for each row execute function public.connections_set_post_owner();

create function public.connections_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger connections_touch_updated_at
before update on public.connections
for each row execute function public.connections_touch_updated_at();

revoke execute on function public.connections_set_post_owner() from public, anon, authenticated;
revoke execute on function public.connections_touch_updated_at() from public, anon, authenticated;

-- Privileges: no anon access; authenticated (including anonymous sign-ins) only touch writable columns.
revoke all on public.profiles, public.posts, public.connections from anon, authenticated;

grant select on public.profiles, public.posts, public.connections to authenticated;
grant insert (id, display_name) on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert (kind, category, title, description, availability, meetup_hint) on public.posts to authenticated;
grant update (kind, category, title, description, availability, meetup_hint, status) on public.posts to authenticated;
grant insert (post_id) on public.connections to authenticated;
grant update (status) on public.connections to authenticated;

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.connections enable row level security;

create policy "Participants can read profiles"
on public.profiles for select to authenticated
using (true);

create policy "Users create their own profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()));

create policy "Users update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Read active, own or connected posts"
on public.posts for select to authenticated
using (
  (status = 'open' and expires_at > now())
  or owner_id = (select auth.uid())
  or exists (
    select 1 from public.connections c
    where c.post_id = posts.id and c.initiator_id = (select auth.uid())
  )
);

create policy "Users create posts as themselves"
on public.posts for insert to authenticated
with check (owner_id = (select auth.uid()));

create policy "Users update their own posts"
on public.posts for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Initiator and post owner read a connection"
on public.connections for select to authenticated
using (initiator_id = (select auth.uid()) or post_owner_id = (select auth.uid()));

create policy "Users request connections on open posts of others"
on public.connections for insert to authenticated
with check (
  initiator_id = (select auth.uid())
  and post_owner_id <> (select auth.uid())
  and status = 'pending'
  and exists (
    select 1 from public.posts p
    where p.id = connections.post_id and p.status = 'open' and p.expires_at > now()
  )
);

create policy "Post owner accepts or declines"
on public.connections for update to authenticated
using (post_owner_id = (select auth.uid()))
with check (post_owner_id = (select auth.uid()) and status in ('accepted', 'declined'));

-- Realtime (Postgres Changes respects the SELECT policies above)
alter publication supabase_realtime add table public.posts, public.connections;
