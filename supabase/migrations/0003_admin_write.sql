-- THE IT BRIDGE — V0.3.2 admin write operations. Migration 3 of 3 (0001 → 0002 → 0003).
-- Idempotent: safe to re-run. Contains NO secrets.
-- Every function re-checks is_admin() itself. The UI check is NOT a security boundary.
-- Every function is SECURITY DEFINER with a fixed search_path and EXECUTE only for authenticated.

-- ---------------------------------------------------------------- save (create or update)
-- p_id null  → create. The code in p is used (must match IT-####; unique).
-- p_id set   → update. The code is IMMUTABLE: a different code in p is rejected.
-- Children (examples, patterns, related) are replaced as a set in ONE transaction.
create or replace function public.admin_save_vocabulary(p jsonb, p_id uuid default null)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  vid uuid;
  current_code text;
  item jsonb;
  i integer;
  tgt uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if coalesce(trim(p->>'word'), '') = '' or coalesce(trim(p->>'reading'), '') = ''
     or coalesce(trim(p->>'meaning'), '') = '' then
    raise exception 'invalid: word, reading and meaning are required' using errcode = '23502';
  end if;

  if p_id is null then
    insert into public.vocabularies
      (code, word, reading, romaji, pos, meaning, usage, nuance, note, category_id, jlpt_level, is_published, created_by, updated_by)
    values
      (p->>'code', p->>'word', p->>'reading', coalesce(p->>'romaji', ''), coalesce(p->>'pos', ''),
       p->>'meaning', coalesce(p->>'usage', ''), coalesce(p->>'nuance', ''), coalesce(p->>'note', ''),
       nullif(p->>'category_id', ''), nullif(p->>'jlpt_level', ''),
       coalesce((p->>'is_published')::boolean, false), auth.uid(), auth.uid())
    returning id into vid;
  else
    select v.code into current_code from public.vocabularies v where v.id = p_id and v.deleted_at is null;
    if current_code is null then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    if coalesce(p->>'code', current_code) <> current_code then
      raise exception 'code_immutable: vocabulary code cannot be changed' using errcode = '23514';
    end if;
    update public.vocabularies set
      word = p->>'word', reading = p->>'reading', romaji = coalesce(p->>'romaji', ''),
      pos = coalesce(p->>'pos', ''), meaning = p->>'meaning',
      usage = coalesce(p->>'usage', ''), nuance = coalesce(p->>'nuance', ''), note = coalesce(p->>'note', ''),
      category_id = nullif(p->>'category_id', ''), jlpt_level = nullif(p->>'jlpt_level', ''),
      is_published = coalesce((p->>'is_published')::boolean, false), updated_by = auth.uid()
    where id = p_id
    returning id into vid;
    delete from public.related_words where vocabulary_id = vid;
    delete from public.vocabulary_examples where vocabulary_id = vid;
    delete from public.vocabulary_patterns where vocabulary_id = vid;
  end if;

  i := 0;
  for item in select value from jsonb_array_elements(coalesce(p->'examples', '[]'::jsonb)) loop
    i := i + 1;
    insert into public.vocabulary_examples (vocabulary_id, sentence_jp, sentence_vi, sort_order)
    values (vid, item->>'jp', coalesce(item->>'vi', ''), i);
  end loop;

  i := 0;
  for item in select value from jsonb_array_elements(coalesce(p->'patterns', '[]'::jsonb)) loop
    i := i + 1;
    insert into public.vocabulary_patterns (vocabulary_id, pattern_jp, meaning_vi, sort_order)
    values (vid, item->>'jp', coalesce(item->>'vi', ''), i);
  end loop;

  i := 0;
  for item in select value from jsonb_array_elements(coalesce(p->'related', '[]'::jsonb)) loop
    i := i + 1;
    tgt := null;
    if coalesce(item->>'target_code', '') <> '' then
      select v.id into tgt from public.vocabularies v where v.code = item->>'target_code' and v.deleted_at is null;
    end if;
    insert into public.related_words
      (vocabulary_id, target_vocabulary_id, word, reading, romaji, meaning, relation_type,
       example_jp, example_vi, nuance, sort_order)
    values
      (vid, tgt, item->>'word', item->>'reading', coalesce(item->>'romaji', ''), item->>'meaning',
       item->>'relation_type', item->>'example_jp', coalesce(item->>'example_vi', ''),
       coalesce(item->>'nuance', ''), i);
  end loop;

  return vid;
end $$;

-- ---------------------------------------------------------------- publish / unpublish
create or replace function public.admin_set_published(p_id uuid, p_published boolean)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.vocabularies set is_published = p_published, updated_by = auth.uid()
   where id = p_id and deleted_at is null;
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;
end $$;

-- ---------------------------------------------------------------- soft delete
-- Hides the word from everyone (RLS also filters deleted rows). Keeps data for recovery.
create or replace function public.admin_soft_delete_vocabulary(p_id uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.vocabularies
     set deleted_at = now(), is_published = false, updated_by = auth.uid()
   where id = p_id and deleted_at is null;
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;
end $$;

-- ---------------------------------------------------------------- grants
revoke all on function public.admin_save_vocabulary(jsonb, uuid) from public, anon;
grant execute on function public.admin_save_vocabulary(jsonb, uuid) to authenticated;
revoke all on function public.admin_set_published(uuid, boolean) from public, anon;
grant execute on function public.admin_set_published(uuid, boolean) to authenticated;
revoke all on function public.admin_soft_delete_vocabulary(uuid) from public, anon;
grant execute on function public.admin_soft_delete_vocabulary(uuid) to authenticated;
