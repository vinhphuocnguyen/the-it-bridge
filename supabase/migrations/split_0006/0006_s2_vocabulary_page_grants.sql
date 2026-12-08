-- Split of migrations/0006_v0341_read_paths.sql for the SQL Editor. Run in order s1, s2, s3, s4.
-- Each script is one complete statement. Running all four equals running 0006 in full.

revoke all on function public.vocabulary_page(text, text, text, text[], text[], int, int) from public;
grant execute on function public.vocabulary_page(text, text, text, text[], text[], int, int) to anon, authenticated;
