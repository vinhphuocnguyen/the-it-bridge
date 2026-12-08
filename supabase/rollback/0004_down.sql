-- ============================================================================
-- ROLLBACK for 0004_v0331_membership.sql — MANUAL ONLY. Never run automatically.
--
-- WARNING — DESTRUCTIVE for the objects below:
--   * user_learning_progress and user_favorites: all learner data is deleted.
--   * avatars table and profiles.nickname / avatar_id / profile_completed_at: data is deleted.
--   * Vocabulary rows, categories, related words, auth.users and profiles.display_name are NOT touched.
--
-- Before running on any environment: take a full DB backup AND export the learner data
-- (see docs/ROLLBACK_GUIDE.md, step 1). Run on DEV first.
-- ============================================================================
begin;

drop policy if exists progress_select_own on public.user_learning_progress;
drop policy if exists progress_insert_own on public.user_learning_progress;
drop policy if exists progress_update_own on public.user_learning_progress;
drop policy if exists progress_delete_own on public.user_learning_progress;
drop policy if exists favorites_select_own on public.user_favorites;
drop policy if exists favorites_insert_own on public.user_favorites;
drop policy if exists favorites_delete_own on public.user_favorites;
drop policy if exists avatars_read on public.avatars;

drop trigger if exists user_learning_progress_touch on public.user_learning_progress;

drop table if exists public.user_learning_progress;
drop table if exists public.user_favorites;

drop function if exists public.save_profile(text, text);
drop function if exists public.is_profile_complete();

alter table public.profiles drop constraint if exists profiles_completion_consistent;
alter table public.profiles drop constraint if exists profiles_nickname_format;
alter table public.profiles drop column if exists profile_completed_at;
alter table public.profiles drop column if exists avatar_id;
alter table public.profiles drop column if exists nickname;

drop table if exists public.avatars;

-- Restore the 0001 privilege on profiles (display_name update only) — already in place from 0001.
commit;
