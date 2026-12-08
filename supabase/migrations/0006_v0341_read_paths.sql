-- V0.3.4.1 read paths: database-side vocabulary paging, search and filters.
-- Requires 0001 (search_text, fold_vi, RLS vocab_read) and 0004.
--
-- Runs as SECURITY INVOKER (default), so RLS on vocabularies still applies to anon and authenticated.
-- Published and deleted rows are excluded here as well as by RLS.
-- Returns only the codes of the requested page plus the total count of matching rows, so the browser
-- fetches children (examples, patterns, related words) only for those codes.
--
-- SQL Editor: run each numbered block separately (one statement per run).

-- 1) Paged, filtered, deterministically ordered list of vocabulary codes.
create or replace function public.vocabulary_page(
  p_search   text default null,
  p_category text default null,
  p_jlpt     text default null,
  p_include  text[] default null,   -- null = no filter; empty array = no rows
  p_exclude  text[] default null,
  p_page     int default 1,
  p_page_size int default 20
)
returns jsonb
language sql
stable
set search_path = public
as $$
  with params as (
    select
      nullif(public.fold_vi(coalesce(p_search, '')), '') as q,
      greatest(least(coalesce(p_page_size, 20), 100), 1) as size
  ),
  base as (
    select v.code, v.search_text
    from public.vocabularies v, params
    where v.is_published = true
      and v.deleted_at is null
      and (params.q is null or v.search_text like '%' ||
            replace(replace(replace(params.q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
      and (p_category is null or v.category_id = p_category)
      and (p_jlpt is null or v.jlpt_level = p_jlpt)
      and (p_include is null or v.code = any (p_include))
      and (p_exclude is null or not (v.code = any (p_exclude)))
  ),
  counted as (
    select count(*)::bigint as total from base
  ),
  pages as (
    select
      counted.total,
      params.size,
      greatest(ceil(counted.total::numeric / params.size)::int, 1) as total_pages
    from counted, params
  ),
  eff as (
    -- Out-of-range requests are clamped to the last page (or page 1 when there are no rows).
    select pages.total, pages.size, pages.total_pages,
           least(greatest(coalesce(p_page, 1), 1), pages.total_pages) as page
    from pages
  )
  select jsonb_build_object(
    'total', eff.total,
    'total_pages', eff.total_pages,
    'page', eff.page,
    'page_size', eff.size,
    'codes', coalesce(
      (select jsonb_agg(x.code order by x.code)
         from (select b.code from base b order by b.code
                 limit eff.size offset (eff.page - 1) * eff.size) x),
      '[]'::jsonb)
  )
  from eff;
$$;

-- 2) Grants: anon and authenticated may call it. Writes are not involved.
revoke all on function public.vocabulary_page(text, text, text, text[], text[], int, int) from public;
grant execute on function public.vocabulary_page(text, text, text, text[], text[], int, int) to anon, authenticated;

-- 3) Home and header statistics without loading the vocabulary dataset.
--    total / related count published, non-deleted rows only (same rule as the vocabulary list).
--    mastered / learning count only the codes the browser sends (its own favourites and progress).
--    related counts SYNONYM, ANTONYM and CONTRAST rows of published words, as the V0.3.4.0 Home did.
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

revoke all on function public.vocabulary_stats(text[], text[]) from public;
grant execute on function public.vocabulary_stats(text[], text[]) to anon, authenticated;
