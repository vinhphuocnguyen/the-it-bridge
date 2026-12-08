// V0.3.3.1 — future migration drafts (supabase/future). Loaded into a THROW-AWAY PGlite database only.
// Checks: SQL parses and applies after 0001–0004, RLS is on, clients cannot write points or answers,
// the public leaderboard exposes no email or user identifiers. Never connects to Supabase.
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
const F = path.join(ROOT, "supabase/future") + path.sep;
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };

(async () => {
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql", "0004_v0331_membership.sql"])
    await db.exec(fs.readFileSync(M + f, "utf8"));

  const drafts = ["0101_future_content_draft.sql", "0102_future_game_draft.sql", "0103_future_ranking_draft.sql", "0104_future_analytics_draft.sql"];
  for (const d of drafts) {
    try { await db.exec(fs.readFileSync(F + d, "utf8")); ok(`draft ${d} parses and applies to scratch DB`, true); }
    catch (e) { ok(`draft ${d} parses and applies to scratch DB`, false, e.message); }
  }

  const q = (sql, p) => db.query(sql, p);
  const tables = (await q(`select table_name from information_schema.tables where table_schema='public'`)).rows.map(r => r.table_name);
  const expected = ["document_categories","podcasts","podcast_transcripts","documents","culture_articles",
    "game_types","game_modes","game_questions","game_question_options","scoring_rules","game_sessions","game_session_questions","game_answers","game_results",
    "rank_levels","user_ranking_consents","rank_point_transactions","user_rank_summary","achievements","user_achievements",
    "site_daily_statistics","content_daily_statistics","user_game_statistics"];
  const missing = expected.filter(t => !tables.includes(t));
  ok("all planned future tables exist (23 incl. none missing)", missing.length === 0, missing.join(","));

  const rls = (await q(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relrowsecurity=false and c.relname = any($1)`, [expected])).rows.map(r => r.relname);
  ok("RLS enabled on every future table", rls.length === 0, rls.join(","));

  const priv = async (role, t, p) => (await q(`select has_table_privilege($1,$2,$3) x`, [role, "public." + t, p])).rows[0].x;
  ok("clients cannot write rank_point_transactions", !(await priv("authenticated", "rank_point_transactions", "INSERT")) && !(await priv("authenticated", "rank_point_transactions", "UPDATE")));
  ok("clients cannot write user_rank_summary (points total)", !(await priv("authenticated", "user_rank_summary", "INSERT")) && !(await priv("authenticated", "user_rank_summary", "UPDATE")));
  ok("guests cannot read game answer keys (game_question_options)", !(await priv("anon", "game_question_options", "SELECT")));
  ok("clients cannot write game_answers (server validates)", !(await priv("authenticated", "game_answers", "INSERT")));
  ok("guests cannot read private rank points", !(await priv("anon", "rank_point_transactions", "SELECT")) && !(await priv("anon", "user_rank_summary", "SELECT")));
  ok("guests cannot read podcast drafts table directly for writes", !(await priv("anon", "podcasts", "INSERT")));

  // Idempotency and duplicate-reward protection on points.
  await db.exec(`insert into auth.users (id, email) values ('55555555-5555-5555-5555-555555555555','p@test.local') on conflict do nothing;`);
  await db.exec(`insert into public.rank_point_transactions (user_id, points, reason, idempotency_key) values ('55555555-5555-5555-5555-555555555555', 10, 'ADJUSTMENT', 'key-0000001')`);
  let dup1 = false; try { await db.exec(`insert into public.rank_point_transactions (user_id, points, reason, idempotency_key) values ('55555555-5555-5555-5555-555555555555', 10, 'ADJUSTMENT', 'key-0000001')`); } catch (e) { dup1 = true; }
  ok("points: same idempotency key cannot be applied twice", dup1);
  let dup2 = false; try {
    await db.exec(`insert into public.game_sessions (id, user_id, game_type_id, mode_id, status) values ('66666666-6666-6666-6666-666666666666','55555555-5555-5555-5555-555555555555','G001','RANKED','VALIDATED')`);
    await db.exec(`insert into public.rank_point_transactions (user_id, game_session_id, points, reason, idempotency_key) values ('55555555-5555-5555-5555-555555555555','66666666-6666-6666-6666-666666666666', 5, 'GAME_RANKED', 'key-game-0001')`);
    await db.exec(`insert into public.rank_point_transactions (user_id, game_session_id, points, reason, idempotency_key) values ('55555555-5555-5555-5555-555555555555','66666666-6666-6666-6666-666666666666', 5, 'GAME_RANKED', 'key-game-0002')`);
  } catch (e) { dup2 = true; }
  ok("points: one reward per verified game session", dup2);

  // Ranking consent: explicit, default off; leaderboard shows only consenting members.
  await db.exec(`insert into public.profiles (id, nickname, role) select id, 'Người chơi', 'USER' from auth.users where id='55555555-5555-5555-5555-555555555555' on conflict (id) do update set nickname='Người chơi'`).catch(() => {});
  await db.exec(`insert into public.user_rank_summary (user_id, total_points) values ('55555555-5555-5555-5555-555555555555', 10)`);
  const lbNoConsent = (await q(`select count(*)::int c from public.public_leaderboard`)).rows[0].c;
  ok("leaderboard excludes users without ranking consent", lbNoConsent === 0, "rows=" + lbNoConsent);
  await db.exec(`insert into public.user_ranking_consents (user_id, consented_at) values ('55555555-5555-5555-5555-555555555555', now())`);
  const lb = (await q(`select * from public.public_leaderboard`)).rows;
  ok("leaderboard shows consenting member", lb.length === 1, "rows=" + lb.length);
  const cols = (await q(`select column_name from information_schema.columns where table_schema='public' and table_name='public_leaderboard'`)).rows.map(r => r.column_name);
  ok("leaderboard columns: nickname, avatar, rank, points, position only",
    JSON.stringify(cols.sort()) === JSON.stringify(["avatar_id","nickname","rank_level","rank_points","ranking_position"]), JSON.stringify(cols));
  ok("leaderboard exposes no email, user_id or auth identifiers", !cols.some(c => /email|user_id|^id$|auth|password/.test(c)));
  ok("guests can read the leaderboard", await (async () => (await q(`select has_table_privilege('anon','public.public_leaderboard','SELECT') x`)).rows[0].x)());


  // Nothing from the drafts is in the active migrations folder.
  const mig = fs.readdirSync(M).filter(f => /^01\d\d_/.test(f));
  ok("no future draft is inside supabase/migrations/", mig.length === 0, mig.join(","));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.stack || e.message); process.exit(1); });
