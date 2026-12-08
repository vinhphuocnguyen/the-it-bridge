# Rollback guide — V0.3.3.1 (migration 0004)

The rollback file is `supabase/rollback/0004_down.sql`. It is **manual only** and destructive for the membership objects.

## Warning
- Deletes `user_learning_progress` and `user_favorites`: all learner progress and favourites are lost.
- Deletes `avatars`, and `profiles.nickname`, `profiles.avatar_id`, `profiles.profile_completed_at`.
- Does NOT delete vocabulary, categories, related words, auth users or `profiles.display_name`.

## Before you run it
1. Full database backup (pg_dump, or Supabase backup if your plan has it). Keep it.
2. Export learner data as a safety copy:
   ```sql
   copy (select * from public.user_learning_progress) to stdout with csv header;
   copy (select * from public.user_favorites) to stdout with csv header;
   copy (select id, nickname, avatar_id, profile_completed_at from public.profiles) to stdout with csv header;
   ```
3. Stop or pause the app on that environment (no users writing progress during rollback).

## Steps
1. Run on DEV first. Paste `supabase/rollback/0004_down.sql` in the SQL editor.
2. Verify:
   - `select to_regclass('public.user_favorites');` → NULL
   - `select count(*) from public.vocabularies;` → unchanged
   - Sign in as ADMIN and open Admin Portal: list loads.
   - `tests/test_rollback.js` passes on PGlite (proves the script, not your project).
3. Redeploy the V0.2/V0.3.2 front-end if the membership UI is not wanted. The membership UI needs the 0004 objects, so **front-end and database must roll back together**.

## Re-applying after rollback
Run `0004_v0331_membership.sql` again. Learner progress and favourites are NOT restored from the rollback; restore them from the CSV export only if you decide to.
