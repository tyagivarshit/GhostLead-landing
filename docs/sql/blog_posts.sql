-- ==============================================================================
-- GhostLead Editorial Blog & Resource Hub Schema & RLS Policies
-- File: docs/sql/blog_posts.sql
-- NOTE: Apply via Supabase Dashboard SQL Editor or migration pipeline.
-- ==============================================================================

-- 1. Create blog_posts table
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  meta_description text not null default '',
  excerpt text not null,
  content_markdown text not null,
  category text not null check (
    category in ('Deliverability', 'SMTP & DNS', 'Cold Outreach', 'B2B Growth')
  ),
  author_name text not null default 'GhostLead Editorial Team',
  cover_theme text not null default 'indigo' check (
    cover_theme in ('indigo', 'emerald', 'slate', 'cyan', 'violet', 'obsidian')
  ),
  read_time_minutes integer not null default 5 check (read_time_minutes >= 1 and read_time_minutes <= 120),
  is_featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint blog_posts_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) between 1 and 160
  ),
  constraint blog_posts_title_nonempty check (char_length(trim(title)) >= 2),
  constraint blog_posts_excerpt_nonempty check (char_length(trim(excerpt)) >= 10),
  constraint blog_posts_content_nonempty check (char_length(trim(content_markdown)) >= 1)
);

-- 2. Auto-update updated_at timestamp on row mutation
create or replace function public.set_blog_posts_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_blog_posts_updated_at on public.blog_posts;
create trigger trg_blog_posts_updated_at
  before update on public.blog_posts
  for each row
  execute function public.set_blog_posts_updated_at();

-- 3. Indexes for fast public listing, category filtering, featured lookup, and sitemap
create index if not exists idx_blog_posts_status_published_at
  on public.blog_posts (status, published_at desc nulls last);

create index if not exists idx_blog_posts_category_status
  on public.blog_posts (category, status, published_at desc nulls last);

create index if not exists idx_blog_posts_featured
  on public.blog_posts (is_featured, status, published_at desc nulls last)
  where is_featured = true;

-- 4. Enable Row Level Security (RLS)
alter table public.blog_posts enable row level security;

-- 5. Public READ policy: anon & authenticated users may only read published posts
drop policy if exists "Public read published blog_posts" on public.blog_posts;
create policy "Public read published blog_posts"
  on public.blog_posts
  for select
  to anon, authenticated
  using (
    status = 'published'
    and (published_at is null or published_at <= now())
  );

-- 6. No INSERT, UPDATE, or DELETE policies for anon/authenticated.
-- All admin mutations and draft reads MUST go through the authenticated server-side
-- API (/api/admin/blog/*) using SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS.
-- Server-side endpoints enforce ADMIN_BLOG_PASSWORD with crypto.timingSafeEqual
-- and HttpOnly signed HMAC session cookies.
