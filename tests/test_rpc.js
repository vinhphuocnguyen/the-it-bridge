// RPC privilege and atomicity checks for admin_save_vocabulary (V0.3.2).
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
(async () => {
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql"]) await db.exec(fs.readFileSync(M + f, "utf8"));
  const admin = "11111111-1111-1111-1111-111111111111", user = "22222222-2222-2222-2222-222222222222";
  await db.exec(`insert into auth.users (id,email) values ('${admin}','a@x'),('${user}','u@x'); update public.profiles set role='ADMIN' where id='${admin}';`);
  const payload = (code, extra) => JSON.stringify(Object.assign({ code, word: "テスト", reading: "てすと", meaning: "thử",
    category_id: "test", is_published: true, examples: [{ jp: "テストです。", vi: "Đây là bài test." }] }, extra || {})).replace(/'/g, "''");
  let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
  const run = async (role, sub, sql) => { try { await db.exec(`reset role; select set_config('request.jwt.claim.sub','${sub||""}',false);`); await db.exec(`set role ${role}`); const r = await db.query(sql); await db.exec("reset role"); return { ok: true, rows: r.rows }; } catch (e) { await db.exec("reset role"); return { ok: false, err: e.message }; } };
  const save = (who, json, id) => run(who.role, who.sub, `select public.admin_save_vocabulary('${json}'::jsonb, ${id ? `'${id}'` : "null"}) id`);

  const r1 = await save({ role: "authenticated", sub: user }, payload("IT-7001"));
  ok("USER cannot call admin_save_vocabulary", !r1.ok && /forbidden/.test(r1.err), JSON.stringify(r1));
  const r2 = await save({ role: "anon", sub: "" }, payload("IT-7002"));
  ok("anon cannot call RPC (no execute grant)", !r2.ok, JSON.stringify(r2));
  const r3 = await save({ role: "authenticated", sub: admin }, payload("IT-7003"));
  ok("ADMIN creates word + example atomically", r3.ok, r3.err);
  const ex = (await db.query(`select count(*)::int c from public.vocabulary_examples v join public.vocabularies w on w.id=v.vocabulary_id where w.code='IT-7003'`)).rows[0].c;
  ok("example written with word", ex === 1);
  const r4 = await save({ role: "authenticated", sub: admin }, payload("IT-7003"));
  ok("duplicate code rejected via RPC", !r4.ok && /duplicate|unique/i.test(r4.err), r4.err);
  const r5 = await save({ role: "authenticated", sub: admin }, payload("IT-7004", { jlpt_level: "N9" }));
  ok("invalid jlpt rejected", !r5.ok, JSON.stringify(r5));
  const ghost = (await db.query(`select count(*)::int c from public.vocabularies where code='IT-7004'`)).rows[0].c;
  ok("failed create leaves no partial word", ghost === 0);
  const r6 = await save({ role: "authenticated", sub: admin }, payload("IT-7005", { word: "   " }));
  ok("blank word rejected by RPC validation", !r6.ok && /invalid/.test(r6.err), r6.err);
  const r7 = await save({ role: "authenticated", sub: admin }, payload("IT-7006", { related: [{ relation_type: "SYNONYM", word: "a", reading: "a", meaning: "a", example_jp: "a" }, { relation_type: "SYNONYM", word: "b", reading: "b", meaning: "b", example_jp: "b" }, { relation_type: "SYNONYM", word: "c", reading: "c", meaning: "c", example_jp: "c" }, { relation_type: "SYNONYM", word: "d", reading: "d", meaning: "d", example_jp: "d" }] }));
  const g2 = (await db.query(`select count(*)::int c from public.vocabularies where code='IT-7006'`)).rows[0].c;
  ok("4 synonyms in one save rejected and rolled back", !r7.ok && g2 === 0, r7.err);
  // V0.3.2 item 8: usage and nuance are written by the RPC and readable from the table
  const r8 = await save({ role: "authenticated", sub: admin }, payload("IT-7007", { usage: "Dùng khi ...", nuance: "Trang trọng" }));
  const u8 = (await db.query(`select usage, nuance from public.vocabularies where code='IT-7007'`)).rows[0];
  ok("usage and nuance saved by admin_save_vocabulary", r8.ok && u8 && u8.usage === "Dùng khi ..." && u8.nuance === "Trang trọng", JSON.stringify(u8));
  const seedUsage = (await db.query(`select count(*)::int c from public.vocabularies where code like 'IT-00%' and usage = '' and nuance = ''`)).rows[0].c;
  ok("seeded V0.2 words keep empty usage/nuance (no invented content)", seedUsage === 10, "got " + seedUsage);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.message); process.exit(1); });
