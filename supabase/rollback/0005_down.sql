-- THE IT BRIDGE — rollback for migration 0005 (V0.3.4.0 workbook import). MANUAL. Run only after a backup.
-- Removes the import functions and the import_history table ONLY. Does NOT touch vocabularies, examples,
-- patterns, related words, categories, profiles, favourites or progress.
-- Deleting import_history loses the audit trail of past imports: export it first if you need it.
drop function if exists public.admin_import_workbook(jsonb, text, boolean, text);
drop function if exists public.admin_preview_workbook(jsonb, text);
drop function if exists public.admin_workbook_check(jsonb, text);
drop function if exists public.wb_err(text, bigint, text);
drop table if exists public.import_history;
