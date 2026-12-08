-- ============================================================================
-- 0004_v0331_membership.sql  —  THE IT BRIDGE V0.3.3.1 DEV
-- Membership foundation: profile onboarding, avatars, learning progress, favorites.
--
-- Non-destructive. Does NOT reset data, does NOT touch vocabulary rows,
-- does NOT modify 0001–0003 (they stay as applied). Idempotent where practical.
-- Apply to DEV only after review. Never run automatically against remote DBs.
-- Rollback: supabase/rollback/0004_down.sql (manual, destructive for the new tables).
-- ============================================================================

-- ---------------------------------------------------------------- avatars (catalogue)
create table if not exists public.avatars (
  id          text primary key check (id ~ '^AV[0-9]{3}$'),
  category    text not null check (category in ('ANIME_MALE','ANIME_FEMALE','CHIBI_IT','ANIMAL_MASCOT')),
  label       text not null check (length(label) between 1 and 60),
  asset_path  text not null check (asset_path ~ '^assets/avatars/AV[0-9]{3}\.(svg|webp)$'),
  is_active   boolean not null default true,
  sort_order  integer not null check (sort_order between 1 and 999),
  created_at  timestamptz not null default now()
);

insert into public.avatars (id, category, label, asset_path, sort_order) values
  ('AV001','ANIME_MALE',   'Anime nam 1',   'assets/avatars/AV001.svg', 1),
  ('AV002','ANIME_MALE',   'Anime nam 2',   'assets/avatars/AV002.svg', 2),
  ('AV003','ANIME_MALE',   'Anime nam 3',   'assets/avatars/AV003.svg', 3),
  ('AV004','ANIME_MALE',   'Anime nam 4',   'assets/avatars/AV004.svg', 4),
  ('AV005','ANIME_MALE',   'Anime nam 5',   'assets/avatars/AV005.svg', 5),
  ('AV006','ANIME_MALE',   'Anime nam 6',   'assets/avatars/AV006.svg', 6),
  ('AV007','ANIME_FEMALE', 'Anime nữ 1',    'assets/avatars/AV007.svg', 7),
  ('AV008','ANIME_FEMALE', 'Anime nữ 2',    'assets/avatars/AV008.svg', 8),
  ('AV009','ANIME_FEMALE', 'Anime nữ 3',    'assets/avatars/AV009.svg', 9),
  ('AV010','ANIME_FEMALE', 'Anime nữ 4',    'assets/avatars/AV010.svg', 10),
  ('AV011','ANIME_FEMALE', 'Anime nữ 5',    'assets/avatars/AV011.svg', 11),
  ('AV012','ANIME_FEMALE', 'Anime nữ 6',    'assets/avatars/AV012.svg', 12),
  ('AV013','CHIBI_IT',     'Chibi IT 1',    'assets/avatars/AV013.svg', 13),
  ('AV014','CHIBI_IT',     'Chibi IT 2',    'assets/avatars/AV014.svg', 14),
  ('AV015','CHIBI_IT',     'Chibi IT 3',    'assets/avatars/AV015.svg', 15),
  ('AV016','CHIBI_IT',     'Chibi IT 4',    'assets/avatars/AV016.svg', 16),
  ('AV017','CHIBI_IT',     'Chibi IT 5',    'assets/avatars/AV017.svg', 17),
  ('AV018','CHIBI_IT',     'Chibi IT 6',    'assets/avatars/AV018.svg', 18),
  ('AV019','ANIMAL_MASCOT','Thú cưng 1',    'assets/avatars/AV019.svg', 19),
  ('AV020','ANIMAL_MASCOT','Thú cưng 2',    'assets/avatars/AV020.svg', 20),
  ('AV021','ANIMAL_MASCOT','Thú cưng 3',    'assets/avatars/AV021.svg', 21),
  ('AV022','ANIMAL_MASCOT','Thú cưng 4',    'assets/avatars/AV022.svg', 22),
  ('AV023','ANIMAL_MASCOT','Thú cưng 5',    'assets/avatars/AV023.svg', 23),
  ('AV024','ANIMAL_MASCOT','Thú cưng 6',    'assets/avatars/AV024.svg', 24)
on conflict (id) do nothing;

-- ---------------------------------------------------------------- profiles: onboarding columns
-- Existing rows keep display_name. New columns start NULL, so existing accounts
-- with no nickname/avatar are routed to Profile Setup (incomplete profile).
alter table public.profiles add column if not exists nickname             text;
alter table public.profiles add column if not exists avatar_id            text references public.avatars(id);
alter table public.profiles add column if not exists profile_completed_at timestamptz;

alter table public.profiles drop constraint if exists profiles_nickname_format;
alter table public.profiles add constraint profiles_nickname_format check (
  nickname is null
  or (char_length(nickname) between 2 and 30
      and nickname = btrim(nickname)
      and nickname !~ '\s{2,}')
);

-- Completion is all-or-nothing: a completed profile must have both nickname and avatar.
alter table public.profiles drop constraint if exists profiles_completion_consistent;
alter table public.profiles add constraint profiles_completion_consistent check (
  profile_completed_at is null
  or (nickname is not null and avatar_id is not null)
);

