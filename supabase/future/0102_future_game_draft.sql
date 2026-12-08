-- DRAFT — IT Game architecture. Not applied. No gameplay is implemented by this file.
create table if not exists public.game_types (
  id           text primary key check (id ~ '^G[0-9]{3}$'),     -- G001..G006
  name         text not null,
  is_active    boolean not null default false,
  sort_order   integer not null default 0
);

create table if not exists public.game_modes (
  id                text primary key check (id in ('PRACTICE','RANKED')),
  requires_login    boolean not null,
  eligible_for_rank boolean not null,
  check (id <> 'PRACTICE' or (requires_login = false and eligible_for_rank = false)),
  check (id <> 'RANKED' or (requires_login = true and eligible_for_rank = true))
);
insert into public.game_modes (id, requires_login, eligible_for_rank) values
  ('PRACTICE', false, false), ('RANKED', true, true)
on conflict (id) do nothing;

-- Reusable question bank: versioned, optionally linked to a vocabulary word.
create table if not exists public.game_questions (
  id              uuid primary key default gen_random_uuid(),
  game_type_id    text not null references public.game_types(id),
  vocabulary_id   uuid references public.vocabularies(id) on delete set null,
  difficulty      smallint not null check (difficulty between 1 and 5),
  prompt          text not null check (length(prompt) between 1 and 1000),
  explanation     text not null default '',
  version         integer not null default 1 check (version >= 1),
  is_published    boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (id, version)
);

-- Options. is_correct is never readable by clients (no grant below). Ranked mode uses server validation.
create table if not exists public.game_question_options (
  question_id  uuid not null references public.game_questions(id) on delete cascade,
  option_no    smallint not null check (option_no between 1 and 6),
  label        text not null check (length(label) between 1 and 300),
  is_correct   boolean not null,
  primary key (question_id, option_no)
);

create table if not exists public.scoring_rules (
  id            uuid primary key default gen_random_uuid(),
  game_type_id  text not null references public.game_types(id),
  mode_id       text not null references public.game_modes(id),
  version       integer not null check (version >= 1),
  config        jsonb not null,                -- thresholds and weights are configuration, not constants
  is_active     boolean not null default false,
  created_at    timestamptz not null default now(),
  unique (game_type_id, mode_id, version)
);

create table if not exists public.game_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,   -- null for PRACTICE guests (not stored)
  game_type_id  text not null references public.game_types(id),
  mode_id       text not null references public.game_modes(id),
  status        text not null check (status in ('OPEN','SUBMITTED','VALIDATED','REJECTED')),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  check (mode_id <> 'RANKED' or user_id is not null)
);

create table if not exists public.game_session_questions (
  session_id    uuid not null references public.game_sessions(id) on delete cascade,
  position      smallint not null check (position >= 1),
  question_id   uuid not null references public.game_questions(id),
  question_version integer not null,
  primary key (session_id, position),
  unique (session_id, question_id)
);

create table if not exists public.game_answers (
  session_id    uuid not null,
  question_id   uuid not null,
  option_no     smallint not null check (option_no between 1 and 6),
  answered_at   timestamptz not null default now(),
  is_correct    boolean,                       -- filled by the server, never by the client
  primary key (session_id, question_id),
  foreign key (session_id, question_id) references public.game_session_questions(session_id, question_id) on delete cascade
);

create table if not exists public.game_results (
  session_id    uuid primary key references public.game_sessions(id) on delete cascade,
  score         integer not null check (score >= 0),
  correct_count integer not null check (correct_count >= 0),
  scoring_rule_id uuid references public.scoring_rules(id),
  validated_at  timestamptz not null default now()
);

alter table public.game_types enable row level security;
alter table public.game_modes enable row level security;
alter table public.game_questions enable row level security;
alter table public.game_question_options enable row level security;
alter table public.scoring_rules enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_session_questions enable row level security;
alter table public.game_answers enable row level security;
alter table public.game_results enable row level security;

create policy game_types_read on public.game_types for select to anon, authenticated using (true);
create policy game_modes_read on public.game_modes for select to anon, authenticated using (true);
create policy game_questions_read on public.game_questions for select to anon, authenticated using (is_published or public.is_admin());
create policy scoring_rules_read on public.scoring_rules for select to anon, authenticated using (is_active or public.is_admin());
create policy game_sessions_own on public.game_sessions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy game_results_own on public.game_results for select to authenticated
  using (exists (select 1 from public.game_sessions s where s.id = session_id and (s.user_id = auth.uid() or public.is_admin())));

-- No client grants for: game_question_options (answers), game_answers, game_results writes, game_sessions writes.
revoke all on public.game_types, public.game_modes, public.game_questions, public.game_question_options, public.scoring_rules,
  public.game_sessions, public.game_session_questions, public.game_answers, public.game_results from anon, authenticated;
grant select on public.game_types, public.game_modes, public.game_questions, public.scoring_rules to anon, authenticated;
grant select on public.game_sessions, public.game_results to authenticated;
