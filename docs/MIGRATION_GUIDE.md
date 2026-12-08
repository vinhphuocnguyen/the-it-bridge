# Migration guide — V0.3.3.1 (migration 0004)

Scope: `supabase/migrations/0004_v0331_membership.sql`. This file is additive and does not reset data.

## What changes
- New table `avatars` (24 rows, AV001–AV024). Guests can read active avatars.
- `profiles`: new columns `nickname`, `avatar_id`, `profile_completed_at`, with constraints.
- New tables `user_learning_progress` and `user_favorites` (composite primary keys, owner-only RLS).
- New RPC `save_profile(p_nickname, p_avatar_id)` and helper `is_profile_complete()`.
- Column privileges: clients cannot write `role`, `nickname`, `avatar_id`, `profile_completed_at`.

## What does not change
- Migrations 0001–0003 are not edited.
- Vocabulary, categories, related words, examples, patterns: no row is changed.
- Existing accounts keep their `display_name`. Their `nickname` is NULL, so they are routed to Profile Setup on next login. The email is never copied into a nickname.

## Steps (DEV first)
1. Take a backup (see `docs/BACKUP_RESTORE.md`). Confirm `count(*)` of `vocabularies`, `categories`, `profiles`, `related_words`.
2. Open the Supabase SQL editor on the **DEV** project only. Paste and run `0004_v0331_membership.sql` in one run.
3. Verify (all read-only):
   - `select count(*) from public.avatars;` → 24
   - `select count(*) from public.profiles where profile_completed_at is null;` → equals existing account count (new columns start empty)
   - `select count(*) from public.vocabularies;` → same as step 1
   - Run `tests/test_membership.js` locally against the same SQL on PGlite (this proves the SQL, not your project).
4. Sign in on DEV with an existing account: it must land on Profile Setup. Save a nickname and avatar, then reload: it must land on Home.
5. Record the result in `docs/TEST_RESULTS.md` under "Supabase DEV" (not PASS until actually run).

## Not done automatically
- No script runs this migration against any remote database.
- PROD requires explicit approval and a preview deployment first (`docs/PROD_DEPLOY.md`).

## Known limits
- Tested on PGlite (Postgres WASM), not on Supabase. Auth, PostgREST and JWT behaviour on Supabase are unverified (see KNOWN_ISSUES KI-30).
- Future migration drafts in `supabase/future/` are NOT part of this migration and must not be run.
