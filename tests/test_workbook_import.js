// V0.3.4.0 — Migration 0006 (five-sheet workbook import) on PGlite, against the REAL workbook data
// (tests/fixtures/workbook_v1.1.json, generated from THE-IT-BRIDGE_Vocabulary_Master_V1.1.xlsx by tests/tools/workbook_to_json.py).
// Fixture state mirrors the deployed database as described by the owner: IT-0001..IT-0010 from seed, IT-0011 existing
// with its own content, children, a favourite and a progress row. Synthetic user ids only.
// Browser TTS, the browser parser, the template download and the live Supabase/PostgREST run are NOT covered here.
const path = require("path"); const fs = require("fs"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const M = path.join(ROOT, "supabase/migrations");
const wb = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/workbook_v1.1.json"), "utf8"));

let pass = 0, fail = 0;
const ok = (name, cond, detail) => { cond ? pass++ : fail++; console.log(cond ? "PASS" : "FAIL", name, cond ? "" : (detail || "")); };
const lit = (v) => "'" + JSON.stringify(v).replace(/'/g, "''") + "'::jsonb";

(async () => {
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(coalesce(current_setting('request.jwt.claims', true), '{}')::json->>'sub', '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql", "0004_v0331_membership.sql", "0005_v0340_bulk_import.sql", "0006_v0341_read_paths.sql"])
    await db.exec(fs.readFileSync(path.join(M, f), "utf8"));

  const ADMIN = "00000000-0000-0000-0000-00000000000a", MEMBER = "00000000-0000-0000-0000-00000000000b";
  await db.exec(`insert into auth.users (id,email) values ('${ADMIN}','a@t'),('${MEMBER}','b@t');
    update public.profiles set role='ADMIN' where id='${ADMIN}';`);

  // Fixture: IT-0011 exists in the deployed database with its own content (differs from the workbook).
  await db.exec(`
    insert into public.vocabularies (code, word, reading, meaning, usage, category_id, is_published)
      values ('IT-0011','FIXTURE-0011','ふぃくすちゃー','fixture meaning','fixture usage','req',true);
    insert into public.vocabulary_examples (vocabulary_id, sentence_jp, sentence_vi, sort_order)
      select id, 'FIXTURE例文', 'fixture ví dụ', 1 from public.vocabularies where code='IT-0011';
    insert into public.vocabulary_patterns (vocabulary_id, pattern_jp, meaning_vi, sort_order)
      select id, 'FIXTURE型', 'fixture mẫu', 1 from public.vocabularies where code='IT-0011';
    insert into public.related_words (vocabulary_id, word, reading, meaning, relation_type, example_jp, sort_order)
      select id, 'FIXTURE類義', 'ふぃ', 'fixture', 'SYNONYM', 'FIXTURE関連', 1 from public.vocabularies where code='IT-0011';
    insert into public.user_favorites (user_id, vocabulary_id) select '${MEMBER}', id from public.vocabularies where code='IT-0011';
    insert into public.user_learning_progress (user_id, vocabulary_id, status) select '${MEMBER}', id, 'LEARNING' from public.vocabularies where code='IT-0011';`);

  const runAs = async (id, sql) => {
    await db.exec(`set request.jwt.claims = '{"sub":"${id}","role":"authenticated"}'; set role authenticated;`);
    try { return await db.query(sql); } finally { await db.exec("reset role;"); }
  };
  const q = async (sql, params) => (await db.query(sql, params)).rows;
  const one = async (sql, params) => (await q(sql, params))[0];
  const snapshot = async () => ({
    vocab: Number((await one(`select count(*)::int c from public.vocabularies`)).c),
    ex: Number((await one(`select count(*)::int c from public.vocabulary_examples`)).c),
    pa: Number((await one(`select count(*)::int c from public.vocabulary_patterns`)).c),
    re: Number((await one(`select count(*)::int c from public.related_words`)).c),
    cat: Number((await one(`select count(*)::int c from public.categories`)).c),
  });
  const payloadJson = (overrides) => JSON.stringify(Object.assign({}, wb, overrides || {}));
  const call = async (id, fn, args) => {
    const sql = `select ${fn}(${args}) as r`;
    return (await runAs(id, sql)).rows[0].r;
  };

  // ---- 0. baseline and privileges
  const seedCount = Number((await one(`select count(*)::int c from public.vocabularies`)).c);
  ok("baseline: seed 10 words + IT-0011 fixture = 11", seedCount === 11, "count=" + seedCount);
  const priv = async (fn, role) => (await one(`select has_function_privilege($1,$2,'EXECUTE') ok`, [role, fn])).ok;
  ok("anon cannot execute the workbook import", (await priv("public.admin_import_workbook(jsonb,text,boolean,text)", "anon")) === false);
  ok("authenticated may execute the import (admin check inside)", (await priv("public.admin_import_workbook(jsonb,text,boolean,text)", "authenticated")) === true);
  ok("validation helper not executable by clients", (await priv("public.admin_workbook_check(jsonb,text)", "authenticated")) === false);
  ok("import_history not readable by anon", (await one(`select has_table_privilege('anon','public.import_history','SELECT') ok`)).ok === false);

  // ---- 1. member refused, nothing written
  let denied = false;
  try { await runAs(MEMBER, `select public.admin_import_workbook(${lit(wb)}, 'skip', false, 'x.xlsx')`); }
  catch (e) { denied = String(e.code) === "42501" || /forbidden/.test(e.message); }
  ok("member import raises forbidden (42501)", denied);
  const before = await snapshot();
  let memberPreview = false;
  try { await runAs(MEMBER, `select public.admin_preview_workbook(${lit(wb)}, 'skip')`); } catch (e) { memberPreview = String(e.code) === "42501" || /forbidden/.test(e.message); }
  ok("member preview raises forbidden (42501)", memberPreview);

  // ---- 2. invalid workbook is rejected as a whole, nothing written
  const bad = JSON.parse(JSON.stringify(wb));
  bad.vocabularies[3].word = "";                    // missing word
  bad.examples[0].vocabulary_code = "IT-9999";      // unknown code
  bad.related_words[0].relation_type = "FOO";       // bad relation type
  bad.vocabularies[4].category_id = "nope";         // unknown category
  const badPre = await call(ADMIN, "public.admin_preview_workbook", `${lit(bad)}, 'skip'`);
  ok("preview reports the invalid workbook", badPre.valid === false && badPre.errors.length >= 4, JSON.stringify(badPre.errors));
  ok("preview errors name the sheet", badPre.errors.some((e) => e.sheet === "examples") && badPre.errors.some((e) => e.sheet === "related_words"));
  let rejected = false;
  try { await runAs(ADMIN, `select public.admin_import_workbook(${lit(bad)}, 'skip', false, 'bad.xlsx')`); } catch (e) { rejected = /import_invalid/.test(e.message); }
  ok("invalid workbook rejected with import_invalid", rejected);
  ok("rejected workbook wrote nothing", JSON.stringify(await snapshot()) === JSON.stringify(before));

  // ---- 3. structure: a missing sheet rejects the whole file
  const missing = JSON.parse(JSON.stringify(wb)); delete missing.patterns;
  const missPre = await call(ADMIN, "public.admin_preview_workbook", `${lit(missing)}, 'skip'`);
  ok("missing sheet is reported and blocks preview", missPre.valid === false && missPre.errors.some((e) => e.sheet === "patterns"));

  // ---- 4. atomicity: a failure during child writes rolls back vocabulary inserts too
  await db.exec(`create or replace function public.test_boom() returns trigger language plpgsql as $$ begin if new.sentence_jp = 'BOOM' then raise exception 'boom'; end if; return new; end $$;
                 create trigger test_boom before insert on public.vocabulary_examples for each row execute function public.test_boom();`);
  const boom = JSON.parse(JSON.stringify(wb)); boom.examples[20].sentence_jp = "BOOM";
  let boomFailed = false;
  try { await runAs(ADMIN, `select public.admin_import_workbook(${lit(boom)}, 'skip', false, 'boom.xlsx')`); } catch (e) { boomFailed = /boom/.test(e.message); }
  ok("forced child-write failure raises", boomFailed);
  ok("forced failure rolled back every vocabulary insert", JSON.stringify(await snapshot()) === JSON.stringify(before));
  await db.exec(`drop trigger test_boom on public.vocabulary_examples; drop function public.test_boom();`);

  // ---- 5. preview of the real workbook (no writes)
  const pre = await call(ADMIN, "public.admin_preview_workbook", `${lit(wb)}, 'skip'`);
  ok("preview valid", pre.valid === true, JSON.stringify(pre.errors));
  ok("preview: vocabularies 10 input / 9 new / 1 existing", pre.counts.vocabularies.total === 10 && pre.counts.vocabularies.new === 9 && pre.counts.vocabularies.existing === 1, JSON.stringify(pre.counts.vocabularies));
  ok("preview: existing code is IT-0011", JSON.stringify(pre.existing_codes) === '["IT-0011"]', JSON.stringify(pre.existing_codes));
  ok("preview: examples 27 to insert, 3 belong to IT-0011", pre.counts.examples.to_insert === 27 && pre.counts.examples.existing_code_rows === 3, JSON.stringify(pre.counts.examples));
  ok("preview: patterns 27 to insert, 3 belong to IT-0011", pre.counts.patterns.to_insert === 27 && pre.counts.patterns.existing_code_rows === 3, JSON.stringify(pre.counts.patterns));
  ok("preview: related words 11 to insert, 1 belongs to IT-0011", pre.counts.related_words.to_insert === 11 && pre.counts.related_words.existing_code_rows === 1, JSON.stringify(pre.counts.related_words));
  ok("preview: categories all six already exist (no new, no warnings)", pre.counts.categories.existing === 6 && pre.counts.categories.new === 0 && pre.warnings.length === 0, JSON.stringify(pre.warnings));
  ok("preview wrote nothing", JSON.stringify(await snapshot()) === JSON.stringify(before));

  // ---- 6. skip-mode import of the real workbook
  const res = await call(ADMIN, "public.admin_import_workbook", `${lit(wb)}, 'skip', false, 'Vocabulary_Master_V1.1.xlsx'`);
  ok("import: 9 vocabularies inserted", res.vocabularies_inserted === 9, JSON.stringify(res));
  ok("import: 1 vocabulary skipped (IT-0011)", res.vocabularies_skipped === 1 && JSON.stringify(res.skipped_codes) === '["IT-0011"]', JSON.stringify(res.skipped_codes));
  ok("import: examples written 27", res.examples_written === 27, String(res.examples_written));
  ok("import: patterns written 27", res.patterns_written === 27, String(res.patterns_written));
  ok("import: related words written 11", res.related_words_written === 11, String(res.related_words_written));
  ok("import: categories inserted 0 (all existing)", res.categories_inserted === 0);
  const after = await snapshot();
  ok("total vocabularies = 20 (11 existing + 9 inserted)", after.vocab === 20, "total=" + after.vocab);
  const dup = await one(`select count(*) - count(distinct code) d from public.vocabularies`);
  ok("duplicates in vocabularies = 0", Number(dup.d) === 0, "dups=" + dup.d);
  ok("examples grew by exactly 27 (fixture rows kept)", after.ex === before.ex + 27, "ex=" + after.ex + " before=" + before.ex);
  ok("patterns grew by exactly 27 (fixture rows kept)", after.pa === before.pa + 27, "pa=" + after.pa + " before=" + before.pa);
  ok("related words grew by exactly 11 (fixture row kept)", after.re === before.re + 11, "re=" + after.re + " before=" + before.re);

  // IT-0011 and its children unchanged
  const f = await one(`select word, reading, meaning, usage, category_id, is_published, id from public.vocabularies where code='IT-0011'`);
  ok("IT-0011 content unchanged (FIXTURE word kept)", f.word === "FIXTURE-0011" && f.meaning === "fixture meaning" && f.is_published === true);
  ok("IT-0011 children unchanged (1 example, 1 pattern, 1 related)",
    Number((await one(`select count(*)::int c from public.vocabulary_examples e join public.vocabularies v on v.id=e.vocabulary_id where v.code='IT-0011'`)).c) === 1
    && Number((await one(`select count(*)::int c from public.vocabulary_patterns e join public.vocabularies v on v.id=e.vocabulary_id where v.code='IT-0011'`)).c) === 1
    && Number((await one(`select count(*)::int c from public.related_words e join public.vocabularies v on v.id=e.vocabulary_id where v.code='IT-0011'`)).c) === 1);
  ok("IT-0011 favourite and progress kept for the member",
    Number((await one(`select count(*)::int c from public.user_favorites f join public.vocabularies v on v.id=f.vocabulary_id where v.code='IT-0011'`)).c) === 1
    && Number((await one(`select count(*)::int c from public.user_learning_progress p join public.vocabularies v on v.id=p.vocabulary_id where v.code='IT-0011' and p.status='LEARNING'`)).c) === 1);

  // New rows default to Draft; child counts match the workbook per code
  const drafts = await one(`select count(*)::int c from public.vocabularies where code in (${wb.vocabularies.filter((v) => v.code !== "IT-0011").map((v) => "'" + v.code + "'").join(",")}) and is_published = false`);
  ok("new vocabulary defaults to Draft (9 of 9)", Number(drafts.c) === 9, "drafts=" + drafts.c);
  let childMismatch = [];
  for (const v of wb.vocabularies) {
    if (v.code === "IT-0011") continue;
    const e = Number((await one(`select count(*)::int c from public.vocabulary_examples x join public.vocabularies v on v.id=x.vocabulary_id where v.code=$1`, [v.code])).c);
    const p = Number((await one(`select count(*)::int c from public.vocabulary_patterns x join public.vocabularies v on v.id=x.vocabulary_id where v.code=$1`, [v.code])).c);
    const r = Number((await one(`select count(*)::int c from public.related_words x join public.vocabularies v on v.id=x.vocabulary_id where v.code=$1`, [v.code])).c);
    const we = wb.examples.filter((x) => x.vocabulary_code === v.code).length;
    const wp = wb.patterns.filter((x) => x.vocabulary_code === v.code).length;
    const wr = wb.related_words.filter((x) => x.vocabulary_code === v.code).length;
    if (e !== we || p !== wp || r !== wr) childMismatch.push(`${v.code} e${e}/${we} p${p}/${wp} r${r}/${wr}`);
  }
  ok("child counts match the workbook for each new code", childMismatch.length === 0, childMismatch.join("; "));
  const tgt = await one(`select count(*)::int c from public.related_words r join public.vocabularies s on s.id=r.vocabulary_id join public.vocabularies t on t.id=r.target_vocabulary_id where s.code='IT-0014' and t.code='IT-0015'`);
  ok("related target IT-0014 -> IT-0015 resolved to UUID", Number(tgt.c) === 1);
  const cat = await one(`select count(*)::int c from public.vocabularies v join public.categories c on c.id=v.category_id where v.code between 'IT-0012' and 'IT-0020'`);
  ok("category_id resolved for the 9 new words", Number(cat.c) === 9, "cats=" + cat.c);

  // Reimport: no duplicates, nothing inserted
  const re = await call(ADMIN, "public.admin_import_workbook", `${lit(wb)}, 'skip', false, 'Vocabulary_Master_V1.1.xlsx'`);
  ok("reimport: 0 inserted, 10 skipped", re.vocabularies_inserted === 0 && re.vocabularies_skipped === 10, JSON.stringify(re));
  ok("reimport: no child rows written", re.examples_written === 0 && re.patterns_written === 0 && re.related_words_written === 0);
  ok("reimport: totals unchanged from after-import snapshot", JSON.stringify(await snapshot()) === JSON.stringify(after), JSON.stringify(await snapshot()));

  // ---- 7. update mode: confirmation required; then explicit update keeps UUID, favourites, progress
  let needConfirm = false;
  try { await runAs(ADMIN, `select public.admin_import_workbook(${lit(wb)}, 'update', false, 'u.xlsx')`); } catch (e) { needConfirm = /confirmation_required/.test(e.message); }
  ok("update mode without confirmation is refused", needConfirm);
  const uuidBefore = (await one(`select id from public.vocabularies where code='IT-0011'`)).id;
  const up = await call(ADMIN, "public.admin_import_workbook", `${lit(wb)}, 'update', true, 'Vocabulary_Master_V1.1.xlsx'`);
  ok("update mode: all 10 existing codes updated, 0 inserted (skip run had inserted IT-0012..IT-0020)", up.vocabularies_updated === 10 && up.vocabularies_inserted === 0 && up.examples_written === 30 && up.patterns_written === 30 && up.related_words_written === 12, JSON.stringify(up));
  const u = await one(`select id, word, is_published from public.vocabularies where code='IT-0011'`);
  ok("update mode keeps UUID", u.id === uuidBefore);
  ok("update mode applies workbook word", u.word === "認識合わせ", u.word);
  ok("update mode does not change publish state", u.is_published === true);
  ok("update mode: favourite and progress still attached to the same UUID",
    Number((await one(`select count(*)::int c from public.user_favorites where vocabulary_id=$1`, [uuidBefore])).c) === 1
    && Number((await one(`select count(*)::int c from public.user_learning_progress where vocabulary_id=$1`, [uuidBefore])).c) === 1);
  ok("update mode replaces IT-0011 children from the sheets (3 examples, 3 patterns, 1 related)",
    Number((await one(`select count(*)::int c from public.vocabulary_examples where vocabulary_id=$1`, [uuidBefore])).c) === 3
    && Number((await one(`select count(*)::int c from public.vocabulary_patterns where vocabulary_id=$1`, [uuidBefore])).c) === 3
    && Number((await one(`select count(*)::int c from public.related_words where vocabulary_id=$1`, [uuidBefore])).c) === 1);

  // ---- 8. import history: written on commit, admin-only read
  const hist = await q(`select mode, status, file_name, array_length(inserted_codes,1) ins, array_length(skipped_codes,1) skp from public.import_history order by created_at`);
  ok("import history has one row per committed import (skip, skip, update)", hist.length === 3, JSON.stringify(hist));
  ok("history rows record mode and file name", hist[0].mode === "skip" && hist[0].file_name === "Vocabulary_Master_V1.1.xlsx" && hist[0].status === "committed" && hist[0].ins === 9, JSON.stringify(hist[0]));
  const seen = await runAs(MEMBER, `select count(*)::int c from public.import_history`);
  ok("member cannot read import history (RLS)", Number(seen.rows[0].c) === 0);
  const seenAdmin = await runAs(ADMIN, `select count(*)::int c from public.import_history`);
  ok("admin can read import history", Number(seenAdmin.rows[0].c) === 3);

  // ---- 9. legacy single-sheet functions are not present in the database
  const legacyObjs = (await q(`select to_regprocedure('public.admin_import_vocabularies(jsonb)') a, to_regprocedure('public.admin_preview_vocabulary_import(jsonb)') b, to_regprocedure('public.vocab_import_validate(jsonb)') c`))[0];
  ok("legacy import functions are absent after migration 0005", legacyObjs.a === null && legacyObjs.b === null && legacyObjs.c === null, JSON.stringify(legacyObjs));

  // ---- 10. migration 0005 is idempotent: applying it again changes nothing
  const beforeIdem = await snapshot();
  await db.exec(fs.readFileSync(path.join(M, "0005_v0340_bulk_import.sql"), "utf8"));
  ok("migration 0005 re-applies without error", true);
  ok("re-applying 0005 changes no data", JSON.stringify(await snapshot()) === JSON.stringify(beforeIdem));

  // ---- 11. rollback: removes only the import objects; data, UUIDs, favourites and progress stay
  const rbUuid = (await one(`select id from public.vocabularies where code='IT-0011'`)).id;
  const favBefore = Number((await one(`select count(*)::int c from public.user_favorites`)).c);
  const progBefore = Number((await one(`select count(*)::int c from public.user_learning_progress`)).c);
  const profBefore = Number((await one(`select count(*)::int c from public.profiles`)).c);
  const rollbackSql = fs.readFileSync(path.join(ROOT, "supabase/rollback/0005_down.sql"), "utf8");
  await db.exec(rollbackSql);
  const gone = (await one(`select to_regprocedure('public.admin_import_workbook(jsonb,text,boolean,text)') f, to_regclass('public.import_history') t`));
  ok("rollback removes the import functions and import_history", gone.f === null && gone.t === null, JSON.stringify(gone));
  const afterRb = await snapshot();
  ok("rollback keeps every vocabulary, child row and category", afterRb.vocab === beforeIdem.vocab && afterRb.ex === beforeIdem.ex && afterRb.pa === beforeIdem.pa && afterRb.re === beforeIdem.re && afterRb.cat === beforeIdem.cat, JSON.stringify(afterRb));
  ok("rollback keeps IT-0011 UUID, favourites, progress and profiles",
    (await one(`select id from public.vocabularies where code='IT-0011'`)).id === rbUuid
    && Number((await one(`select count(*)::int c from public.user_favorites`)).c) === favBefore
    && Number((await one(`select count(*)::int c from public.user_learning_progress`)).c) === progBefore
    && Number((await one(`select count(*)::int c from public.profiles`)).c) === profBefore);
  await db.exec(fs.readFileSync(path.join(M, "0005_v0340_bulk_import.sql"), "utf8"));
  const back = await call(ADMIN, "public.admin_preview_workbook", `${lit(wb)}, 'skip'`);
  ok("after rollback and re-apply, the preview works again (all 10 codes now exist)", back.valid === true && back.counts.vocabularies.existing === 10, JSON.stringify(back.counts));

  // ---- 12. V0.3.4.0 over-limit payloads at database level: refused as a whole, nothing written.
  {
    const cat = wb.categories[0].id;
    const row = (o) => Object.assign({ code: "", word: "w", reading: "r", meaning: "m", romaji: "", pos: "", usage: "", nuance: "", note: "", jlpt_level: "", category_id: cat, is_published: false }, o);
    const cases = [
      ["vocabularies", 501, (i) => row({ code: "IT-" + (30000 + i) })],
      ["examples", 2001, () => ({ vocabulary_code: "IT-0011", sentence_jp: "x", sentence_vi: "", sort_order: 1 })],
      ["patterns", 2001, () => ({ vocabulary_code: "IT-0011", pattern_jp: "x", meaning_vi: "", sort_order: 1 })],
      ["related_words", 1001, () => ({ vocabulary_code: "IT-0011", target_code: "", word: "w", reading: "r", romaji: "", meaning: "m", relation_type: "SYNONYM", example_jp: "x", example_vi: "", nuance: "", sort_order: 1 })],
      ["categories", 51, (i) => ({ id: "cat" + i, name: "n", description: "", sort_order: i + 1 })]
    ];
    for (const [sheet, n, make] of cases) {
      const over = Object.assign({}, wb, { [sheet]: Array.from({ length: n }, (_, i) => make(i)) });
      const before = await snapshot();
      const pre = await call(ADMIN, "public.admin_preview_workbook", `${lit(over)}, 'skip'`);
      const hit = (pre.errors || []).some((e) => e.sheet === sheet && /more than/.test(e.problem));
      ok(`over limit: ${n} ${sheet} rows refused by preview`, pre.valid === false && hit, JSON.stringify(pre.errors).slice(0, 200));
      let rej = false;
      try { await runAs(ADMIN, `select public.admin_import_workbook(${lit(over)}, 'skip', false, 'over.xlsx')`); } catch (e) { rej = /import_invalid/.test(e.message); }
      ok(`over limit: ${n} ${sheet} rows refused by import with import_invalid`, rej);
      ok(`over limit: ${n} ${sheet} rows wrote nothing`, JSON.stringify(await snapshot()) === JSON.stringify(before));
    }
    // Payload size: 400 valid-looking rows with large unknown fields, under the row limit, over 2 MB in total.
    const pad = "p".repeat(6000);
    const heavy = Object.assign({}, wb, { vocabularies: Array.from({ length: 400 }, (_, i) => Object.assign(row({ code: "IT-" + (40000 + i) }), { pad })) });
    const hBefore = await snapshot();
    const hPre = await call(ADMIN, "public.admin_preview_workbook", `${lit(heavy)}, 'skip'`);
    ok("over limit: payload larger than 2 MB refused by preview", hPre.valid === false && (hPre.errors || []).some((e) => /larger than 2 MB/.test(e.problem)), JSON.stringify(hPre.errors).slice(0, 200));
    let hRej = false;
    try { await runAs(ADMIN, `select public.admin_import_workbook(${lit(heavy)}, 'skip', false, 'heavy.json')`); } catch (e) { hRej = /import_invalid/.test(e.message); }
    ok("over limit: payload larger than 2 MB refused by import with import_invalid", hRej);
    ok("over limit: payload larger than 2 MB wrote nothing", JSON.stringify(await snapshot()) === JSON.stringify(hBefore));
    // Exactly at the row limit is accepted (boundary): 500 vocabularies with unique codes.
    const edge = Object.assign({}, wb, { vocabularies: Array.from({ length: 500 }, (_, i) => row({ code: "IT-" + (50000 + i) })) });
    const ePre = await call(ADMIN, "public.admin_preview_workbook", `${lit(edge)}, 'skip'`);
    ok("boundary: exactly 500 vocabularies is not refused for size", !(ePre.errors || []).some((e) => /more than 500/.test(e.problem)), JSON.stringify(ePre.errors).slice(0, 200));
  }

  console.log(`\nSUMMARY: ${pass} PASS, ${fail} FAIL. Browser parser, UI, TTS and live PostgREST checks are in e2e/ (NOT TESTED there if Chrome or Postgres is unavailable).`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAIL harness error:", e); process.exit(1); });
