-- THE IT BRIDGE — V0.3.4.0 admin workbook import (five sheets). Migration 5 (after 0001 → 0004).
-- Consolidated: replaces the V0.3.4.0 single-sheet functions (admin_import_vocabularies, admin_preview_vocabulary_import,
-- vocab_import_validate). Those were never deployed; this file removes them and creates no legacy objects.
-- Idempotent: safe to re-run. Contains NO secrets.
-- Legacy cleanup: drop the single-sheet functions if an earlier DEV database has them.
drop function if exists public.admin_import_vocabularies(jsonb);
drop function if exists public.admin_preview_vocabulary_import(jsonb);
drop function if exists public.vocab_import_validate(jsonb);
-- Contract: THE-IT-BRIDGE_Vocabulary_Master_V1.1.xlsx, sheets 01..05 mapped to payload keys:
--   categories      <- 05_Categories      (reference data; new ids inserted, existing ids never overwritten)
--   vocabularies    <- 01_Vocabulary
--   examples        <- 02_Examples        (vocabulary_code -> vocabulary_id)
--   patterns        <- 03_Patterns        (vocabulary_code -> vocabulary_id)
--   related_words   <- 04_RelatedWords    (vocabulary_code, target_code -> vocabulary_id)
-- Rules enforced here, not only in the UI:
--   * Only admins (is_admin()) may preview or import. Non-admins get 42501 and nothing is written.
--   * Every sheet is validated before any write. Any problem rejects the whole workbook (one transaction).
--   * mode 'skip' (default): existing codes are skipped together with their child rows. Nothing existing is touched.
--   * mode 'update': only with p_confirm = true. Existing codes keep their UUID. Their content fields are updated,
--     and child rows are replaced only for sheets that contain rows for that code. is_published and deleted_at
--     of existing rows are never changed by an import. Favourites, progress and profiles reference the UUID and are kept.
--   * New vocabulary defaults to Draft (is_published = false) unless the sheet says true.
--   * Every committed import writes one row to import_history (admin-only read).
--   * Failed imports raise and roll back; they are not written to import_history (see docs).

-- ---------------------------------------------------------------- import history
create table if not exists public.import_history (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  actor_id       uuid references auth.users(id) on delete set null,
  mode           text not null check (mode in ('skip', 'update')),
  file_name      text not null default '',
  status         text not null default 'committed' check (status in ('committed')),
  counts         jsonb not null default '{}'::jsonb,
  inserted_codes text[] not null default '{}',
  updated_codes  text[] not null default '{}',
  skipped_codes  text[] not null default '{}'
);
alter table public.import_history enable row level security;
revoke all on public.import_history from anon, authenticated;
grant select on public.import_history to authenticated;
drop policy if exists import_history_admin_read on public.import_history;
create policy import_history_admin_read on public.import_history for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- helpers
create or replace function public.wb_err(s text, n bigint, msg text)
returns jsonb
language sql immutable
as $$ select jsonb_build_array(jsonb_build_object('sheet', s, 'row', n, 'problem', msg)) $$;

