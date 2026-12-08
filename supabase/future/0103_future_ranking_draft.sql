-- DRAFT — IT Ranking architecture. Not applied. No points are awarded by this file.
create table if not exists public.rank_levels (
  id            text primary key check (id in ('BEGINNER','BRONZE','SILVER','GOLD','PLATINUM','DIAMOND','MASTER','BRIDGE_LEGEND')),
  display_name  text not null,
  sort_order    integer not null unique,
  min_points    integer not null check (min_points >= 0),   -- thresholds are data, changed by admin, not constants
  is_active     boolean not null default true
);

create table if not exists public.user_ranking_consents (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  consented_at  timestamptz,                  -- null = never consented
  withdrawn_at  timestamptz,
  check (consented_at is not null or withdrawn_at is null)
);

-- Auditable and idempotent. Only the server (SECURITY DEFINER function, future) may insert.
create table if not exists public.rank_point_transactions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  game_session_id  uuid,                      -- verified source: must reference a validated game result
  points           integer not null,
  reason           text not null check (reason in ('GAME_RANKED','ADJUSTMENT')),
  idempotency_key  text not null check (length(idempotency_key) between 8 and 120),
  created_at       timestamptz not null default now(),
  unique (user_id, idempotency_key),
  unique (game_session_id, reason)            -- one reward per verified session (prevents duplicates)
);

create table if not exists public.user_rank_summary (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  total_points  integer not null default 0 check (total_points >= 0),
  rank_level_id text references public.rank_levels(id),
  updated_at    timestamptz not null default now()
);

create table if not exists public.achievements (
  id           text primary key check (id ~ '^ACH_[A-Z0-9_]{3,40}$'),
  name         text not null,
  description  text not null default '',
  is_active    boolean not null default false
);

create table if not exists public.user_achievements (
  user_id         uuid not null references auth.users(id) on delete cascade,
  achievement_id  text not null references public.achievements(id),
  earned_at       timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

alter table public.rank_levels enable row level security;
alter table public.user_ranking_consents enable row level security;
alter table public.rank_point_transactions enable row level security;
alter table public.user_rank_summary enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;

create policy rank_levels_read on public.rank_levels for select to anon, authenticated using (is_active);
create policy consents_own on public.user_ranking_consents for select to authenticated using (user_id = auth.uid());
create policy consents_own_write on public.user_ranking_consents for insert to authenticated with check (user_id = auth.uid());
create policy consents_own_update on public.user_ranking_consents for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy points_own_read on public.rank_point_transactions for select to authenticated using (user_id = auth.uid());
create policy summary_own_read on public.user_rank_summary for select to authenticated using (user_id = auth.uid());
create policy achievements_read on public.achievements for select to anon, authenticated using (is_active);
create policy user_achievements_own on public.user_achievements for select to authenticated using (user_id = auth.uid());

revoke all on public.rank_levels, public.user_ranking_consents, public.rank_point_transactions, public.user_rank_summary,
  public.achievements, public.user_achievements from anon, authenticated;
grant select on public.rank_levels, public.achievements to anon, authenticated;
grant select on public.rank_point_transactions, public.user_rank_summary, public.user_achievements to authenticated;
grant select, insert, update (withdrawn_at, consented_at) on public.user_ranking_consents to authenticated;
-- Points cannot be written by clients: no INSERT/UPDATE grant on rank_point_transactions or user_rank_summary.

-- Public leaderboard: explicit column list. No email, no user_id, no auth identifiers.
-- Only users with active consent appear. Readable by guests.
create or replace view public.public_leaderboard as
select
  p.nickname,
  p.avatar_id,
  s.rank_level_id as rank_level,
  s.total_points  as rank_points,
  rank() over (order by s.total_points desc, s.updated_at asc) as ranking_position
from public.user_rank_summary s
join public.user_ranking_consents c on c.user_id = s.user_id and c.consented_at is not null and c.withdrawn_at is null
join public.profiles p on p.id = s.user_id
where p.nickname is not null;

grant select on public.public_leaderboard to anon, authenticated;
