-- DRAFT — analytics. Not applied. Aggregates only: no device fingerprinting, no per-visitor tracking.
create table if not exists public.site_daily_statistics (
  stat_date          date primary key,
  page_views         integer not null default 0 check (page_views >= 0),
  visits             integer not null default 0 check (visits >= 0),
  unique_visitors    integer not null default 0 check (unique_visitors >= 0),   -- estimated, documented method
  registered_members integer not null default 0 check (registered_members >= 0),
  game_participants  integer not null default 0 check (game_participants >= 0),
  updated_at         timestamptz not null default now()
);

create table if not exists public.content_daily_statistics (
  stat_date     date not null,
  content_type  text not null check (content_type in ('VOCABULARY','PODCAST','DOCUMENT','CULTURE','GAME')),
  content_id    text not null,
  views         integer not null default 0 check (views >= 0),
  primary key (stat_date, content_type, content_id)
);

create table if not exists public.user_game_statistics (
  user_id        uuid not null references auth.users(id) on delete cascade,
  stat_date      date not null,
  sessions       integer not null default 0 check (sessions >= 0),
  correct_count  integer not null default 0 check (correct_count >= 0),
  primary key (user_id, stat_date)
);

alter table public.site_daily_statistics enable row level security;
alter table public.content_daily_statistics enable row level security;
alter table public.user_game_statistics enable row level security;
create policy site_stats_read on public.site_daily_statistics for select to anon, authenticated using (true);
create policy content_stats_read on public.content_daily_statistics for select to anon, authenticated using (true);
create policy user_game_stats_own on public.user_game_statistics for select to authenticated using (user_id = auth.uid());

revoke all on public.site_daily_statistics, public.content_daily_statistics, public.user_game_statistics from anon, authenticated;
grant select on public.site_daily_statistics, public.content_daily_statistics to anon, authenticated;
grant select on public.user_game_statistics to authenticated;
