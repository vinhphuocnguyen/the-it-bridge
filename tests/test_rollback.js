// V0.3.3.1 — rollback of 0004 on PGlite. Proves the rollback removes only membership objects
// and leaves vocabulary, categories, admin RPCs and the 0001–0003 security model working.
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
(async () => {
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql", "0004_v0331_membership.sql"]) await db.exec(fs.readFileSync(M + f, "utf8"));
  const count = async sql => (await db.query(sql)).rows[0].c;
  const vocabBefore = await count(`select count(*)::int c from public.vocabularies`);
  const catBefore = await count(`select count(*)::int c from public.categories`);
  await db.exec(`insert into auth.users (id,email) values ('77777777-7777-7777-7777-777777777777','r@test.local')`);
  await db.exec(`update public.profiles set display_name='Giữ lại' where id='77777777-7777-7777-7777-777777777777'`);

  await db.exec(fs.readFileSync(path.join(ROOT, "supabase/rollback/0004_down.sql"), "utf8"));

  const tables = (await db.query(`select table_name from information_schema.tables where table_schema='public'`)).rows.map(r => r.table_name);
  ok("rollback removes avatars, user_learning_progress, user_favorites", !tables.includes("avatars") && !tables.includes("user_learning_progress") && !tables.includes("user_favorites"));
  ok("rollback removes save_profile and is_profile_complete", await count(`select count(*)::int c from pg_proc where proname in ('save_profile','is_profile_complete')`) === 0);
  const pcols = (await db.query(`select column_name from information_schema.columns where table_schema='public' and table_name='profiles'`)).rows.map(r => r.column_name);
  ok("rollback removes nickname, avatar_id, profile_completed_at", !pcols.includes("nickname") && !pcols.includes("avatar_id") && !pcols.includes("profile_completed_at"));
  ok("vocabulary rows unchanged by rollback", (await count(`select count(*)::int c from public.vocabularies`)) === vocabBefore);
  ok("categories unchanged by rollback", (await count(`select count(*)::int c from public.categories`)) === catBefore);
  ok("profiles and display_name kept", (await db.query(`select display_name from public.profiles where id='77777777-7777-7777-7777-777777777777'`)).rows[0].display_name === "Giữ lại");
  ok("0003 admin RPCs still exist after rollback", await count(`select count(*)::int c from pg_proc where proname like 'admin_%'`) === 3);
  ok("is_admin() still exists after rollback", await count(`select count(*)::int c from pg_proc where proname='is_admin'`) === 1);
  ok("rollback is idempotent (second run does not fail)", await (async () => { try { await db.exec(fs.readFileSync(path.join(ROOT, "supabase/rollback/0004_down.sql"), "utf8")); return true; } catch (e) { return false; } })());
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.stack || e.message); process.exit(1); });
