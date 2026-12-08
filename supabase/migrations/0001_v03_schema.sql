-- THE IT BRIDGE — V0.3 schema (PostgreSQL / Supabase)
-- THE IT BRIDGE — V0.3.2 schema. Migration 1 of 3 (0001 → 0002 → 0003).
-- Idempotent: safe to re-run, including over a V0.3.1 database. Contains NO secrets.
-- Writes to content tables are NOT granted to authenticated: they go through the SECURITY DEFINER RPCs in 0003.
-- Assumptions (see README): anonymous read of published content; Admin is set manually via SQL.

-- gen_random_uuid() is built into PostgreSQL 13+ (no extension needed)

-- ---------------------------------------------------------------- categories
create table if not exists public.categories (
  id          text primary key,              -- stable key, e.g. 'dev', 'test'
  name        text not null,
  description text not null default '',
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role         text not null default 'USER' check (role in ('ADMIN', 'USER')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------- vocabularies
create table if not exists public.vocabularies (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique check (code ~ '^IT-[0-9]{4,}$'),
  word         text not null check (length(word) between 1 and 60),
  reading      text not null check (length(reading) between 1 and 120),
  romaji       text not null default '',
  pos          text not null default '',      -- kept from V0.2 (content preservation)
  meaning      text not null check (length(meaning) between 1 and 500),
  usage        text not null default '',
  nuance       text not null default '',
  note         text not null default '',      -- kept from V0.2 (content preservation)
  jlpt_level   text check (jlpt_level in ('N5','N4','N3','N2','N1')),   -- nullable: no JLPT data in V0.2
  category_id  text references public.categories(id) on delete set null,
  is_published boolean not null default false,
  created_by   uuid references auth.users(id) on delete set null,
  updated_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz                    -- soft delete (FR-010), no delete UI in V0.3
);
-- Normalised search text (see fold_vi). Maintained by trigger; never written by the app.
alter table public.vocabularies add column if not exists search_text text not null default '';
create index if not exists vocabularies_category_idx on public.vocabularies (category_id);
create index if not exists vocabularies_published_idx on public.vocabularies (is_published) where deleted_at is null;

-- ---------------------------------------------------------------- examples
create table if not exists public.vocabulary_examples (
  id            uuid primary key default gen_random_uuid(),
  vocabulary_id uuid not null references public.vocabularies(id) on delete cascade,
  sentence_jp   text not null,
  sentence_vi   text not null default '',
  sort_order    integer not null default 0,
  unique (vocabulary_id, sort_order)
);
create index if not exists vocabulary_examples_vocab_idx on public.vocabulary_examples (vocabulary_id);

-- ---------------------------------------------------------------- usage patterns (F-02)
create table if not exists public.vocabulary_patterns (
  id            uuid primary key default gen_random_uuid(),
  vocabulary_id uuid not null references public.vocabularies(id) on delete cascade,
  pattern_jp    text not null,
  meaning_vi    text not null default '',
  sort_order    integer not null default 0,
  unique (vocabulary_id, sort_order)
);
create index if not exists vocabulary_patterns_vocab_idx on public.vocabulary_patterns (vocabulary_id);

-- ---------------------------------------------------------------- related words (F-01, F-08)
create table if not exists public.related_words (
  id                  uuid primary key default gen_random_uuid(),
  vocabulary_id       uuid not null references public.vocabularies(id) on delete cascade,
  target_vocabulary_id uuid references public.vocabularies(id) on delete set null,
  word                text not null,
  reading             text not null,
  romaji              text not null default '',
  meaning             text not null,
  relation_type       text not null check (relation_type in ('SYNONYM', 'ANTONYM', 'CONTRAST')),
  example_jp          text not null,
  example_vi          text not null default '',
  nuance              text not null default '',
  sort_order          integer not null default 0,
  unique (vocabulary_id, relation_type, sort_order)
);
create index if not exists related_words_vocab_idx on public.related_words (vocabulary_id);
create index if not exists related_words_target_idx on public.related_words (target_vocabulary_id);

-- Max 3 SYNONYM and max 3 ANTONYM/CONTRAST per word (V0.2 rule, F-07).
-- V0.3.2: runs on UPDATE too, and locks the parent word row first so two concurrent writers
-- cannot both pass the count (race fix). The error uses errcode P0001 (mapped to LIMIT in the app).
create or replace function public.enforce_related_limit()
returns trigger language plpgsql as $$
declare
  total integer;
begin
  perform 1 from public.vocabularies v where v.id = new.vocabulary_id for update;
  select count(*) into total
  from public.related_words r
  where r.vocabulary_id = new.vocabulary_id
    and r.id <> new.id
    and ((new.relation_type = 'SYNONYM') = (r.relation_type = 'SYNONYM'));
  if total >= 3 then
    raise exception 'related_limit: at most 3 synonyms and 3 antonyms/contrasts per word' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists related_words_limit on public.related_words;
create trigger related_words_limit
  before insert or update of relation_type, vocabulary_id on public.related_words
  for each row execute function public.enforce_related_limit();

-- ---------------------------------------------------------------- code is immutable (V0.3.2, item 6)
create or replace function public.vocabularies_guard_code()
returns trigger language plpgsql as $$
begin
  if new.code is distinct from old.code then
    raise exception 'code_immutable: vocabulary code cannot be changed' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists vocabularies_guard_code on public.vocabularies;
create trigger vocabularies_guard_code
  before update of code on public.vocabularies
  for each row execute function public.vocabularies_guard_code();

-- ---------------------------------------------------------------- search normalisation (V0.3.2, item 4)
-- Folds Vietnamese diacritics the same way the browser does (NFD, strip combining marks, đ → d).
-- Generated from Unicode data; js/utils.js fold() must stay identical.
create or replace function public.fold_vi(s text)
returns text language sql immutable as $$
  select lower(translate(coalesce(s, ''),
    $FROM$ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝàáâãäåçèéêëìíîïñòóôõöùúûüýÿĀāĂăĄąĆćĈĉĊċČčĎďĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĨĩĪīĬĭĮįİĴĵĶķĹĺĻļĽľŃńŅņŇňŌōŎŏŐőŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽžƠơƯưǍǎǏǐǑǒǓǔǕǖǗǘǙǚǛǜǞǟǠǡǦǧǨǩǪǫǬǭǰǴǵǸǹǺǻȀȁȂȃȄȅȆȇȈȉȊȋȌȍȎȏȐȑȒȓȔȕȖȗȘșȚțȞȟȦȧȨȩȪȫȬȭȮȯȰȱȲȳḀḁḂḃḄḅḆḇḈḉḊḋḌḍḎḏḐḑḒḓḔḕḖḗḘḙḚḛḜḝḞḟḠḡḢḣḤḥḦḧḨḩḪḫḬḭḮḯḰḱḲḳḴḵḶḷḸḹḺḻḼḽḾḿṀṁṂṃṄṅṆṇṈṉṊṋṌṍṎṏṐṑṒṓṔṕṖṗṘṙṚṛṜṝṞṟṠṡṢṣṤṥṦṧṨṩṪṫṬṭṮṯṰṱṲṳṴṵṶṷṸṹṺṻṼṽṾṿẀẁẂẃẄẅẆẇẈẉẊẋẌẍẎẏẐẑẒẓẔẕẖẗẘẙẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẸẹẺẻẼẽẾếỀềỂểỄễỆệỈỉỊịỌọỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỤụỦủỨứỪừỬửỮữỰựỲỳỴỵỶỷỸỹĐđ$FROM$,
    $TO$aaaaaaceeeeiiiinooooouuuuyaaaaaaceeeeiiiinooooouuuuyyaaaaaaccccccccddeeeeeeeeeegggggggghhiiiiiiiiijjkkllllllnnnnnnoooooorrrrrrssssssssttttuuuuuuuuuuuuwwyyyzzzzzzoouuaaiioouuuuuuuuuuaaaaggkkoooojggnnaaaaaaeeeeiiiioooorrrruuuusstthhaaeeooooooooyyaabbbbbbccddddddddddeeeeeeeeeeffgghhhhhhhhhhiiiikkkkkkllllllllmmmmmmnnnnnnnnoooooooopppprrrrrrrrssssssssssttttttttuuuuuuuuuuvvvvwwwwwwwwwwxxxxyyzzzzzzhtwyaaaaaaaaaaaaaaaaaaaaaaaaeeeeeeeeeeeeeeeeiiiioooooooooooooooooooooooouuuuuuuuuuuuuuyyyyyyyydd$TO$));
$$;

create or replace function public.vocabularies_search_text()
returns trigger language plpgsql as $$
begin
  new.search_text := public.fold_vi(
    coalesce(new.code, '') || ' ' || coalesce(new.word, '') || ' ' || coalesce(new.reading, '') || ' ' ||
    coalesce(new.romaji, '') || ' ' || coalesce(new.meaning, '') || ' ' || coalesce(new.note, ''));
  return new;
end $$;

drop trigger if exists vocabularies_search_text on public.vocabularies;
create trigger vocabularies_search_text
  before insert or update of code, word, reading, romaji, meaning, note on public.vocabularies
  for each row execute function public.vocabularies_search_text();


-- ---------------------------------------------------------------- updated_at maintenance
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists vocabularies_touch on public.vocabularies;
create trigger vocabularies_touch before update on public.vocabularies
  for each row execute function public.touch_updated_at();

-- Backfill rows that existed before V0.3.2 (search_text was empty). updated_at is NOT changed:
-- the touch trigger is disabled only for this statement.
alter table public.vocabularies disable trigger vocabularies_touch;
update public.vocabularies set search_text = public.fold_vi(
    coalesce(code, '') || ' ' || coalesce(word, '') || ' ' || coalesce(reading, '') || ' ' ||
    coalesce(romaji, '') || ' ' || coalesce(meaning, '') || ' ' || coalesce(note, ''))
 where search_text = '' or search_text is null;
alter table public.vocabularies enable trigger vocabularies_touch;

-- ---------------------------------------------------------------- role helpers
-- SECURITY DEFINER so policies can read profiles without recursion.
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'ADMIN'
  );
$$;

-- New accounts always get role USER. Role is never read from user metadata (SEC-003).
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''), 'USER')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- grants (defence in depth with RLS)
grant usage on schema public to anon, authenticated;

