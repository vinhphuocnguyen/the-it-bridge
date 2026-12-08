const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
(async () => {
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql", "0003_admin_write.sql"]) await db.exec(fs.readFileSync(M + f, "utf8"));
  const admin = "11111111-1111-1111-1111-111111111111", user = "22222222-2222-2222-2222-222222222222";
  await db.exec(`insert into auth.users (id,email) values ('${admin}','a@x'),('${user}','u@x'); update public.profiles set role='ADMIN' where id='${admin}';`);
  const run = async (role, sub, sql, params) => { try { await db.exec(`reset role; select set_config('request.jwt.claim.sub','${sub||""}',false);`); await db.exec(`set role ${role}`); const r = await db.query(sql, params); await db.exec("reset role"); return { ok: true, rows: r.rows }; } catch (e) { await db.exec("reset role"); return { ok: false, err: e.message, code: e.code }; } };
  let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
  const body = {
    code: "IT-8001", word: "試験", reading: "しけん", romaji: "shiken", pos: "Danh từ", meaning: "bài kiểm tra", note: "ghi chú",
    category_id: "test", jlpt_level: "N4", is_published: true,
    examples: [{ jp: "試験をします。", vi: "Tôi làm bài kiểm tra." }, { jp: "試験の結果です。", vi: "Đây là kết quả." }],
    patterns: [{ jp: "試験を受ける", vi: "dự thi" }],
    related: [
      { relation_type: "SYNONYM", word: "テスト", reading: "てすと", romaji: "tesuto", meaning: "kiểm thử", example_jp: "テストを行います。", example_vi: "Tiến hành kiểm thử.", nuance: "Gần nghĩa." },
      { relation_type: "CONTRAST", word: "本番", reading: "ほんばん", romaji: "honban", meaning: "production", example_jp: "本番にリリースします。", example_vi: "Phát hành lên production.", nuance: "Tương phản." , target_code: "IT-0001" }
    ]
  };
  const json = JSON.stringify(body).replace(/'/g, "''");
  const c1 = await run("authenticated", admin, `select public.admin_save_vocabulary('${json}'::jsonb, null) id`);
  ok("admin creates word with children", c1.ok, c1.err);
  const vid = c1.ok ? c1.rows[0].id : null;
  const cnt = async (t) => (await db.query(`select count(*)::int c from public.${t} where vocabulary_id='${vid}'`)).rows[0].c;
  ok("2 examples saved", (await cnt("vocabulary_examples")) === 2);
  ok("1 pattern saved", (await cnt("vocabulary_patterns")) === 1);
  ok("2 related saved", (await cnt("related_words")) === 2);
  const tgt = (await db.query(`select t.code from public.related_words r join public.vocabularies t on t.id=r.target_vocabulary_id where r.vocabulary_id='${vid}'`)).rows;
  ok("related target link resolved by code", tgt.length === 1 && tgt[0].code === "IT-0001", JSON.stringify(tgt));

  // update: replaces children, does not duplicate
  const upd = { ...body, meaning: "bài thi", examples: [{ jp: "新しい例です。", vi: "Ví dụ mới." }], patterns: [], related: [body.related[0]] };
  const u1 = await run("authenticated", admin, `select public.admin_save_vocabulary('${JSON.stringify(upd).replace(/'/g, "''")}'::jsonb, '${vid}') id`);
  ok("admin updates word", u1.ok, u1.err);
  ok("update replaces examples (1)", (await cnt("vocabulary_examples")) === 1);
  ok("update replaces patterns (0)", (await cnt("vocabulary_patterns")) === 0);
  ok("update replaces related (1)", (await cnt("related_words")) === 1);
  ok("meaning updated", (await db.query(`select meaning from public.vocabularies where id='${vid}'`)).rows[0].meaning === "bài thi");
  ok("updated_by recorded", (await db.query(`select updated_by from public.vocabularies where id='${vid}'`)).rows[0].updated_by === admin);

  // limit enforced through the RPC path (4th synonym)
  const bad = { ...body, code: "IT-8002", related: [1,2,3,4].map(i => ({ relation_type: "SYNONYM", word: "w"+i, reading: "r", meaning: "m", example_jp: "e" })) };
  const b1 = await run("authenticated", admin, `select public.admin_save_vocabulary('${JSON.stringify(bad).replace(/'/g, "''")}'::jsonb, null) id`);
  ok("4 synonyms rejected via RPC", !b1.ok && /at most 3/.test(b1.err), b1.err);
  ok("rejected create leaves no word IT-8002", (await db.query(`select count(*)::int c from public.vocabularies where code='IT-8002'`)).rows[0].c === 0);

  // duplicate code on update
  const dupBody = { ...body, code: "IT-0001" };
  const d1 = await run("authenticated", admin, `select public.admin_save_vocabulary('${JSON.stringify(dupBody).replace(/'/g, "''")}'::jsonb, '${vid}') id`);
  ok("changing code is rejected (immutable, V0.3.2)", !d1.ok && /code_immutable/.test(d1.err || ""), d1.err);

  // authorization
  const uw = await run("authenticated", user, `select public.admin_save_vocabulary('${json}'::jsonb, null) id`);
  ok("USER cannot save word", !uw.ok && /forbidden/.test(uw.err));
  const uu = await run("authenticated", user, `select public.admin_save_vocabulary('${JSON.stringify(upd).replace(/'/g, "''")}'::jsonb, '${vid}') id`);
  ok("USER cannot update word", !uu.ok);
  const ud = await run("authenticated", user, `select public.admin_soft_delete_vocabulary('${vid}')`);
  ok("USER cannot delete word", !ud.ok);
  const an = await run("anon", "", `select public.admin_soft_delete_vocabulary('${vid}')`);
  ok("anon cannot delete word", !an.ok);

  // soft delete
  const sd = await run("authenticated", admin, `select public.admin_soft_delete_vocabulary('${vid}')`);
  ok("admin soft-deletes word", sd.ok, sd.err);
  const row = (await db.query(`select deleted_at, is_published from public.vocabularies where id='${vid}'`)).rows[0];
  ok("row kept with deleted_at set and unpublished", row.deleted_at !== null && row.is_published === false);
  const sd2 = await run("authenticated", admin, `select public.admin_soft_delete_vocabulary('${vid}')`);
  ok("deleting twice reports not found", !sd2.ok && sd2.code === "P0002");
  const an2 = await run("anon", "", `select count(*)::int c from public.vocabularies where code='IT-8001'`);
  ok("anon cannot see soft-deleted word", an2.ok && an2.rows[0].c === 0);
  const upd2 = await run("authenticated", admin, `select public.admin_save_vocabulary('${JSON.stringify(upd).replace(/'/g, "''")}'::jsonb, '${vid}') id`);
  ok("cannot edit a deleted word", !upd2.ok && upd2.code === "P0002");
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", String(e.message).slice(0, 300)); process.exit(1); });
