-- ============================================================================
-- ROLLBACK for 0006_v0341_read_paths.sql — MANUAL ONLY. Never run automatically.
--
-- Removes only the two read functions added by 0006:
--   * public.vocabulary_page(...)   * public.vocabulary_stats(...)
-- Nothing else is touched: no table, row, index, policy, user, favourite, progress or import history.
-- After this rollback the V0.3.4.1 application cannot page or count vocabulary; deploy the
-- V0.3.4.0 front end (origin/main 5fa46a1) at the same time.
--
-- Run on DEV first. SQL Editor: run as one block (it is idempotent: IF EXISTS).
-- ============================================================================
begin;

drop function if exists public.vocabulary_page(text, text, text, text[], text[], int, int);
drop function if exists public.vocabulary_stats(text[], text[]);

-- Post-check: both must return 0 rows.
-- select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and proname in ('vocabulary_page', 'vocabulary_stats');

commit;