-- Trigger/helper functions: nobody calls them directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.enforce_related_limit() from public, anon, authenticated;
revoke execute on function public.vocabularies_guard_code() from public, anon, authenticated;
revoke execute on function public.vocabularies_search_text() from public, anon, authenticated;
-- RLS policies call is_admin() as the requesting role, so anon/authenticated keep EXECUTE on it.
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
revoke execute on function public.fold_vi(text) from public;
grant execute on function public.fold_vi(text) to anon, authenticated;

-- Column-level lock: nobody but the database owner can change role (AC-007).
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

grant select on public.categories to anon, authenticated;

-- Content tables: SELECT only. No INSERT/UPDATE/DELETE grant to any client role.
-- All writes go through admin_save_vocabulary / admin_soft_delete_vocabulary / admin_set_published (0003),
-- which run as the table owner and check is_admin() themselves.
revoke all on public.vocabularies, public.vocabulary_examples, public.vocabulary_patterns, public.related_words
  from anon, authenticated;
grant select on public.vocabularies to anon, authenticated;
grant select on public.vocabulary_examples, public.vocabulary_patterns, public.related_words to anon, authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.categories          enable row level security;
alter table public.profiles            enable row level security;
alter table public.vocabularies        enable row level security;
alter table public.vocabulary_examples enable row level security;
alter table public.vocabulary_patterns enable row level security;
alter table public.related_words       enable row level security;

drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select to anon, authenticated using (true);

drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own_name on public.profiles;
create policy profiles_update_own_name on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Vocabularies: public sees published, non-deleted rows; admin sees all (FR-011).
drop policy if exists vocab_read on public.vocabularies;
create policy vocab_read on public.vocabularies for select to anon, authenticated
  using ((is_published and deleted_at is null) or public.is_admin());

-- Admin reads drafts/deleted rows through vocab_read. Writes: RPC only (no write policy, no write grant).
drop policy if exists vocab_insert_admin on public.vocabularies;
drop policy if exists vocab_update_admin on public.vocabularies;

-- Child tables: readable when the parent is readable; writable by admin only.
drop policy if exists examples_read on public.vocabulary_examples;
create policy examples_read on public.vocabulary_examples for select to anon, authenticated
  using (exists (select 1 from public.vocabularies v where v.id = vocabulary_id
         and ((v.is_published and v.deleted_at is null) or public.is_admin())));

drop policy if exists patterns_read on public.vocabulary_patterns;
create policy patterns_read on public.vocabulary_patterns for select to anon, authenticated
  using (exists (select 1 from public.vocabularies v where v.id = vocabulary_id
         and ((v.is_published and v.deleted_at is null) or public.is_admin())));

drop policy if exists related_read on public.related_words;
create policy related_read on public.related_words for select to anon, authenticated
  using (exists (select 1 from public.vocabularies v where v.id = vocabulary_id
         and ((v.is_published and v.deleted_at is null) or public.is_admin())));

drop policy if exists examples_write_admin on public.vocabulary_examples;
drop policy if exists patterns_write_admin on public.vocabulary_patterns;
drop policy if exists related_write_admin on public.related_words;

-- Seed the six V0.2 categories (idempotent).
insert into public.categories (id, name, sort_order) values
  ('dev',   'Thiết kế & Phát triển', 1),
  ('test',  'Kiểm thử & Chất lượng', 2),
  ('infra', 'Mạng & Hạ tầng', 3),
  ('pm',    'Quản lý dự án', 4),
  ('req',   'Yêu cầu & Đặc tả', 5),
  ('ops',   'Vận hành & Hỗ trợ', 6)
on conflict (id) do update set name = excluded.name, sort_order = excluded.sort_order;

-- Legacy V0.3.0 create RPC removed in V0.3.2 (superseded by admin_save_vocabulary in 0003).
drop function if exists public.admin_create_vocabulary(jsonb);