-- ---------------------------------------------------------------- validation (no writes)
create or replace function public.admin_workbook_check(p jsonb, p_mode text)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  sheets    text[] := array['categories', 'vocabularies', 'examples', 'patterns', 'related_words'];
  maxrows   jsonb  := '{"categories":50,"vocabularies":500,"examples":2000,"patterns":2000,"related_words":1000}'::jsonb;
  errs      jsonb := '[]'::jsonb;
  warns     jsonb := '[]'::jsonb;
  s         text;
  j         record;
  f_codes   text[] := '{}';
  f_cats    text[] := '{}';
  existing  text[] := '{}';
  v_code    text;
  v_cat     text;
  v_rel     text;
  v_tgt     text;
  n_cat_new integer := 0; n_cat_exist integer := 0;
  n_v_new   integer := 0; n_v_exist integer := 0;
  n_ex_new  integer := 0; n_ex_old integer := 0;
  n_pa_new  integer := 0; n_pa_old integer := 0;
  n_re_new  integer := 0; n_re_old integer := 0;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return jsonb_build_object('valid', false, 'errors', wb_err('workbook', null, 'payload must be an object'), 'warnings', '[]'::jsonb, 'counts', '{}'::jsonb);
  end if;
  if p_mode not in ('skip', 'update') then
    raise exception 'invalid: mode must be skip or update' using errcode = '22023';
  end if;
  if octet_length(p::text) > 2097152 then
    return jsonb_build_object('valid', false, 'errors', wb_err('workbook', null, 'payload is larger than 2 MB'), 'warnings', '[]'::jsonb, 'counts', '{}'::jsonb);
  end if;

  -- 0. structure: every sheet present and within batch limits
  foreach s in array sheets loop
    if not (p ? s) or jsonb_typeof(p->s) <> 'array' then
      errs := errs || wb_err(s, null, 'sheet is missing or is not a list');
    elsif jsonb_array_length(p->s) > (maxrows->>s)::integer then
      errs := errs || wb_err(s, null, 'more than ' || (maxrows->>s) || ' rows in one import');
    end if;
  end loop;
  if jsonb_array_length(errs) > 0 then
    return jsonb_build_object('valid', false, 'errors', errs, 'warnings', warns, 'counts', '{}'::jsonb);
  end if;

  -- collect file keys (row objects only)
  select coalesce(array_agg(trim(x->>'id')), '{}') into f_cats
    from jsonb_array_elements(p->'categories') x where jsonb_typeof(x) = 'object';
  select coalesce(array_agg(trim(x->>'code')), '{}') into f_codes
    from jsonb_array_elements(p->'vocabularies') x where jsonb_typeof(x) = 'object';

  -- 1. categories (reference data)
  for j in select value as obj, ordinality as n from jsonb_array_elements(p->'categories') with ordinality t(value, ordinality) loop
    if jsonb_typeof(j.obj) <> 'object' then errs := errs || wb_err('categories', j.n + 1, 'row is not an object'); continue; end if;
    if nullif(trim(j.obj->>'id'), '') is null or trim(j.obj->>'id') !~ '^[a-z][a-z0-9_-]{0,31}$' then
      errs := errs || wb_err('categories', j.n + 1, 'id is required (lowercase letters, digits, - or _)'); continue;
    end if;
    if nullif(trim(j.obj->>'name'), '') is null or length(trim(j.obj->>'name')) > 60 then
      errs := errs || wb_err('categories', j.n + 1, 'name is required (max 60 characters)');
    end if;
    if (select count(*) from jsonb_array_elements(p->'categories') y where trim(y->>'id') = trim(j.obj->>'id')) > 1 then
      errs := errs || wb_err('categories', j.n + 1, 'id appears more than once in this sheet');
    end if;
    if exists (select 1 from public.categories c where c.id = trim(j.obj->>'id')) then
      n_cat_exist := n_cat_exist + 1;
      if exists (select 1 from public.categories c where c.id = trim(j.obj->>'id') and c.name <> trim(j.obj->>'name')) then
        warns := warns || wb_err('categories', j.n + 1, 'id already exists with a different name; not overwritten');
      end if;
    else
      n_cat_new := n_cat_new + 1;
    end if;
  end loop;

  -- 2. vocabularies
  for j in select value as obj, ordinality as n from jsonb_array_elements(p->'vocabularies') with ordinality t(value, ordinality) loop
    if jsonb_typeof(j.obj) <> 'object' then errs := errs || wb_err('vocabularies', j.n + 1, 'row is not an object'); continue; end if;
    v_code := nullif(trim(j.obj->>'code'), '');
    if v_code is null or v_code !~ '^IT-[0-9]{4,}$' then
      errs := errs || wb_err('vocabularies', j.n + 1, 'code must look like IT-0011');
    elsif (select count(*) from unnest(f_codes) c where c = v_code) > 1 then
      errs := errs || wb_err('vocabularies', j.n + 1, 'code appears more than once in this sheet');
    end if;
    if nullif(trim(j.obj->>'word'), '') is null or length(trim(j.obj->>'word')) > 60 then
      errs := errs || wb_err('vocabularies', j.n + 1, 'word is required (max 60 characters)');
    end if;
    if nullif(trim(j.obj->>'reading'), '') is null or length(trim(j.obj->>'reading')) > 120 then
      errs := errs || wb_err('vocabularies', j.n + 1, 'reading is required (max 120 characters)');
    end if;
    if nullif(trim(j.obj->>'meaning'), '') is null or length(trim(j.obj->>'meaning')) > 500 then
      errs := errs || wb_err('vocabularies', j.n + 1, 'meaning is required (max 500 characters)');
    end if;
    if length(coalesce(j.obj->>'romaji', '')) > 120 or length(coalesce(j.obj->>'pos', '')) > 60
       or length(coalesce(j.obj->>'usage', '')) > 500 or length(coalesce(j.obj->>'nuance', '')) > 500
       or length(coalesce(j.obj->>'note', '')) > 500 then
      errs := errs || wb_err('vocabularies', j.n + 1, 'romaji, pos, usage, nuance or note is too long');
    end if;
    if nullif(trim(j.obj->>'jlpt_level'), '') is not null and trim(j.obj->>'jlpt_level') not in ('N5', 'N4', 'N3', 'N2', 'N1') then
      errs := errs || wb_err('vocabularies', j.n + 1, 'jlpt_level must be N5, N4, N3, N2, N1 or empty');
    end if;
    v_cat := nullif(trim(j.obj->>'category_id'), '');
    if v_cat is not null and not (v_cat = any(f_cats) or exists (select 1 from public.categories c where c.id = v_cat)) then
      errs := errs || wb_err('vocabularies', j.n + 1, 'category_id is not in the categories sheet or the database');
    end if;
    if (j.obj ? 'is_published') and jsonb_typeof(j.obj->'is_published') not in ('boolean', 'null') then
      errs := errs || wb_err('vocabularies', j.n + 1, 'is_published must be true or false');
    end if;
    if v_code is not null then
      if exists (select 1 from public.vocabularies v where v.code = v_code) then
        n_v_exist := n_v_exist + 1; existing := existing || v_code;
      else
        n_v_new := n_v_new + 1;
      end if;
    end if;
  end loop;

  -- 3. examples, patterns (child rows: code must be in this file or in the database)
  for j in select value as obj, ordinality as n from jsonb_array_elements(p->'examples') with ordinality t(value, ordinality) loop
    if jsonb_typeof(j.obj) <> 'object' then errs := errs || wb_err('examples', j.n + 1, 'row is not an object'); continue; end if;
    v_code := trim(coalesce(j.obj->>'vocabulary_code', ''));
    if v_code = '' or not (v_code = any(f_codes) or exists (select 1 from public.vocabularies v where v.code = v_code)) then
      errs := errs || wb_err('examples', j.n + 1, 'vocabulary_code is not in the vocabularies sheet or the database'); continue;
    end if;
    if nullif(trim(j.obj->>'sentence_jp'), '') is null or length(trim(j.obj->>'sentence_jp')) > 500 then
      errs := errs || wb_err('examples', j.n + 1, 'sentence_jp is required (max 500 characters)');
    end if;
    if length(coalesce(j.obj->>'sentence_vi', '')) > 500 then
      errs := errs || wb_err('examples', j.n + 1, 'sentence_vi is too long (max 500 characters)');
    end if;
    if coalesce(j.obj->>'sort_order', '') !~ '^[1-9][0-9]{0,5}$' then
      errs := errs || wb_err('examples', j.n + 1, 'sort_order must be a whole number from 1');
    elsif (select count(*) from jsonb_array_elements(p->'examples') y
           where trim(y->>'vocabulary_code') = v_code and y->>'sort_order' = j.obj->>'sort_order') > 1 then
      errs := errs || wb_err('examples', j.n + 1, 'sort_order repeated for this word');
    end if;
    if v_code = any(f_codes) and not exists (select 1 from public.vocabularies v where v.code = v_code) then n_ex_new := n_ex_new + 1;
    else n_ex_old := n_ex_old + 1; end if;
  end loop;

  for j in select value as obj, ordinality as n from jsonb_array_elements(p->'patterns') with ordinality t(value, ordinality) loop
    if jsonb_typeof(j.obj) <> 'object' then errs := errs || wb_err('patterns', j.n + 1, 'row is not an object'); continue; end if;
    v_code := trim(coalesce(j.obj->>'vocabulary_code', ''));
    if v_code = '' or not (v_code = any(f_codes) or exists (select 1 from public.vocabularies v where v.code = v_code)) then
      errs := errs || wb_err('patterns', j.n + 1, 'vocabulary_code is not in the vocabularies sheet or the database'); continue;
    end if;
    if nullif(trim(j.obj->>'pattern_jp'), '') is null or length(trim(j.obj->>'pattern_jp')) > 200 then
      errs := errs || wb_err('patterns', j.n + 1, 'pattern_jp is required (max 200 characters)');
    end if;
    if length(coalesce(j.obj->>'meaning_vi', '')) > 300 then
      errs := errs || wb_err('patterns', j.n + 1, 'meaning_vi is too long (max 300 characters)');
    end if;
    if coalesce(j.obj->>'sort_order', '') !~ '^[1-9][0-9]{0,5}$' then
      errs := errs || wb_err('patterns', j.n + 1, 'sort_order must be a whole number from 1');
    elsif (select count(*) from jsonb_array_elements(p->'patterns') y
           where trim(y->>'vocabulary_code') = v_code and y->>'sort_order' = j.obj->>'sort_order') > 1 then
      errs := errs || wb_err('patterns', j.n + 1, 'sort_order repeated for this word');
    end if;
    if v_code = any(f_codes) and not exists (select 1 from public.vocabularies v where v.code = v_code) then n_pa_new := n_pa_new + 1;
    else n_pa_old := n_pa_old + 1; end if;
  end loop;

  -- 4. related words
  for j in select value as obj, ordinality as n from jsonb_array_elements(p->'related_words') with ordinality t(value, ordinality) loop
    if jsonb_typeof(j.obj) <> 'object' then errs := errs || wb_err('related_words', j.n + 1, 'row is not an object'); continue; end if;
    v_code := trim(coalesce(j.obj->>'vocabulary_code', ''));
    v_tgt  := nullif(trim(coalesce(j.obj->>'target_code', '')), '');
    v_rel  := trim(coalesce(j.obj->>'relation_type', ''));
    if v_code = '' or not (v_code = any(f_codes) or exists (select 1 from public.vocabularies v where v.code = v_code)) then
      errs := errs || wb_err('related_words', j.n + 1, 'vocabulary_code is not in the vocabularies sheet or the database'); continue;
    end if;
    if v_tgt is not null and not (v_tgt = any(f_codes) or exists (select 1 from public.vocabularies v where v.code = v_tgt)) then
      errs := errs || wb_err('related_words', j.n + 1, 'target_code is not in the vocabularies sheet or the database');
    elsif v_tgt = v_code then
      errs := errs || wb_err('related_words', j.n + 1, 'target_code must differ from vocabulary_code');
    end if;
    if v_rel not in ('SYNONYM', 'ANTONYM', 'CONTRAST') then
      errs := errs || wb_err('related_words', j.n + 1, 'relation_type must be SYNONYM, ANTONYM or CONTRAST');
    end if;
    if nullif(trim(j.obj->>'word'), '') is null or nullif(trim(j.obj->>'reading'), '') is null
       or nullif(trim(j.obj->>'meaning'), '') is null or nullif(trim(j.obj->>'example_jp'), '') is null then
      errs := errs || wb_err('related_words', j.n + 1, 'word, reading, meaning and example_jp are required');
    end if;
    if coalesce(j.obj->>'sort_order', '') !~ '^[1-9][0-9]{0,5}$' then
      errs := errs || wb_err('related_words', j.n + 1, 'sort_order must be a whole number from 1');
    elsif (select count(*) from jsonb_array_elements(p->'related_words') y
           where trim(y->>'vocabulary_code') = v_code and trim(y->>'relation_type') = v_rel
             and y->>'sort_order' = j.obj->>'sort_order') > 1 then
      errs := errs || wb_err('related_words', j.n + 1, 'sort_order repeated for this word and relation_type');
    end if;
    if (select count(*) from jsonb_array_elements(p->'related_words') y
        where trim(y->>'vocabulary_code') = v_code and trim(y->>'relation_type') = v_rel) > 3 then
      errs := errs || wb_err('related_words', j.n + 1, 'at most 3 rows per word and relation_type');
    end if;
    if v_code = any(f_codes) and not exists (select 1 from public.vocabularies v where v.code = v_code) then n_re_new := n_re_new + 1;
    else n_re_old := n_re_old + 1; end if;
  end loop;

  return jsonb_build_object(
    'valid', jsonb_array_length(errs) = 0,
    'errors', errs,
    'warnings', warns,
    'mode', p_mode,
    'existing_codes', to_jsonb(existing),
    'counts', jsonb_build_object(
      'categories',    jsonb_build_object('total', jsonb_array_length(p->'categories'),    'new', n_cat_new, 'existing', n_cat_exist),
      'vocabularies',  jsonb_build_object('total', jsonb_array_length(p->'vocabularies'),  'new', n_v_new,   'existing', n_v_exist),
      'examples',      jsonb_build_object('total', jsonb_array_length(p->'examples'),      'to_insert', n_ex_new, 'existing_code_rows', n_ex_old),
      'patterns',      jsonb_build_object('total', jsonb_array_length(p->'patterns'),      'to_insert', n_pa_new, 'existing_code_rows', n_pa_old),
      'related_words', jsonb_build_object('total', jsonb_array_length(p->'related_words'), 'to_insert', n_re_new, 'existing_code_rows', n_re_old)
    )
  );
