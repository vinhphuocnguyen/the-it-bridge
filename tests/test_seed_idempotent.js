// V0.3.2 item 2: re-running the seed must NOT overwrite admin edits, unpublish/delete decisions, or children.
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
(async () => {
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  const seed = () => db.exec(fs.readFileSync(M + "0002_seed_v02.sql", "utf8"));
  await db.exec(fs.readFileSync(M + "0001_v03_schema.sql", "utf8"));
  await db.exec(fs.readFileSync(M + "0003_admin_write.sql", "utf8"));
  await seed();
  const admin = "11111111-1111-1111-1111-111111111111";
  await db.exec(`insert into auth.users (id,email) values ('${admin}','a@x'); update public.profiles set role='ADMIN' where id='${admin}';`);
  let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
  const asAdmin = async (sql) => { await db.exec(`reset role; select set_config('request.jwt.claim.sub','${admin}',false); set role authenticated;`); try { return await db.query(sql); } finally { await db.exec("reset role"); } };
  const count = async (sql) => (await db.query(sql)).rows[0].c;

  const pat4Before = await count(`select count(*)::int c from public.vocabulary_patterns p join public.vocabularies v on v.id=p.vocabulary_id where v.code='IT-0004'`);
  const rel1Before = await count(`select count(*)::int c from public.related_words r join public.vocabularies v on v.id=r.vocabulary_id where v.code='IT-0001'`);
  const pat1Before = await count(`select count(*)::int c from public.vocabulary_patterns p join public.vocabularies v on v.id=p.vocabulary_id where v.code='IT-0001'`);
  const rel4Before = await count(`select count(*)::int c from public.related_words r join public.vocabularies v on v.id=r.vocabulary_id where v.code='IT-0004'`);
  const rel2Before = await count(`select count(*)::int c from public.related_words r join public.vocabularies v on v.id=r.vocabulary_id where v.code='IT-0002'`);
  const before = {
    rel: await count(`select count(*)::int c from public.related_words`),
    pat: await count(`select count(*)::int c from public.vocabulary_patterns`)
  };
  // Admin edits through the RPC: change IT-0001, drop all patterns of IT-0004, unpublish IT-0002, soft-delete IT-0003
  const row = (await db.query(`select * from public.vocabularies where code='IT-0001'`)).rows[0];
  const edited = { code: "IT-0001", word: row.word, reading: row.reading, meaning: "NGHĨA ADMIN SỬA", usage: "cách dùng mới",
    nuance: "sắc thái mới", is_published: true, examples: [{ jp: "câu admin", vi: "bản dịch admin" }], patterns: [], related: [] };
  await asAdmin(`select public.admin_save_vocabulary('${JSON.stringify(edited).replace(/'/g, "''")}'::jsonb, '${row.id}')`);
  const id4 = (await db.query(`select id from public.vocabularies where code='IT-0004'`)).rows[0].id;
  const r4 = (await db.query(`select * from public.vocabularies where code='IT-0004'`)).rows[0];
  await asAdmin(`select public.admin_save_vocabulary('${JSON.stringify({ code: "IT-0004", word: r4.word, reading: r4.reading, meaning: r4.meaning, is_published: true, examples: [{ jp: "ex", vi: "ex" }], patterns: [], related: [] }).replace(/'/g, "''")}'::jsonb, '${id4}')`);
  const id2 = (await db.query(`select id from public.vocabularies where code='IT-0002'`)).rows[0].id;
  await asAdmin(`select public.admin_set_published('${id2}', false)`);
  const id3 = (await db.query(`select id from public.vocabularies where code='IT-0003'`)).rows[0].id;
  await asAdmin(`select public.admin_soft_delete_vocabulary('${id3}')`);

  await seed(); await seed(); // re-run twice

  const w1 = (await db.query(`select * from public.vocabularies where code='IT-0001'`)).rows[0];
  ok("re-run keeps admin-edited meaning", w1.meaning === "NGHĨA ADMIN SỬA", w1.meaning);
  ok("re-run keeps admin-edited usage/nuance", w1.usage === "cách dùng mới" && w1.nuance === "sắc thái mới");
  ok("re-run keeps admin-replaced example (not reset to V0.2 text)",
    (await count(`select count(*)::int c from public.vocabulary_examples e join public.vocabularies v on v.id=e.vocabulary_id where v.code='IT-0001' and e.sentence_jp='câu admin'`)) === 1);
  ok("re-run keeps unpublish decision (IT-0002 stays hidden)", (await db.query(`select is_published from public.vocabularies where code='IT-0002'`)).rows[0].is_published === false);
  ok("re-run keeps soft delete (IT-0003 stays deleted)", (await db.query(`select deleted_at from public.vocabularies where code='IT-0003'`)).rows[0].deleted_at !== null);
  ok("re-run does not restore dropped patterns of IT-0004",
    (await count(`select count(*)::int c from public.vocabulary_patterns p join public.vocabularies v on v.id=p.vocabulary_id where v.code='IT-0004'`)) === 0);
  ok("row count stays 10 after re-runs", (await count(`select count(*)::int c from public.vocabularies`)) === 10);
  // IT-0001 related words were removed by the admin (saved with related: []). The re-run must not bring them back.
  ok("admin-removed related words of IT-0001 stay removed (was " + rel1Before + " before the admin save)",
    (await count(`select count(*)::int c from public.related_words r join public.vocabularies v on v.id=r.vocabulary_id where v.code='IT-0001'`)) === 0);
  // IT-0002 was not touched by the admin, so its related words must survive the re-runs unchanged.
  ok("IT-0002 related words unchanged by re-runs (" + rel2Before + " before)",
    (await count(`select count(*)::int c from public.related_words r join public.vocabularies v on v.id=r.vocabulary_id where v.code='IT-0002'`)) === rel2Before);
  const after = {
    rel: await count(`select count(*)::int c from public.related_words`),
    pat: await count(`select count(*)::int c from public.vocabulary_patterns`)
  };
  // The admin payloads cleared IT-0001 (patterns + related) and IT-0004 (related + patterns were cleared too).
  ok("total pattern count = before - patterns the admin removed (IT-0001 " + pat1Before + ", IT-0004 " + pat4Before + ")",
    after.pat === before.pat - pat1Before - pat4Before, JSON.stringify({ before, after }));
  ok("total related count = before - related words the admin removed (IT-0001 " + rel1Before + ", IT-0004 " + rel4Before + ")",
    after.rel === before.rel - rel1Before - rel4Before, JSON.stringify({ before, after }));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.message); process.exit(1); });
