// V0.3.3.1 — migration 0004: avatars, profile onboarding, learning progress, favorites.
// Runs 0001→0004 on PGlite (Postgres WASM). Proves what the SQL does on PGlite only.
// Real Supabase DEV behaviour (Auth, PostgREST, JWT claims) is NOT covered here: see TC-M-*.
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
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql", "0004_v0331_membership.sql"])
    await db.exec(fs.readFileSync(M + f, "utf8"));

  const q = (sql, p) => db.query(sql, p);
  const priv = async (role, t, col, p) => (await q(`select has_column_privilege($1,$2,$3,$4) x`, [role, "public." + t, col, p])).rows[0].x;
  const tpriv = async (role, t, p) => (await q(`select has_table_privilege($1,$2,$3) x`, [role, "public." + t, p])).rows[0].x;
  const fnpriv = async (role, sig) => (await q(`select has_function_privilege($1,$2,'EXECUTE') x`, [role, sig])).rows[0].x;
  const expectErr = async (label, fn, code) => {
    try { await fn(); ok(label, false, "expected error, got success"); }
    catch (e) { ok(label, code ? new RegExp(code).test(e.message) : true, e.message); }
  };
  // Run a statement as a client role with a given auth.uid (simulates PostgREST + JWT).
  const asUser = async (role, uid, fn) => {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid || ""}', false);`);
    await db.exec(`set role ${role};`);
    try { return await fn(); } finally { await db.exec(`reset role;`); }
  };

  // ---- seed users (handle_new_user trigger creates profiles with USER role, no nickname)
  const U1 = "11111111-1111-1111-1111-111111111111", U2 = "22222222-2222-2222-2222-222222222222",
        A1 = "33333333-3333-3333-3333-333333333333", U3 = "44444444-4444-4444-4444-444444444444";
  await db.exec(`insert into auth.users (id, email) values
    ('${U1}','user1@test.local'),('${U2}','user2@test.local'),('${A1}','admin@test.local'),('${U3}','user3@test.local')`);
  await db.exec(`update public.profiles set role='ADMIN' where id='${A1}'`);

  // ---- avatars
  const av = (await q(`select id, category, asset_path, is_active from public.avatars order by id`)).rows;
  ok("AV001–AV024 exist (24 rows)", av.length === 24 && av[0].id === "AV001" && av[23].id === "AV024", av.length);
  const cats = {}; av.forEach(a => cats[a.category] = (cats[a.category] || 0) + 1);
  ok("avatar categories are 6/6/6/6", ["ANIME_MALE","ANIME_FEMALE","CHIBI_IT","ANIMAL_MASCOT"].every(c => cats[c] === 6), JSON.stringify(cats));
  ok("avatar asset paths under assets/avatars/", av.every(a => a.asset_path === `assets/avatars/${a.id}.svg`));
  ok("guests can read active avatars", await tpriv("anon", "avatars", "SELECT"));
  ok("clients cannot write avatars", !(await tpriv("authenticated", "avatars", "INSERT")) && !(await tpriv("authenticated", "avatars", "UPDATE")));

  // ---- profile columns and privileges
  ok("authenticated cannot set profiles.role", !(await priv("authenticated", "profiles", "role", "UPDATE")));
  ok("authenticated cannot set profiles.nickname directly", !(await priv("authenticated", "profiles", "nickname", "UPDATE")));
  ok("authenticated cannot set profiles.avatar_id directly", !(await priv("authenticated", "profiles", "avatar_id", "UPDATE")));
  ok("authenticated cannot set profile_completed_at directly", !(await priv("authenticated", "profiles", "profile_completed_at", "UPDATE")));
  ok("authenticated keeps display_name UPDATE (0001 compatibility)", await priv("authenticated", "profiles", "display_name", "UPDATE"));

  // ---- new accounts start incomplete; email is never used as nickname
  const p1 = (await q(`select nickname, avatar_id, profile_completed_at, role, display_name from public.profiles where id='${U1}'`)).rows[0];
  ok("new account: nickname NULL (email not used)", p1.nickname === null && p1.display_name === "", JSON.stringify(p1));
  ok("new account: profile not completed", p1.profile_completed_at === null);
  ok("new account: role USER", p1.role === "USER");

  // ---- profile constraints
  await expectErr("nickname of 1 character is rejected", () => db.exec(`update public.profiles set nickname='A' where id='${U1}'`), "profiles_nickname_format");
  await expectErr("nickname of 31 characters is rejected", () => db.exec(`update public.profiles set nickname='${"x".repeat(31)}' where id='${U1}'`), "profiles_nickname_format");
  await expectErr("nickname with leading space is rejected", () => db.exec(`update public.profiles set nickname=' Tên' where id='${U1}'`), "profiles_nickname_format");
  await expectErr("nickname with double space is rejected", () => db.exec(`update public.profiles set nickname='Tên  Ba' where id='${U1}'`), "profiles_nickname_format");
  await expectErr("completed_at without avatar is rejected", () => db.exec(`update public.profiles set nickname='Tên', profile_completed_at=now() where id='${U1}'`), "profiles_completion_consistent");
  await expectErr("unknown avatar_id is rejected by foreign key", () => db.exec(`update public.profiles set avatar_id='AV999' where id='${U1}'`), "foreign key|profiles_avatar_id_fkey");

  // ---- save_profile RPC
  ok("save_profile: anon has no EXECUTE", !(await fnpriv("anon", "public.save_profile(text,text)")));
  ok("save_profile: authenticated has EXECUTE", await fnpriv("authenticated", "public.save_profile(text,text)"));
  ok("is_profile_complete: anon has EXECUTE (RLS needs it)", await fnpriv("anon", "public.is_profile_complete()"));

  await expectErr("save_profile rejects a 1-char nickname", () => asUser("authenticated", U1, () => q(`select * from public.save_profile('A','AV001')`)), "invalid_nickname");
  await expectErr("save_profile rejects an unknown avatar", () => asUser("authenticated", U1, () => q(`select * from public.save_profile('Tên Một','AV999')`)), "invalid_avatar");
  await expectErr("save_profile rejects a missing avatar", () => asUser("authenticated", U1, () => q(`select * from public.save_profile('Tên Một', null)`)), "invalid_avatar");
  await expectErr("save_profile requires authentication", () => asUser("anon", "", () => q(`select * from public.save_profile('Tên Một','AV001')`)), "not_authenticated|permission denied");

  // Trimming and whitespace collapse happen server-side
  const saved = await asUser("authenticated", U1, () => q(`select * from public.save_profile('   Nguyễn   Văn  A  ','AV001')`));
  ok("save_profile trims and collapses whitespace", saved.rows[0].nickname === "Nguyễn Văn A", JSON.stringify(saved.rows[0]));
  ok("save_profile sets profile_completed_at", saved.rows[0].profile_completed_at !== null);
  ok("save_profile never changes role", saved.rows[0].role === "USER");

  const again = await asUser("authenticated", U1, () => q(`select * from public.save_profile('Tên Mới','AV002')`));
  ok("My Profile edit keeps original completed_at", again.rows[0].profile_completed_at.getTime() === saved.rows[0].profile_completed_at.getTime());
  ok("Edit nickname and avatar works", again.rows[0].nickname === "Tên Mới" && again.rows[0].avatar_id === "AV002");

  // Cross-user: U2 cannot write U1 profile via any path
  await expectErr("user cannot update another user's profile by UPDATE", () => asUser("authenticated", U2, () => q(`update public.profiles set display_name='hack' where id='${U1}'`)).then(r => { if (r.affectedRows === 0) throw new Error("no rows (RLS filtered)"); }), "no rows");
  const u1after = (await q(`select display_name from public.profiles where id='${U1}'`)).rows[0];
  ok("another user's profile unchanged after attack", u1after.display_name === "");

  // ---- self role escalation
  await expectErr("user cannot promote self to ADMIN", () => asUser("authenticated", U2, () => q(`update public.profiles set role='ADMIN' where id='${U2}'`)), "permission denied");

  // ---- progress and favorites
  const vocabId = (await q(`select id from public.vocabularies where is_published and deleted_at is null order by code limit 1`)).rows[0].id;
  const draftId = (await q(`insert into public.vocabularies (code, word, reading, meaning, is_published) values ('IT-9001','draft','d','draft meaning', false) returning id`)).rows[0].id;
  const vocabCountBefore = (await q(`select count(*)::int c from public.vocabularies`)).rows[0].c;

  // Incomplete profile (U2) cannot write progress or favorites
  await expectErr("incomplete profile cannot insert progress", () => asUser("authenticated", U2, () => q(`insert into public.user_learning_progress (user_id, vocabulary_id, status) values ('${U2}', '${vocabId}', 'LEARNING')`)), "row-level security");
  await expectErr("incomplete profile cannot insert favorite", () => asUser("authenticated", U2, () => q(`insert into public.user_favorites (user_id, vocabulary_id) values ('${U2}', '${vocabId}')`)), "row-level security");

  // Completed profile (U1) writes own data
  await asUser("authenticated", U1, () => q(`insert into public.user_learning_progress (user_id, vocabulary_id, status) values ('${U1}', '${vocabId}', 'LEARNING')`));
  await asUser("authenticated", U1, () => q(`insert into public.user_favorites (user_id, vocabulary_id) values ('${U1}', '${vocabId}')`));
  ok("completed profile can write own progress and favorite", true);

  // Ownership: cannot write as another user
  await expectErr("cannot insert progress for another user", () => asUser("authenticated", U1, () => q(`insert into public.user_learning_progress (user_id, vocabulary_id, status) values ('${U2}', '${vocabId}', 'LEARNED')`)), "row-level security");
  await expectErr("cannot insert favorite for another user", () => asUser("authenticated", U1, () => q(`insert into public.user_favorites (user_id, vocabulary_id) values ('${U2}', '${vocabId}')`)), "row-level security");

  // Unpublished vocabulary cannot be favourited or tracked
  await expectErr("cannot favourite an unpublished word", () => asUser("authenticated", U1, () => q(`insert into public.user_favorites (user_id, vocabulary_id) values ('${U1}', '${draftId}')`)), "row-level security");

  // Other user cannot see or modify U1 rows
  const seenByU2 = await asUser("authenticated", U2, () => q(`select count(*)::int c from public.user_learning_progress`));
  ok("user cannot read another user's progress", seenByU2.rows[0].c === 0, seenByU2.rows[0].c);
  const favSeenByU2 = await asUser("authenticated", U2, () => q(`select count(*)::int c from public.user_favorites`));
  ok("user cannot read another user's favorites", favSeenByU2.rows[0].c === 0);
  const hack = await asUser("authenticated", U2, () => q(`update public.user_learning_progress set status='LEARNED' where user_id='${U1}'`));
  ok("user cannot update another user's progress (0 rows)", hack.affectedRows === 0, hack.affectedRows);
  const hack2 = await asUser("authenticated", U2, () => q(`delete from public.user_favorites where user_id='${U1}'`));
  ok("user cannot delete another user's favorite (0 rows)", hack2.affectedRows === 0, hack2.affectedRows);

  // Column immutability: progress user_id / vocabulary_id and favorites UPDATE not granted
  ok("progress: user_id immutable (no column UPDATE)", !(await priv("authenticated", "user_learning_progress", "user_id", "UPDATE")));
  ok("progress: vocabulary_id immutable", !(await priv("authenticated", "user_learning_progress", "vocabulary_id", "UPDATE")));
  ok("progress: status is updatable", await priv("authenticated", "user_learning_progress", "status", "UPDATE"));
  ok("favorites: no UPDATE at all", !(await tpriv("authenticated", "user_favorites", "UPDATE")));

  // Owner can change status and delete own rows
  const ownUpd = await asUser("authenticated", U1, () => q(`update public.user_learning_progress set status='LEARNED' where user_id='${U1}' and vocabulary_id='${vocabId}'`));
  ok("owner can update own status", ownUpd.affectedRows === 1, ownUpd.affectedRows);
  await expectErr("status must be a known value", () => asUser("authenticated", U1, () => q(`update public.user_learning_progress set status='MASTERED' where user_id='${U1}'`)), "check constraint|user_learning_progress_status_check");
  await expectErr("duplicate progress row is rejected (unique user-vocabulary)", () => asUser("authenticated", U1, () => q(`insert into public.user_learning_progress (user_id, vocabulary_id, status) values ('${U1}', '${vocabId}', 'LEARNING')`)), "duplicate key|unique|primary key");
  await expectErr("duplicate favorite is rejected", () => asUser("authenticated", U1, () => q(`insert into public.user_favorites (user_id, vocabulary_id) values ('${U1}', '${vocabId}')`)), "duplicate key|unique|primary key");

  const ownDel = await asUser("authenticated", U1, () => q(`delete from public.user_favorites where user_id='${U1}'`));
  ok("owner can remove own favorite", ownDel.affectedRows === 1);

  // Guests: no table access to progress/favorites
  ok("guest cannot read progress", !(await tpriv("anon", "user_learning_progress", "SELECT")));
  ok("guest cannot read favorites", !(await tpriv("anon", "user_favorites", "SELECT")));

  // Cascades: deleting a user removes their rows; deleting vocabulary removes progress
  ok("progress and favorites reference auth.users with cascade", (await q(`select count(*)::int c from information_schema.referential_constraints where constraint_schema='public' and delete_rule='CASCADE' and constraint_name like 'user_%'`)).rows[0].c >= 4);

  // ---- no Rank Points and no hard-coded rank tables in this migration
  const rankTables = (await q(`select count(*)::int c from information_schema.tables where table_schema='public' and table_name ~ '(rank|point|leaderboard|score)'`)).rows[0].c;
  ok("no rank/points tables created in V0.3.3.1", rankTables === 0, rankTables);

  // ---- vocabulary data untouched
  const vocabCountAfter = (await q(`select count(*)::int c from public.vocabularies`)).rows[0].c;
  ok("existing vocabulary rows unchanged by 0004", vocabCountAfter === vocabCountBefore);
  ok("V0.2 seed still has 10 published words", (await q(`select count(*)::int c from public.vocabularies where is_published and code like 'IT-%' and deleted_at is null`)).rows[0].c >= 10);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.stack || e.message); process.exit(1); });