-- ---------------------------------------------------------------- helper: completed profile?
create or replace function public.is_profile_complete()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.profile_completed_at is not null
  );
$$;

revoke all on function public.is_profile_complete() from public;
grant execute on function public.is_profile_complete() to anon, authenticated;

-- ---------------------------------------------------------------- RPC: save nickname + avatar
-- The only write path for nickname/avatar. Validates server-side; never accepts role.
-- Works for first-time setup and later edits (My Profile). Email is never used as nickname.
create or replace function public.save_profile(p_nickname text, p_avatar_id text)
returns public.profiles
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  n   text;
  r   public.profiles;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  n := regexp_replace(btrim(coalesce(p_nickname, '')), '\s+', ' ', 'g');
  if char_length(n) < 2 or char_length(n) > 30 then
    raise exception 'invalid_nickname' using errcode = '22023';
  end if;

  if p_avatar_id is null or not exists (
    select 1 from public.avatars a where a.id = p_avatar_id and a.is_active
  ) then
    raise exception 'invalid_avatar' using errcode = '22023';
  end if;

  update public.profiles p
     set nickname = n,
         avatar_id = p_avatar_id,
         profile_completed_at = coalesce(p.profile_completed_at, now()),
         updated_at = now()
   where p.id = uid
  returning * into r;

  if r.id is null then
    raise exception 'profile_missing' using errcode = 'P0002';
  end if;
  return r;
end $$;

revoke all on function public.save_profile(text, text) from public, anon;
grant execute on function public.save_profile(text, text) to authenticated;

-- ---------------------------------------------------------------- learning progress
-- One row per (user, vocabulary). NOT_STARTED is represented by "no row".
-- Self-reported only: no Rank Points are derived from this table.
create table if not exists public.user_learning_progress (
  user_id       uuid not null references auth.users(id) on delete cascade,
  vocabulary_id uuid not null references public.vocabularies(id) on delete cascade,
  status        text not null check (status in ('NOT_STARTED','LEARNING','LEARNED')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (user_id, vocabulary_id)
);
create index if not exists user_learning_progress_user_status_idx
  on public.user_learning_progress (user_id, status);

-- ---------------------------------------------------------------- favorites
create table if not exists public.user_favorites (
  user_id       uuid not null references auth.users(id) on delete cascade,
  vocabulary_id uuid not null references public.vocabularies(id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, vocabulary_id)
);
create index if not exists user_favorites_user_created_idx
  on public.user_favorites (user_id, created_at desc);

drop trigger if exists user_learning_progress_touch on public.user_learning_progress;
create trigger user_learning_progress_touch before update on public.user_learning_progress
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- RLS
alter table public.avatars                enable row level security;
alter table public.user_learning_progress enable row level security;
alter table public.user_favorites         enable row level security;

-- Avatars: readable by everyone (guests included). No client writes.
drop policy if exists avatars_read on public.avatars;
create policy avatars_read on public.avatars for select to anon, authenticated
  using (is_active);

-- Progress: owner only. Must have a completed profile to write (no bypass via API).
drop policy if exists progress_select_own on public.user_learning_progress;
create policy progress_select_own on public.user_learning_progress for select to authenticated
  using (user_id = auth.uid());

drop policy if exists progress_insert_own on public.user_learning_progress;
create policy progress_insert_own on public.user_learning_progress for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_profile_complete()
    and exists (select 1 from public.vocabularies v
                where v.id = vocabulary_id and v.is_published and v.deleted_at is null)
  );

drop policy if exists progress_update_own on public.user_learning_progress;
create policy progress_update_own on public.user_learning_progress for update to authenticated
  using (user_id = auth.uid() and public.is_profile_complete())
  with check (user_id = auth.uid() and public.is_profile_complete());

drop policy if exists progress_delete_own on public.user_learning_progress;
create policy progress_delete_own on public.user_learning_progress for delete to authenticated
  using (user_id = auth.uid());

-- Favorites: same rules as progress.
drop policy if exists favorites_select_own on public.user_favorites;
create policy favorites_select_own on public.user_favorites for select to authenticated
  using (user_id = auth.uid());

drop policy if exists favorites_insert_own on public.user_favorites;
create policy favorites_insert_own on public.user_favorites for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_profile_complete()
    and exists (select 1 from public.vocabularies v
                where v.id = vocabulary_id and v.is_published and v.deleted_at is null)
  );

drop policy if exists favorites_delete_own on public.user_favorites;
create policy favorites_delete_own on public.user_favorites for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------- grants (column-level)
revoke all on public.avatars, public.user_learning_progress, public.user_favorites from anon, authenticated;
grant select on public.avatars to anon, authenticated;

grant select, insert, delete on public.user_learning_progress to authenticated;
grant update (status) on public.user_learning_progress to authenticated;   -- user_id / vocabulary_id immutable

grant select, insert, delete on public.user_favorites to authenticated;     -- no UPDATE grant at all

-- profiles: nickname and avatar go through save_profile() only. Role stays unwritable by clients.
-- display_name grant kept from 0001 for compatibility with V0.3.2 tests.
-- (No UPDATE grant on nickname, avatar_id, profile_completed_at or role.)
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;
