-- Run this entire file in Supabase -> SQL Editor.
-- Before running, create your owner account in Supabase Authentication -> Users.
-- Replace YOUR-OWNER-USER-UUID below with that user's UUID.

create extension if not exists pgcrypto;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  photos jsonb not null default '[]'::jsonb,
  caption text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  visitor_id text not null,
  created_at timestamptz not null default now(),
  unique(post_id, visitor_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  display_name text not null default 'Visitor',
  body text not null check (char_length(body) <= 1000),
  created_at timestamptz not null default now()
);

alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;

-- Public can view posts, like counts and comments.
create policy "Anyone can read posts" on public.posts for select using (true);
create policy "Anyone can read likes" on public.likes for select using (true);
create policy "Anyone can read comments" on public.comments for select using (true);

-- Only the one owner account can create, edit or delete posts.
create policy "Owner can create posts" on public.posts for insert to authenticated
with check (auth.uid() = '3af5b025-fb87-4f6c-8ba5-b9bc520e20e0'::uuid);
create policy "Owner can edit posts" on public.posts for update to authenticated
using (auth.uid() = '3af5b025-fb87-4f6c-8ba5-b9bc520e20e0'::uuid)
with check (auth.uid() = '3af5b025-fb87-4f6c-8ba5-b9bc520e20e0'::uuid);
create policy "Owner can delete posts" on public.posts for delete to authenticated
using (auth.uid() = '3af5b025-fb87-4f6c-8ba5-b9bc520e20e0'::uuid);

-- Visitors can like/unlike and comment without creating accounts.
create policy "Visitors can like" on public.likes for insert to anon, authenticated with check (true);
create policy "Visitors can unlike" on public.likes for delete to anon, authenticated using (true);
create policy "Visitors can comment" on public.comments for insert to anon, authenticated
with check (char_length(body) between 1 and 1000);

-- Storage bucket for post photographs. Public URLs let everyone view photos.
insert into storage.buckets (id, name, public)
values ('post-photos', 'post-photos', true)
on conflict (id) do update set public = true;

create policy "Anyone can view post photos" on storage.objects for select
using (bucket_id = 'post-photos');
create policy "Owner can upload post photos" on storage.objects for insert to authenticated
with check (bucket_id = 'post-photos' and auth.uid() = '3af5b025-fb87-4f6c-8ba5-b9bc520e20e0'::uuid);
create policy "Owner can update post photos" on storage.objects for update to authenticated
using (bucket_id = 'post-photos' and auth.uid() = '3af5b025-fb87-4f6c-8ba5-b9bc520e20e0'::uuid)
with check (bucket_id = 'post-photos' and auth.uid() = '3af5b025-fb87-4f6c-8ba5-b9bc520e20e0'::uuid);
create policy "Owner can delete post photos" on storage.objects for delete to authenticated
using (bucket_id = 'post-photos' and auth.uid() = '3af5b025-fb87-4f6c-8ba5-b9bc520e20e0'::uuid);
