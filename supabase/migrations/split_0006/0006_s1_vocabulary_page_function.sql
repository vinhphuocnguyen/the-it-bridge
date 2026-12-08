-- Split of migrations/0006_v0341_read_paths.sql for the SQL Editor. Run in order s1, s2, s3, s4.
-- Each script is one complete statement. Running all four equals running 0006 in full.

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
