// V0.3.2 item 4: the browser fold (public/js/utils.js) and the SQL fold (public.fold_vi) must agree,
// otherwise server-side search would miss words the client used to find.
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs"); const vm = require("vm");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
(async () => {
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js/utils.js"), "utf8"), ctx);
  const jsFold = ctx.window.ITB_UTILS.fold;

  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql"]) await db.exec(fs.readFileSync(M + f, "utf8"));
  // Simulate a V0.3.1 database (search_text empty), then re-run 0001: backfill must fill it and keep updated_at.
  const stamp = (await db.query(`select code, updated_at::text u from public.vocabularies order by code`)).rows;
  await db.exec(`alter table public.vocabularies disable trigger vocabularies_search_text; alter table public.vocabularies disable trigger vocabularies_touch; update public.vocabularies set search_text=''; alter table public.vocabularies enable trigger vocabularies_search_text; alter table public.vocabularies enable trigger vocabularies_touch;`);
  await db.exec(fs.readFileSync(M + "0001_v03_schema.sql", "utf8"));
  const after = (await db.query(`select code, updated_at::text u, search_text from public.vocabularies order by code`)).rows;
  ok("backfill fills search_text for pre-existing rows", after.every(r => r.search_text.length > 0), after.filter(r => !r.search_text).map(r => r.code).join(","));
  ok("backfill does not change updated_at", after.every((r, i) => r.u === stamp[i].u), "updated_at moved");
  // A word whose reading contains dakuten (composed か+゙ must match in both folds)
  await db.exec(`insert into public.vocabularies (code, word, reading, meaning, is_published) values ('IT-0900','学習','がくしゅう','học tập; Đề án Ăn Ü Ø ß',true)`);

  const corpus = ["Báo cáo", "tắc nghẽn", "Đề án", "đường", "ĐƯỜNG", "Ăn Ắ ẮẰ", "ểễệỳýỵỷỹ", "が", "がくしゅう",
    "ひびく", "輻輳", "Tìm kiếm", "Quản lý dự án", "Ä Ç é ß Ø", "ü ö", "  padded  ", "IT-0001 hibiku", "ぱぴぷ"];
  for (const s of corpus) {
    const sql = (await db.query(`select public.fold_vi($1) x`, [s])).rows[0].x;
    const js = jsFold(s);
    // The browser trims the query before searching, so compare trimmed values (SQL keeps the raw spacing).
    ok(`fold parity: "${s}"`, sql.trim() === js, `sql=${sql} js=${js}`);
  }
  // Realistic queries: the server search (ilike on search_text with folded query) must find the right word
  const q = async (query) => (await db.query(`select code from public.vocabularies where is_published and search_text ilike $1 order by code`, ["%" + jsFold(query) + "%"])).rows.map(r => r.code);
  ok("'tac nghen' finds 輻輳 (IT-0003)", (await q("tac nghen")).includes("IT-0003"), JSON.stringify(await q("tac nghen")));
  ok("'tắc nghẽn' (with diacritics) finds IT-0003", (await q("tắc nghẽn")).includes("IT-0003"));
  ok("kana query 'ふくそう' finds IT-0003", (await q("ふくそう")).includes("IT-0003"));
  ok("romaji query 'hibiku' finds IT-0001", (await q("hibiku")).includes("IT-0001"));
  ok("kanji query 響く finds IT-0001", (await q("響く")).includes("IT-0001"));
  ok("note text is searchable (V0.2 parity): 'bao quat' finds IT-0002", (await q("bao quat")).includes("IT-0002"));
  ok("dakuten query 'がく' finds IT-0900 (NFC)", (await q("がく")).includes("IT-0900"), JSON.stringify(await q("がく")));
  ok("uppercase Vietnamese 'DE AN' finds IT-0900 (meaning Đề án)", (await q("DE AN")).includes("IT-0900"));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.message); process.exit(1); });