end;
$$;

-- ---------------------------------------------------------------- preview (admin, no writes)
create or replace function public.admin_preview_workbook(p jsonb, p_mode text default 'skip')
returns jsonb
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.admin_workbook_check(p, coalesce(p_mode, 'skip'));
end;
$$;

-- ---------------------------------------------------------------- import (admin, one transaction)
create or replace function public.admin_import_workbook(
  p jsonb, p_mode text default 'skip', p_confirm boolean default false, p_file_name text default ''
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  chk        jsonb;
  r          record;
  v_id       uuid;
  is_new     boolean;
  hist_id    uuid;
  n_cat      integer := 0;
  n_v_ins    integer := 0;
  n_v_upd    integer := 0;
  n_v_skip   integer := 0;
  n_ex       integer := 0;
  n_pa       integer := 0;
  n_re       integer := 0;
  ins_codes  text[] := '{}';
  upd_codes  text[] := '{}';
  skip_codes text[] := '{}';
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_mode is null or p_mode not in ('skip', 'update') then
    raise exception 'invalid: mode must be skip or update' using errcode = '22023';
  end if;
  if p_mode = 'update' and not coalesce(p_confirm, false) then
    raise exception 'confirmation_required: update mode needs explicit confirmation' using errcode = '22023';
  end if;

  -- one import at a time
  perform pg_advisory_xact_lock(hashtext('itb_workbook_import'));

  -- 1. validate every sheet before any write
  chk := public.admin_workbook_check(p, p_mode);
  if not (chk->>'valid')::boolean then
    raise exception 'import_invalid: %', (chk->'errors')::text using errcode = '22023';
  end if;

  -- 2. categories: insert new ids only, never update existing rows
  insert into public.categories (id, name, description, sort_order)
  select trim(x->>'id'), trim(x->>'name'), '', coalesce(nullif(x->>'sort_order', '')::integer, 0)
  from jsonb_array_elements(p->'categories') x
  where not exists (select 1 from public.categories c where c.id = trim(x->>'id'))
  on conflict (id) do nothing;
  get diagnostics n_cat = row_count;

  -- 3. vocabularies: map code -> UUID, insert new, update or skip existing
  drop table if exists wb_codes;
  create temp table wb_codes (code text primary key, id uuid, is_new boolean, write_children boolean) on commit drop;

  for r in select trim(x->>'code') as code, x as obj from jsonb_array_elements(p->'vocabularies') x loop
    is_new := not exists (select 1 from public.vocabularies v where v.code = r.code);
    if is_new then
      insert into public.vocabularies
        (code, word, reading, romaji, pos, meaning, usage, nuance, note, jlpt_level, category_id, is_published, created_by, updated_by)
      values
        (r.code, trim(r.obj->>'word'), trim(r.obj->>'reading'), trim(coalesce(r.obj->>'romaji', '')), trim(coalesce(r.obj->>'pos', '')),
         trim(r.obj->>'meaning'), trim(coalesce(r.obj->>'usage', '')), trim(coalesce(r.obj->>'nuance', '')), trim(coalesce(r.obj->>'note', '')),
         nullif(trim(coalesce(r.obj->>'jlpt_level', '')), ''), nullif(trim(coalesce(r.obj->>'category_id', '')), ''),
         coalesce((r.obj->>'is_published')::boolean, false), auth.uid(), auth.uid())
      returning id into v_id;
      n_v_ins := n_v_ins + 1; ins_codes := array_append(ins_codes, r.code);
    elsif p_mode = 'update' then
      update public.vocabularies set
        word = trim(r.obj->>'word'), reading = trim(r.obj->>'reading'), romaji = trim(coalesce(r.obj->>'romaji', '')),
        pos = trim(coalesce(r.obj->>'pos', '')), meaning = trim(r.obj->>'meaning'), usage = trim(coalesce(r.obj->>'usage', '')),
        nuance = trim(coalesce(r.obj->>'nuance', '')), note = trim(coalesce(r.obj->>'note', '')),
        jlpt_level = nullif(trim(coalesce(r.obj->>'jlpt_level', '')), ''),
        category_id = nullif(trim(coalesce(r.obj->>'category_id', '')), ''),
        updated_by = auth.uid()
      where code = r.code
      returning id into v_id;
      n_v_upd := n_v_upd + 1; upd_codes := array_append(upd_codes, r.code);
    else
      select id into v_id from public.vocabularies where code = r.code;
      n_v_skip := n_v_skip + 1; skip_codes := array_append(skip_codes, r.code);
    end if;
    insert into wb_codes (code, id, is_new, write_children)
    values (r.code, v_id, is_new, is_new or p_mode = 'update');
  end loop;

  -- 4. child rows. Update mode replaces a child sheet only for codes that have rows in that sheet.
  delete from public.vocabulary_examples e using wb_codes m
   where e.vocabulary_id = m.id and m.write_children and not m.is_new
     and exists (select 1 from jsonb_array_elements(p->'examples') x where trim(x->>'vocabulary_code') = m.code);
  insert into public.vocabulary_examples (vocabulary_id, sentence_jp, sentence_vi, sort_order)
  select m.id, trim(x->>'sentence_jp'), trim(coalesce(x->>'sentence_vi', '')), (x->>'sort_order')::integer
  from jsonb_array_elements(p->'examples') x join wb_codes m on m.code = trim(x->>'vocabulary_code')
  where m.write_children;
  get diagnostics n_ex = row_count;

  delete from public.vocabulary_patterns e using wb_codes m
   where e.vocabulary_id = m.id and m.write_children and not m.is_new
     and exists (select 1 from jsonb_array_elements(p->'patterns') x where trim(x->>'vocabulary_code') = m.code);
  insert into public.vocabulary_patterns (vocabulary_id, pattern_jp, meaning_vi, sort_order)
  select m.id, trim(x->>'pattern_jp'), trim(coalesce(x->>'meaning_vi', '')), (x->>'sort_order')::integer
  from jsonb_array_elements(p->'patterns') x join wb_codes m on m.code = trim(x->>'vocabulary_code')
  where m.write_children;
  get diagnostics n_pa = row_count;

  delete from public.related_words e using wb_codes m
   where e.vocabulary_id = m.id and m.write_children and not m.is_new
     and exists (select 1 from jsonb_array_elements(p->'related_words') x where trim(x->>'vocabulary_code') = m.code);
  insert into public.related_words
    (vocabulary_id, target_vocabulary_id, word, reading, romaji, meaning, relation_type, example_jp, example_vi, nuance, sort_order)
  select m.id,
         (select v.id from public.vocabularies v where v.code = nullif(trim(coalesce(x->>'target_code', '')), '')),
         trim(x->>'word'), trim(x->>'reading'), trim(coalesce(x->>'romaji', '')), trim(x->>'meaning'),
         trim(x->>'relation_type'), trim(x->>'example_jp'), trim(coalesce(x->>'example_vi', '')),
         trim(coalesce(x->>'nuance', '')), (x->>'sort_order')::integer
  from jsonb_array_elements(p->'related_words') x join wb_codes m on m.code = trim(x->>'vocabulary_code')
  where m.write_children;
  get diagnostics n_re = row_count;

  -- 5. history (same transaction: committed together or not at all)
  insert into public.import_history (actor_id, mode, file_name, status, counts, inserted_codes, updated_codes, skipped_codes)
  values (auth.uid(), p_mode, left(coalesce(p_file_name, ''), 200), 'committed',
          chk->'counts', ins_codes, upd_codes, skip_codes)
  returning id into hist_id;

  return jsonb_build_object(
    'history_id', hist_id,
    'mode', p_mode,
    'categories_inserted', n_cat,
    'vocabularies_inserted', n_v_ins,
    'vocabularies_updated', n_v_upd,
    'vocabularies_skipped', n_v_skip,
    'examples_written', n_ex,
    'patterns_written', n_pa,
    'related_words_written', n_re,
    'inserted_codes', to_jsonb(ins_codes),
    'updated_codes', to_jsonb(upd_codes),
    'skipped_codes', to_jsonb(skip_codes)
  );
end;
$$;

-- ---------------------------------------------------------------- privileges
revoke all on function public.wb_err(text, bigint, text) from public, anon, authenticated;
revoke all on function public.admin_workbook_check(jsonb, text) from public, anon, authenticated;
revoke all on function public.admin_preview_workbook(jsonb, text) from public, anon;
grant execute on function public.admin_preview_workbook(jsonb, text) to authenticated;
revoke all on function public.admin_import_workbook(jsonb, text, boolean, text) from public, anon;
grant execute on function public.admin_import_workbook(jsonb, text, boolean, text) to authenticated;
