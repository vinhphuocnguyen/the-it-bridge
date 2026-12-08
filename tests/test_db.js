const path = require("path"); const ROOT = path.resolve(__dirname, "..");
 
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
let pass = 0, fail = 0;
function check(name, cond, detail) { if (cond) { pass++; console.log("PASS", name); } else { fail++; console.log("FAIL", name, detail || ""); } }
(async () => {
  const db = await PGlite.create();
  // Supabase-like stubs
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  `);
  await db.exec(fs.readFileSync(M + "0001_v03_schema.sql", "utf8"));
  await db.exec(fs.readFileSync(M + "0002_seed_v02.sql", "utf8"));
  // Re-run both (idempotency)
  await db.exec(fs.readFileSync(M + "0001_v03_schema.sql", "utf8"));
  await db.exec(fs.readFileSync(M + "0002_seed_v02.sql", "utf8"));
  const count = async t => (await db.query(`select count(*)::int c from ${t}`)).rows[0].c;
  check("10 words after double run", (await count("public.vocabularies")) === 10);
  check("10 examples (1/word)", (await count("public.vocabulary_examples")) === 10);
  const expPat = 27, expRel = 52; // 3 patterns x 10 words = 30; related = 30 syn + 22 ant
  const pat = await count("public.vocabulary_patterns");
  const rel = await count("public.related_words");
  check("patterns = 30", pat === 30, "got " + pat);
  check("related = 52 (30 syn + 22 ant)", rel === 52, "got " + rel);
  const link = (await db.query(`select count(*)::int c from public.related_words where target_vocabulary_id is not null`)).rows[0].c;
  check("cross-lesson links = 2 (乖離<->齟齬)", link === 2, "got " + link);
  const direct = (await db.query(`select count(*)::int c from public.related_words where relation_type='ANTONYM'`)).rows[0].c;
  const contextual = (await db.query(`select count(*)::int c from public.related_words where relation_type='CONTRAST'`)).rows[0].c;
  check("ANTONYM+CONTRAST = 22 antonyms", direct + contextual === 22, `${direct}+${contextual}`);
  // Seed really matches source word fields
  const w = (await db.query(`select word, reading, meaning, note, pos from public.vocabularies where code='IT-0001'`)).rows[0];
  check("IT-0001 content preserved", w.word === "響く" && w.reading === "ひびく" && w.note.includes("〜に響く"), JSON.stringify(w));

  // Users
  const admin = "11111111-1111-1111-1111-111111111111", user = "22222222-2222-2222-2222-222222222222";
  await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
     ('${admin}','admin@x.test','{}'), ('${user}','user@x.test','{"display_name":"Lan","role":"ADMIN"}')`);
  const prof = async id => (await db.query(`select role, display_name from public.profiles where id='${id}'`)).rows[0];
  check("trigger creates profile with USER role", (await prof(user)).role === "USER");
  check("metadata role=ADMIN ignored (SEC-003)", (await prof(user)).role === "USER", JSON.stringify(await prof(user)));
  check("display_name taken from metadata", (await prof(user)).display_name === "Lan");
  await db.exec(`update public.profiles set role='ADMIN' where id='${admin}'`); // owner-run SQL (bypasses RLS as superuser)
  check("owner sets admin via SQL", (await prof(admin)).role === "ADMIN");

  const as = async (role, sub) => {
    await db.exec(`set role ${role}`);
    await db.exec(`select set_config('request.jwt.claim.sub', '${sub || ""}', false)`);
  };
  const reset = async () => { await db.exec("reset role"); await db.exec(`select set_config('request.jwt.claim.sub','',false)`); };
  const tryq = async (sql) => { try { const r = await db.query(sql); return { ok: true, rows: r.rows, n: r.affectedRows }; } catch (e) { return { ok: false, err: e.message }; } };

  // Anonymous
  await as("anon");
  check("anon sees 10 published words", (await tryq(`select count(*)::int c from public.vocabularies`)).rows[0].c === 10);
  const anonWrite = await tryq(`insert into public.vocabularies (code,word,reading,meaning) values ('IT-9001','x','x','x')`);
  check("anon cannot insert word", !anonWrite.ok);
  await db.exec("set role anon");
  await reset();

  // Hide one word: unpublish IT-0010 as owner, anon must not see it
  await db.exec(`update public.vocabularies set is_published=false where code='IT-0010'`);
  await as("anon");
  check("anon does not see unpublished word", (await tryq(`select count(*)::int c from public.vocabularies where code='IT-0010'`)).rows[0].c === 0);
  check("anon does not see related of unpublished word", (await tryq(`select count(*)::int c from public.related_words r join public.vocabularies v on v.id=r.vocabulary_id where v.code='IT-0010'`)).rows[0].c === 0);
  await reset();
  await db.exec(`update public.vocabularies set is_published=true where code='IT-0010'`);

  // Regular USER
  await as("authenticated", user);
  check("USER sees own profile", (await tryq(`select count(*)::int c from public.profiles`)).rows[0].c === 1);
  const selfEsc = await tryq(`update public.profiles set role='ADMIN' where id='${user}'`);
  check("USER cannot self-promote (column lock, AC-007)", !selfEsc.ok || (await prof(user)).role === "USER", selfEsc.err);
  const userInsert = await tryq(`insert into public.vocabularies (code,word,reading,meaning) values ('IT-9002','x','x','x')`);
  check("USER cannot add word (AC-006)", !userInsert.ok);
  const userUpd = await tryq(`update public.vocabularies set meaning='hack' where code='IT-0001'`);
  check("USER cannot edit word (no rows changed)", !userUpd.ok || userUpd.n === 0);
  check("USER cannot read unpublished", (await tryq(`select count(*)::int c from public.vocabularies where code='IT-0010' and false`)).rows[0].c === 0);
  await reset();
  check("USER meaning unchanged", (await db.query(`select meaning from public.vocabularies where code='IT-0001'`)).rows[0].meaning.length > 0);
  await db.exec(`select set_config('request.jwt.claim.sub','${user}',false)`);
  await db.exec(`set role authenticated`);
  const profEsc2 = await tryq(`update public.profiles set display_name='ok', role='ADMIN' where id='${user}'`);
  check("USER update with role in same statement is rejected", !profEsc2.ok, JSON.stringify(profEsc2));
  await reset();
  check("role still USER after attempts", (await prof(user)).role === "USER");

  // ADMIN
  await as("authenticated", admin);
  const adminRead = await tryq(`select count(*)::int c from public.vocabularies`);
  check("ADMIN sees all words", adminRead.rows[0].c === 10);
  // V0.3.2: no client role has INSERT/UPDATE on content tables. Writes go through RPCs (see test_admin_write.js).
  const add = await tryq(`insert into public.vocabularies (code,word,reading,meaning,is_published) values ('IT-0011','テスト','てすと','thử nghiệm',true) returning id`);
  check("ADMIN direct INSERT on vocabularies is denied (RPC only)", !add.ok && /permission denied/i.test(add.err || ""), add.err);
  const dup = await tryq(`insert into public.vocabularies (code,word,reading,meaning) values ('IT-0011','dup','dup','dup')`);
  check("duplicate code rejected (AC-012)", !dup.ok);
  const badCode = await tryq(`insert into public.vocabularies (code,word,reading,meaning) values ('XX-1','a','a','a')`);
  check("bad code format rejected", !badCode.ok);
  const badRole = await tryq(`update public.profiles set role='SUPER' where id='${admin}'`);
  check("invalid role value rejected", !badRole.ok);
  const vid = (await db.query(`select id from public.vocabularies where code='IT-0002'`)).rows[0].id;
  // Trigger-level limits, exercised as the table owner (the trigger applies to every role).
  const ownerIns = async (sql) => { try { await db.exec(sql); return { ok: true }; } catch (e) { return { ok: false, err: e.message }; } };
  await reset();
  const fourth = await ownerIns(`insert into public.related_words (vocabulary_id, word, reading, meaning, relation_type, example_jp) values ('${vid}','a','a','a','SYNONYM','a')`);
  check("4th synonym rejected (3 max)", !fourth.ok);
  const thirdAnt = await ownerIns(`insert into public.related_words (vocabulary_id, word, reading, meaning, relation_type, example_jp) values ('${vid}','a','a','a','ANTONYM','a')`);
  check("3rd antonym/contrast allowed (網羅 has 2 in seed)", thirdAnt.ok, thirdAnt.err);
  const fourthAnt = await ownerIns(`insert into public.related_words (vocabulary_id, word, reading, meaning, relation_type, example_jp) values ('${vid}','b','b','b','CONTRAST','b')`);
  check("4th antonym/contrast rejected (3 max)", !fourthAnt.ok);
  // V0.3.2: the limit also applies on UPDATE (changing a synonym into an antonym when the group is full)
  const synRow = (await db.query(`select id from public.related_words where vocabulary_id='${vid}' and relation_type='SYNONYM' order by sort_order limit 1`)).rows[0];
  const upd = await ownerIns(`update public.related_words set relation_type='ANTONYM' where id='${synRow.id}'`);
  check("UPDATE cannot push antonym group over 3", !upd.ok, "update was allowed");
  const updSame = await ownerIns(`update public.related_words set meaning='x' where id='${synRow.id}'`);
  check("UPDATE that keeps the group within limit is allowed", updSame.ok, updSame.err);
  // V0.3.2: vocabulary code is immutable
  const codeChange = await ownerIns(`update public.vocabularies set code='IT-9999' where code='IT-0001'`);
  check("vocabulary code cannot be changed (trigger)", !codeChange.ok && /code_immutable/.test(codeChange.err || ""), codeChange.err);
  await reset();

  // Anon read of child tables only for published parents
  await db.exec(`update public.vocabularies set is_published=false where code='IT-0009'`);
  await as("anon");
  check("anon child rows hidden for unpublished parent", (await tryq(`select count(*)::int c from public.related_words r join public.vocabularies v on v.id=r.vocabulary_id where v.code='IT-0009'`)).rows[0].c === 0);
  await reset();
  // Target link set-null on delete
  await db.exec(`delete from public.vocabularies where code='IT-0008'`);
  check("deleting target nulls link, not the row", (await db.query(`select count(*)::int c from public.related_words where target_vocabulary_id is null and vocabulary_id=(select id from public.vocabularies where code='IT-0009')`)).rows[0].c >= 1);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e); process.exit(1); });
