-- Split of migrations/0006_v0341_read_paths.sql for the SQL Editor. Run in order s1, s2, s3, s4.
-- Each script is one complete statement. Running all four equals running 0006 in full.

create or replace function public.vocabulary_stats(
  p_mastered text[] default null,
  p_learning text[] default null
)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'total', (select count(*) from public.vocabularies v
               where v.is_published = true and v.deleted_at is null),
    'related', (select count(*) from public.related_words r
                  join public.vocabularies v on v.id = r.vocabulary_id
                 where v.is_published = true and v.deleted_at is null
                   and r.relation_type in ('SYNONYM', 'ANTONYM', 'CONTRAST')),
    'mastered', (select count(*) from public.vocabularies v
                  where v.is_published = true and v.deleted_at is null
                    and v.code = any (coalesce(p_mastered, '{}'::text[]))),
    'learning', (select count(*) from public.vocabularies v
                  where v.is_published = true and v.deleted_at is null
                    and v.code = any (coalesce(p_learning, '{}'::text[])))
  );
$$;
