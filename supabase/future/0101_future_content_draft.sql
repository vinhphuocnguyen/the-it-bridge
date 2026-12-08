-- DRAFT — content for IT Podcast, IT Shiryou, IT Culture. Not applied.
create table if not exists public.document_categories (
  id          text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  name        text not null check (length(name) between 1 and 120),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.podcasts (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (length(title) between 1 and 200),
  description   text not null default '',
  audio_url     text check (audio_url is null or audio_url ~ '^https://'),
  duration_sec  integer check (duration_sec is null or duration_sec >= 0),
  is_published  boolean not null default false,
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (not is_published or published_at is not null)
);

create table if not exists public.podcast_transcripts (
  id           uuid primary key default gen_random_uuid(),
  podcast_id   uuid not null references public.podcasts(id) on delete cascade,
  language     text not null check (language in ('ja','vi')),
  segment_no   integer not null check (segment_no >= 1),
  body         text not null check (length(body) between 1 and 2000),
  unique (podcast_id, language, segment_no)
);

create table if not exists public.documents (
  id            uuid primary key default gen_random_uuid(),
  category_id   text not null references public.document_categories(id),
  title         text not null check (length(title) between 1 and 200),
  body          text not null default '',
  is_published  boolean not null default false,
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (not is_published or published_at is not null)
);

create table if not exists public.culture_articles (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (length(title) between 1 and 200),
  body          text not null default '',
  is_published  boolean not null default false,
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (not is_published or published_at is not null)
);

alter table public.document_categories enable row level security;
alter table public.podcasts            enable row level security;
alter table public.podcast_transcripts enable row level security;
alter table public.documents           enable row level security;
alter table public.culture_articles    enable row level security;

-- Guests read published content only. Writes are for ADMIN through future RPCs (not drafted here).
create policy document_categories_read on public.document_categories for select to anon, authenticated using (true);
create policy podcasts_read on public.podcasts for select to anon, authenticated using (is_published or public.is_admin());
create policy podcast_transcripts_read on public.podcast_transcripts for select to anon, authenticated
  using (exists (select 1 from public.podcasts p where p.id = podcast_id and (p.is_published or public.is_admin())));
create policy documents_read on public.documents for select to anon, authenticated using (is_published or public.is_admin());
create policy culture_read on public.culture_articles for select to anon, authenticated using (is_published or public.is_admin());

revoke all on public.document_categories, public.podcasts, public.podcast_transcripts, public.documents, public.culture_articles from anon, authenticated;
grant select on public.document_categories, public.podcasts, public.podcast_transcripts, public.documents, public.culture_articles to anon, authenticated;
