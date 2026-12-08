// V0.3.4.0 — LIVE integration: real Postgres 16 + real PostgREST + the real app in headless Chrome.
// Fresh database per run (never the deployed one). Migrations 0001..0006 are applied as shipped.
// Env: ITB_PG_ADMIN_URL (default postgres://postgres@127.0.0.1:5434/postgres), ITB_POSTGREST_BIN, CHROME_PATH.
// Skips with NOT TESTED if Postgres, PostgREST or Chrome is unavailable.
const path = require("path"); const fs = require("fs"); const crypto = require("crypto"); const { spawn } = require("child_process");
const assert = require("assert");
const ROOT = path.resolve(__dirname, "../..");
const PG_ADMIN = process.env.ITB_PG_ADMIN_URL || "postgres://postgres@127.0.0.1:5434/postgres";
const PGRST_BIN = process.env.ITB_POSTGREST_BIN || "/tmp/itb_live/postgrest";
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const APP_PORT = 8792, PGRST_PORT = 3100;
const BASE = `http://127.0.0.1:${APP_PORT}`;
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { cond ? pass++ : fail++; console.log(cond ? "PASS" : "FAIL", name, cond ? "" : (detail || "")); };
const notTested = (name, why) => console.log("NOT TESTED", name, "-", why);

const ADMIN = "00000000-0000-4000-8000-00000000000a", MEMBER = "00000000-0000-4000-8000-00000000000b";
const WORKBOOK = path.join(ROOT, "tests/fixtures/workbook_v1.1.xlsx");

function b64url(b) { return Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"); }
function jwt(secret, sub, email) {
  const h = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const p = b64url(JSON.stringify({ sub, role: "authenticated", aud: "authenticated", email, exp: Math.floor(Date.now() / 1000) + 3600 }));
  const s = b64url(crypto.createHmac("sha256", secret).update(h + "." + p).digest());
  return h + "." + p + "." + s;
}

async function waitFor(fn, ms, what) {
  const t = Date.now();
  while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise((r) => setTimeout(r, 200)); }
  throw new Error("timeout waiting for " + what);
}

(async () => {
  const { Client } = require("pg");
  const puppeteer = require("puppeteer-core");
  const { start, CDN_MAP } = require("./serve.js");
  if (!fs.existsSync(PGRST_BIN) || !fs.existsSync(CHROME)) { notTested("live integration", "PostgREST binary or Chrome not found"); process.exit(0); }
  // This test DROPS and recreates database "itb". It must only ever point at a local throwaway cluster.
  const pgHost = new URL(PG_ADMIN.replace(/^postgres(ql)?:/, "http:")).hostname;
  if (!["127.0.0.1", "localhost"].includes(pgHost)) { console.error("FAIL refusing to run: ITB_PG_ADMIN_URL must point at localhost"); process.exit(1); }
  const admin = new Client({ connectionString: PG_ADMIN });
  try { await admin.connect(); } catch (e) { notTested("live integration", "Postgres not reachable at " + PG_ADMIN); process.exit(0); }

  // ---- fresh database
  await admin.query("drop database if exists itb with (force)");
  await admin.query("create database itb");
  await admin.query(`do $$ begin
    if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname='authenticator') then create role authenticator noinherit login password 'localonly'; end if;
  end $$; grant anon, authenticated to authenticator;`);
  await admin.end();
  const db = new Client({ connectionString: PG_ADMIN.replace(/\/postgres$/, "/itb") });
  await db.connect();
  await db.query(`create schema if not exists auth;
    create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(coalesce(current_setting('request.jwt.claims', true), '{}')::json->>'sub', '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    grant usage on schema public to authenticator;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql", "0004_v0331_membership.sql", "0005_v0340_bulk_import.sql", "0006_v0341_read_paths.sql"]) {
    await db.query(fs.readFileSync(path.join(ROOT, "supabase/migrations", f), "utf8"));
  }
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values
      ('${ADMIN}', 'admin@test.local', '{"display_name":"Admin"}'), ('${MEMBER}', 'member@test.local', '{"display_name":"Member"}');
    update public.profiles set role='ADMIN', display_name='Admin', nickname='Admin Test', avatar_id='AV001', profile_completed_at=now() where id='${ADMIN}';
    update public.profiles set display_name='Member', nickname='Member Test', avatar_id='AV002', profile_completed_at=now() where id='${MEMBER}';`);
  // Fixture: IT-0011 exists in the database with its own content, children, favourite and progress.
  await db.query(`insert into public.vocabularies (code, word, reading, meaning, usage, category_id, is_published)
      values ('IT-0011','FIXTURE-0011','ふぃくすちゃー','fixture meaning','fixture usage','req',true);
    insert into public.vocabulary_examples (vocabulary_id, sentence_jp, sentence_vi, sort_order)
      select id, 'FIXTURE例文', 'fixture ví dụ', 1 from public.vocabularies where code='IT-0011';
    insert into public.vocabulary_patterns (vocabulary_id, pattern_jp, meaning_vi, sort_order)
      select id, 'FIXTURE型', 'fixture mẫu', 1 from public.vocabularies where code='IT-0011';
    insert into public.related_words (vocabulary_id, word, reading, meaning, relation_type, example_jp, sort_order)
      select id, 'FIXTURE類義', 'ふぃ', 'fixture', 'SYNONYM', 'FIXTURE関連', 1 from public.vocabularies where code='IT-0011';
    insert into public.user_favorites (user_id, vocabulary_id) select '${MEMBER}', id from public.vocabularies where code='IT-0011';
    insert into public.user_learning_progress (user_id, vocabulary_id, status) select '${MEMBER}', id, 'LEARNING' from public.vocabularies where code='IT-0011';`);

  // ---- PostgREST (JWT secret generated per run; never stored in the repo)
  const secret = crypto.randomBytes(32).toString("hex");
  const confPath = "/tmp/itb_wb/postgrest.conf";
  fs.writeFileSync(confPath, `db-uri = "postgres://authenticator:localonly@127.0.0.1:5434/itb"\ndb-schemas = "public"\ndb-anon-role = "anon"\nserver-port = ${PGRST_PORT}\njwt-secret = "${secret}"\n`);
  const pgrst = spawn(PGRST_BIN, [confPath], { stdio: ["ignore", "pipe", "pipe"] });
  let pgrstLog = ""; pgrst.stderr.on("data", (d) => { pgrstLog += d; }); pgrst.stdout.on("data", (d) => { pgrstLog += d; });
  const api = `http://127.0.0.1:${PGRST_PORT}`;
  await waitFor(async () => (await fetch(api + "/")).ok, 20000, "PostgREST");
  const srv = await start({ port: APP_PORT, pgrest: api });
  const tAdmin = jwt(secret, ADMIN, "admin@test.local"), tMember = jwt(secret, MEMBER, "member@test.local");

  const rest = async (method, p, token, body, extra) => {
    const headers = Object.assign({ "Content-Type": "application/json", apikey: "local-publishable-key" }, extra || {});
    if (token) headers.Authorization = "Bearer " + token;
    const r = await fetch(BASE + "/rest/v1" + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { status: r.status, json, text };
  };
  const isDenied = (r) => r.status === 401 || r.status === 403 || (r.json && r.json.code === "42501");

  // ---- DB-level authorization (through PostgREST, real JWTs)
  const denyPre = await rest("POST", "/rpc/admin_preview_workbook", tMember, { p: { vocabularies: [] }, p_mode: "skip" });
  ok("member: admin_preview_workbook denied at the database (no write, no data)", isDenied(denyPre), JSON.stringify(denyPre).slice(0, 200));
  const denyImp = await rest("POST", "/rpc/admin_import_workbook", tMember, { p: { vocabularies: [] }, p_mode: "skip", p_confirm: false, p_file_name: "x" });
  ok("member: admin_import_workbook denied at the database", isDenied(denyImp), JSON.stringify(denyImp).slice(0, 200));
  const anonImp = await rest("POST", "/rpc/admin_import_workbook", null, { p: { vocabularies: [] }, p_mode: "skip", p_confirm: false, p_file_name: "x" });
  ok("anonymous: admin_import_workbook denied at the database", isDenied(anonImp), JSON.stringify(anonImp).slice(0, 200));
  const memHist = await rest("GET", "/import_history?select=id", tMember);
  ok("member: import_history is not readable (RLS returns no rows)", memHist.status === 200 && Array.isArray(memHist.json) && memHist.json.length === 0, JSON.stringify(memHist).slice(0, 160));
  const anonHist = await rest("GET", "/import_history?select=id", null);
  ok("anonymous: import_history is not readable", isDenied(anonHist) || (Array.isArray(anonHist.json) && anonHist.json.length === 0), JSON.stringify(anonHist).slice(0, 160));
  const memWrite = await rest("POST", "/vocabularies", tMember, { code: "IT-0999", word: "x", reading: "x", meaning: "x" });
  ok("member: direct insert into vocabularies is denied", isDenied(memWrite) || memWrite.status >= 400, JSON.stringify(memWrite).slice(0, 160));
  const legacy = await rest("POST", "/rpc/admin_import_vocabularies", tAdmin, { p_rows: [] });
  ok("legacy single-sheet RPC is removed (not found)", legacy.status === 404, JSON.stringify(legacy).slice(0, 160));
  const legacyPrev = await rest("POST", "/rpc/admin_preview_vocabulary_import", tAdmin, { p_rows: [] });
  ok("legacy preview RPC is removed (not found)", legacyPrev.status === 404);
  const adminProbe = await rest("POST", "/rpc/admin_preview_workbook", tAdmin, { p: { vocabularies: [] }, p_mode: "skip" });
  ok("admin token reaches the preview RPC (contract check)", adminProbe.status === 200 && adminProbe.json && adminProbe.json.valid === false, JSON.stringify(adminProbe).slice(0, 200));

  // ---- Browser: real app, real admin session
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  const sessionKey = "sb-127-auth-token";
  const session = (tok, id, email) => JSON.stringify({ access_token: tok, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "unused", user: { id, aud: "authenticated", role: "authenticated", email } });
  const newPage = async (tok, id, email) => {
    // One browser context per user: localStorage (the Supabase session) must not be shared between users.
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    page.__errors = [];
    page.on("pageerror", (e) => page.__errors.push(String(e.message || e)));
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const hit = CDN_MAP.find(([u]) => req.url() === u);
      if (hit) return req.respond({ status: 200, contentType: "application/javascript", body: fs.readFileSync(hit[1]) });
      if (req.url().startsWith(BASE) || req.url().startsWith("data:") || req.url().startsWith("blob:")) return req.continue();
      return req.abort();
    });
    await page.evaluateOnNewDocument((key, val) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, val); } catch (e) {} }, sessionKey, session(tok, id, email));
    return page;
  };
  const clickByText = (page, text) => page.evaluate((t) => {
    const b = [...document.querySelectorAll("button, label, a")].find((x) => x.textContent.trim().indexOf(t) >= 0 && !x.disabled);
    if (!b) return false; b.click(); return true;
  }, text);
  const bodyHas = (page, text) => page.evaluate((t) => document.body.innerText.indexOf(t) >= 0, text);

  try {
    const page = await newPage(tAdmin, ADMIN, "admin@test.local");
    await page.goto(BASE + "/#admin-import", { waitUntil: "load" });
    await waitFor(() => bodyHas(page, "Tải mẫu Excel"), 20000, "admin import screen");
    await waitFor(() => page.evaluate(() => !!window.ExcelJS), 10000, "lazy ExcelJS");
    ok("admin: import screen opens and ExcelJS loads only now (lazy)", true);
    ok("admin: no legacy 'Nhập Excel / CSV' wording on the screen", !(await bodyHas(page, "CSV")));

    // Template download is offered; the file is the template the parser tested.
    const tplText = await page.evaluate(() => typeof window.ITB_IMPORT.downloadTemplate === "function");
    ok("admin: template download function is wired", tplText);

    // Import #1: skip-existing default.
    const input = await page.$("input[type=file]");
    await input.uploadFile(WORKBOOK);
    await waitFor(() => bodyHas(page, "Từ vựng: 10 dòng, 9 từ mới, 1 mã đã có (IT-0011)"), 20000, "preview text");
    ok("preview: 10 input, 9 new, 1 existing (IT-0011) shown from the server", true);
    ok("preview: examples 27 new / 3 skipped shown", (await bodyHas(page, "Ví dụ: 27 dòng mới, bỏ qua 3 dòng của mã đã có")));
    ok("preview: categories all existing, not overwritten", await bodyHas(page, "Danh mục: 0 mới, 6 đã có (không ghi đè)"));
    const preDb = await db.query("select count(*)::int c from public.vocabularies");
    ok("preview wrote nothing (still 11 words)", preDb.rows[0].c === 11, String(preDb.rows[0].c));
    ok("skip is the default mode", await page.evaluate(() => document.querySelector("input[name=imode]").checked === true));
    ok("import button appears after a valid preview", await clickByText(page, "Nhập từ mới"));
    await waitFor(() => bodyHas(page, "thêm 9 từ, cập nhật 0, bỏ qua 1."), 20000, "import result");
    ok("import result: 9 inserted, 0 updated, 1 skipped", true);

    const v = await db.query("select count(*)::int total, count(distinct code)::int uniq, count(*) filter (where is_published)::int pub from public.vocabularies");
    ok("database: 20 words total, 0 duplicates", v.rows[0].total === 20 && v.rows[0].uniq === 20, JSON.stringify(v.rows[0]));
    ok("database: new words are Draft (0 published of the 9 new)", (await db.query("select count(*)::int c from public.vocabularies where code in ('IT-0012','IT-0013','IT-0014','IT-0015','IT-0016','IT-0017','IT-0018','IT-0019','IT-0020') and is_published")).rows[0].c === 0);
    const fx = await db.query("select word, meaning, id from public.vocabularies where code='IT-0011'");
    ok("database: IT-0011 unchanged by skip import (FIXTURE word kept)", fx.rows[0].word === "FIXTURE-0011" && fx.rows[0].meaning === "fixture meaning");
    const fixId = fx.rows[0].id;
    const kids = await db.query(`select (select count(*) from public.vocabulary_examples where vocabulary_id=$1)::int e, (select count(*) from public.vocabulary_patterns where vocabulary_id=$1)::int p, (select count(*) from public.related_words where vocabulary_id=$1)::int r`, [fixId]);
    ok("database: IT-0011 children unchanged (1 example, 1 pattern, 1 related)", kids.rows[0].e === 1 && kids.rows[0].p === 1 && kids.rows[0].r === 1, JSON.stringify(kids.rows[0]));
    const fav = await db.query(`select (select count(*) from public.user_favorites where vocabulary_id=$1)::int f, (select count(*) from public.user_learning_progress where vocabulary_id=$1 and status='LEARNING')::int p`, [fixId]);
    ok("database: member favourite and progress on IT-0011 preserved", fav.rows[0].f === 1 && fav.rows[0].p === 1);
    const child = await db.query(`select count(*)::int e from public.vocabulary_examples x join public.vocabularies v on v.id=x.vocabulary_id where v.code='IT-0014'`);
    ok("database: IT-0014 examples written (3)", child.rows[0].e === 3);
    const rel = await db.query(`select count(*)::int c from public.related_words r join public.vocabularies s on s.id=r.vocabulary_id join public.vocabularies t on t.id=r.target_vocabulary_id where s.code='IT-0014' and t.code='IT-0015'`);
    ok("database: related target IT-0014 -> IT-0015 resolved to UUIDs", rel.rows[0].c === 1);

    // Import #2: reimport the same file. No duplicates, nothing inserted.
    await input.uploadFile(WORKBOOK);
    await waitFor(() => bodyHas(page, "Từ vựng: 10 dòng, 0 từ mới, 10 mã đã có"), 20000, "reimport preview");
    ok("reimport preview: 0 new, 10 existing", true);
    ok("reimport: import button still allowed (nothing to insert)", await clickByText(page, "Nhập từ mới"));
    await waitFor(() => bodyHas(page, "thêm 0 từ, cập nhật 0, bỏ qua 10."), 20000, "reimport result");
    const v2 = await db.query("select count(*)::int c, count(distinct code)::int u from public.vocabularies");
    ok("reimport: still 20 words, no duplicates", v2.rows[0].c === 20 && v2.rows[0].u === 20);

    // Import #3: explicit update mode needs confirmation.
    await input.uploadFile(WORKBOOK);
    await waitFor(() => bodyHas(page, "Từ vựng: 10 dòng"), 20000, "preview 3");
    ok("update: radio switches to update mode", await page.evaluate(() => { const r = [...document.querySelectorAll("input[name=imode]")][1]; r.click(); return r.checked; }));
    await waitFor(() => bodyHas(page, "Tôi xác nhận"), 10000, "confirmation text");
    const beforeConfirm = await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.textContent.indexOf("Cập nhật theo tệp") >= 0));
    ok("update: no import button until the confirmation is ticked", beforeConfirm === false);
    await page.evaluate(() => document.querySelector(".notice.warn input[type=checkbox]").click());
    await new Promise((r) => setTimeout(r, 800));
    await waitFor(() => page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.textContent.indexOf("Cập nhật theo tệp") >= 0)), 10000, "update button");
    ok("update: confirmation ticked, button appears", await clickByText(page, "Cập nhật theo tệp"));
    await waitFor(() => bodyHas(page, "cập nhật 10, bỏ qua 0"), 20000, "update result");
    ok("update result: 0 inserted, 10 updated", true);
    const upd = await db.query("select id, word, is_published from public.vocabularies where code='IT-0011'");
    ok("update: IT-0011 UUID kept and content taken from the workbook", upd.rows[0].id === fixId && upd.rows[0].word === "認識合わせ");
    ok("update: publish state of IT-0011 unchanged (published)", upd.rows[0].is_published === true);
    const fav2 = await db.query(`select (select count(*) from public.user_favorites where vocabulary_id=$1)::int f, (select count(*) from public.user_learning_progress where vocabulary_id=$1)::int p`, [fixId]);
    ok("update: favourite and progress still attached", fav2.rows[0].f === 1 && fav2.rows[0].p === 1);
    const hist = await db.query("select mode, file_name, inserted_codes, updated_codes, skipped_codes from public.import_history order by created_at");
    ok("history: three committed imports recorded (skip, skip, update)", hist.rows.length === 3 && hist.rows.map((r) => r.mode).join(",") === "skip,skip,update", JSON.stringify(hist.rows.map((r) => r.mode)));
    ok("history: first import lists 9 inserted codes and 1 skipped", hist.rows[0].inserted_codes.length === 9 && hist.rows[0].skipped_codes.length === 1 && hist.rows[0].file_name === "workbook_v1.1.xlsx");
    await waitFor(() => page.evaluate(() => document.querySelectorAll("table.import-history tbody tr").length === 3), 10000, "history table");
    ok("history UI: three rows shown", true);
    ok("no uncaught page errors on the admin screen", page.__errors.length === 0, page.__errors.join(" ; "));
    await page.close();

    // Member: the screen is not available and the RPCs refuse.
    const mp = await newPage(tMember, MEMBER, "member@test.local");
    await mp.goto(BASE + "/#admin-import", { waitUntil: "load" });
    await new Promise((r) => setTimeout(r, 2500));
    ok("member: import screen does not render controls", !(await bodyHas(mp, "Tải mẫu Excel")) && (await mp.$("input[type=file]")) === null);
    await mp.close();

    // ---- Japanese TTS wiring, real app, real data (IT-0012 is imported from the workbook)
    const tp = await newPage(tMember, MEMBER, "member@test.local");
    await tp.evaluateOnNewDocument(() => {
      window.__utt = [];
      Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak(u) { window.__utt.push({ text: u.text, lang: u.lang }); }, cancel() {}, getVoices() { return []; } } });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    await tp.goto(BASE + "/#vocabulary", { waitUntil: "load" });
    await waitFor(() => tp.evaluate(() => !!document.querySelector("input")), 15000, "vocabulary input");
    await tp.evaluate(() => { const i = document.querySelector("input[type=search], input[type=text], input:not([type])"); if (i) { i.focus(); } });
    await tp.type("input[type=search], input[type=text], input:not([type])", "認識合わせ");
    await waitFor(() => bodyHas(tp, "にんしきあわせ"), 15000, "word 認識合わせ");
    const speakCount = await tp.evaluate(() => [...document.querySelectorAll("button")].filter((b) => /Nghe/.test(b.textContent)).length);
    ok("TTS: speak buttons render on the word card", speakCount >= 3, "buttons=" + speakCount);
    // Scope every click to the card of 認識合わせ (other cards on the page have their own speak buttons).
    const inCard = (label, idx, extra) => tp.evaluate((lbl, i, ex) => {
      const card = [...document.querySelectorAll("article.word")].find((a) => a.textContent.indexOf("にんしきあわせ") >= 0);
      if (!card) return "no card";
      if (ex === "related") { const hd = [...card.querySelectorAll("button.rel-head")].find((x) => x.textContent.indexOf("類義語") >= 0); if (hd && hd.getAttribute("aria-expanded") !== "true") hd.click(); return "opened"; }
      const scope = ex === "relitem" ? card.querySelector(".rel-item") : card;
      if (!scope) return "no scope";
      const btn = [...scope.querySelectorAll("button")].filter((x) => x.textContent.indexOf(lbl) >= 0)[i || 0];
      if (!btn) return "no button " + lbl; btn.click(); return "clicked";
    }, label, idx || 0, extra || "");
    ok("TTS: card for 認識合わせ is on screen", (await inCard("Nghe từ")) !== "no card");
    await inCard("Nghe từ");
    await inCard("Nghe câu");
    await inCard("Nghe mẫu", 0);
    await inCard("", 0, "related");
    await new Promise((r) => setTimeout(r, 400));
    await inCard("Nghe câu", 0, "relitem");
    const utt = await tp.evaluate(() => window.__utt);
    const spoke = (t) => utt.some((u) => u.text === t && u.lang === "ja-JP");
    ok("TTS: vocabulary reading (にんしきあわせ) is spoken with lang ja-JP", spoke("にんしきあわせ"), JSON.stringify(utt));
    ok("TTS: example sentence from the workbook is spoken with lang ja-JP", spoke("お客様と仕様の認識合わせを行います。"), JSON.stringify(utt));
    ok("TTS: workbook pattern is spoken with lang ja-JP", spoke("認識合わせを行う"), JSON.stringify(utt));
    ok("TTS: related-word example from the workbook is spoken with lang ja-JP", spoke("関係者とすり合わせを行います。"), JSON.stringify(utt));
    const realVoices = await (async () => { const p2 = await newPage(tMember, MEMBER, "member@test.local"); await p2.goto(BASE + "/", { waitUntil: "load" }); const n = await p2.evaluate(() => (window.speechSynthesis ? window.speechSynthesis.getVoices().filter((v) => /^ja/i.test(v.lang)).length : -1)); await p2.close(); return n; })();
    if (realVoices > 0) ok("TTS audio: a Japanese voice exists in this Chrome (audible playback not verified by this test)", true);
    else notTested("TTS audible playback", "this headless Chrome exposes no ja-JP voice (getVoices returned " + realVoices + "); wiring PASS above, audio NOT TESTED");
    await tp.close();

    // ---- BUG-UI-001 (V0.3.4.0 final): WCAG AA contrast, every imported item shown, TTS on every item, layouts.
    const SHOT_DIR = process.env.ITB_SCREEN_DIR || "";
    const shot = async (page, name) => {
      if (!SHOT_DIR) return;
      fs.mkdirSync(SHOT_DIR, { recursive: true });
      await page.screenshot({ path: path.join(SHOT_DIR, name + ".png"), fullPage: true });
    };
    const reportAudit = (label, res) => ok("contrast " + label + ": all visible text meets WCAG AA (" + res.checked + " text nodes)", res.failures.length === 0, JSON.stringify(res.failures.slice(0, 60)));
    const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    const { auditContrast } = require("./lib_contrast.js");

    // Imported words are drafts until published. Publish them in the test database so the member sees every item.
    await db.query("update public.vocabularies set is_published = true where code like 'IT-%'");
    const fixt = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/workbook_v1.1.json"), "utf8"));

    const wp = await newPage(tMember, MEMBER, "member@test.local");
    await wp.setViewport({ width: 1280, height: 900 });
    await wp.goto(BASE + "/#vocabulary", { waitUntil: "load" });
    await waitFor(() => wp.evaluate(() => !!document.querySelector(".search input")), 15000, "vocabulary search");
    // Vocabulary cards: every workbook word, every example, pattern and related word, and a speak button on each.
    const expect = {};
    for (const v of fixt.vocabularies) {
      expect[v.code] = {
        word: v.word,
        ex: fixt.examples.filter((e) => e.vocabulary_code === v.code).length,
        pat: fixt.patterns.filter((p) => p.vocabulary_code === v.code).length,
        syn: fixt.related_words.filter((r) => r.vocabulary_code === v.code && r.relation_type === "SYNONYM").length,
        ant: fixt.related_words.filter((r) => r.vocabulary_code === v.code && r.relation_type !== "SYNONYM").length
      };
    }
    let cardsOk = true, cardDetail = [];
    for (const code of Object.keys(expect)) {
      const e = expect[code];
      await wp.evaluate(() => { const i = document.querySelector(".search input"); i.focus(); i.select(); });
      await wp.type(".search input", e.word, { delay: 0 });
      await waitFor(() => wp.evaluate((w) => [...document.querySelectorAll("article.word")].some((a) => a.querySelector(".kanji") && a.querySelector(".kanji").textContent === w), e.word), 15000, "card " + code);
      const got = await wp.evaluate(async (w) => {
        const a = [...document.querySelectorAll("article.word")].find((x) => x.querySelector(".kanji") && x.querySelector(".kanji").textContent === w);
        for (const hd of a.querySelectorAll("button.rel-head")) if (hd.getAttribute("aria-expanded") !== "true") hd.click();
        await new Promise((r) => setTimeout(r, 150));
        const btnsIn = (el) => [...el.querySelectorAll("button")].map((b) => b.textContent.trim());
        const exEls = [...a.querySelectorAll(".examples .example")];
        const patEls = [...a.querySelectorAll(".patterns li")];
        const synEls = [...a.querySelectorAll(".rel-syn .rel-item")];
        const antEls = [...a.querySelectorAll(".rel-ant .rel-item")];
        return {
          ex: exEls.length, pat: patEls.length, syn: synEls.length, ant: antEls.length,
          exSpeak: exEls.every((x) => btnsIn(x).some((t) => t.indexOf("Nghe câu") >= 0)),
          patSpeak: patEls.every((x) => btnsIn(x).some((t) => t.indexOf("Nghe mẫu") >= 0)),
          relSpeak: [...synEls, ...antEls].every((x) => { const t = btnsIn(x); return t.some((s) => s.indexOf("Nghe từ") >= 0) && t.some((s) => s.indexOf("Nghe câu") >= 0); }),
          wordSpeak: btnsIn(a).some((t) => t.indexOf("Nghe từ") >= 0)
        };
      }, e.word);
      const good = got.ex === e.ex && got.pat === e.pat && got.syn === e.syn && got.ant === e.ant &&
        got.exSpeak && got.patSpeak && got.relSpeak && got.wordSpeak;
      if (!good) { cardsOk = false; cardDetail.push(code + " " + JSON.stringify({ want: e, got })); }
    }
    ok("content: every workbook word shows all examples, patterns, synonyms and antonyms (10 words)", cardsOk, cardDetail.join(" | "));
    ok("TTS: every example, pattern, related word and word card has a speak button (10 words)", cardsOk, cardDetail.join(" | "));

    // Contrast and layout: desktop vocabulary card with the imported word open.
    await wp.evaluate(() => { const i = document.querySelector(".search input"); i.select(); });
    await wp.type(".search input", "認識合わせ", { delay: 0 });
    await waitFor(() => wp.evaluate(() => [...document.querySelectorAll("article.word")].some((a) => a.querySelector(".kanji") && a.querySelector(".kanji").textContent === "認識合わせ")), 15000, "card 認識合わせ");
    await wp.evaluate(() => { [...document.querySelectorAll("article.word button.rel-head")].forEach((h) => { if (h.getAttribute("aria-expanded") !== "true") h.click(); }); });
    await new Promise((r) => setTimeout(r, 300));
    reportAudit("vocabulary card, desktop", await auditContrast(wp));
    ok("layout: vocabulary card, desktop, no horizontal overflow", await noOverflow(wp));
    await shot(wp, "vocab_card_desktop");
    await wp.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 });
    await new Promise((r) => setTimeout(r, 300));
    reportAudit("vocabulary card, mobile", await auditContrast(wp));
    ok("layout: vocabulary card, mobile (390px), no horizontal overflow", await noOverflow(wp));
    await shot(wp, "vocab_card_mobile");
    await wp.close();

    // Profile and authentication screens (member session for profile; no session for sign-in and sign-up).
    const pp = await newPage(tMember, MEMBER, "member@test.local");
    await pp.setViewport({ width: 1280, height: 900 });
    await pp.goto(BASE + "/#my-profile", { waitUntil: "load" });
    await new Promise((r) => setTimeout(r, 2000));
    reportAudit("profile, desktop", await auditContrast(pp));
    ok("layout: profile, desktop, no horizontal overflow", await noOverflow(pp));
    await shot(pp, "profile_desktop");
    await pp.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 });
    await new Promise((r) => setTimeout(r, 300));
    ok("layout: profile, mobile (390px), no horizontal overflow", await noOverflow(pp));
    await pp.close();

    for (const route of ["login", "signup"]) {
      const ctx = await browser.createBrowserContext();
      const ap = await ctx.newPage();
      ap.__errors = [];
      await ap.setRequestInterception(true);
      ap.on("request", (req) => {
        const hit = CDN_MAP.find(([u]) => req.url() === u);
        if (hit) return req.respond({ status: 200, contentType: "application/javascript", body: fs.readFileSync(hit[1]) });
        if (req.url().startsWith(BASE) || req.url().startsWith("data:") || req.url().startsWith("blob:")) return req.continue();
        return req.abort();
      });
      await ap.setViewport({ width: 1280, height: 900 });
      await ap.goto(BASE + "/#" + route, { waitUntil: "load" });
      await new Promise((r) => setTimeout(r, 1500));
      reportAudit(route + ", desktop", await auditContrast(ap));
      await shot(ap, route + "_desktop");
      await ap.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 });
      await new Promise((r) => setTimeout(r, 300));
      reportAudit(route + ", mobile", await auditContrast(ap));
      ok("layout: " + route + ", mobile (390px), no horizontal overflow", await noOverflow(ap));
      await shot(ap, route + "_mobile");
      await ctx.close();
    }

    // Admin: import screen, with the preview and the update-confirmation notice on screen.
    const ap2 = await newPage(tAdmin, ADMIN, "admin@test.local");
    await ap2.setViewport({ width: 1280, height: 900 });
    await ap2.goto(BASE + "/#admin-import", { waitUntil: "load" });
    await waitFor(() => bodyHas(ap2, "Tải mẫu Excel"), 20000, "admin import screen (ui)");
    await waitFor(() => ap2.evaluate(() => !!window.ExcelJS), 10000, "lazy ExcelJS (ui)");
    const inp2 = await ap2.$("input[type=file]");
    await inp2.uploadFile(WORKBOOK);
    await waitFor(() => bodyHas(ap2, "Từ vựng: 10 dòng"), 20000, "preview (ui)");
    await waitFor(() => ap2.evaluate(() => document.querySelectorAll("input[name=imode]").length === 2), 5000, "mode radios");
    await ap2.evaluate(() => { const r = [...document.querySelectorAll("input[name=imode]")][1]; r.click(); });
    await waitFor(() => bodyHas(ap2, "Tôi xác nhận"), 10000, "update confirmation (ui)");
    reportAudit("admin import, desktop (preview and update notice)", await auditContrast(ap2));
    ok("layout: admin import, desktop, no horizontal overflow", await noOverflow(ap2));
    await shot(ap2, "admin_import_desktop");
    await ap2.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 });
    await new Promise((r) => setTimeout(r, 300));
    reportAudit("admin import, mobile", await auditContrast(ap2));
    ok("layout: admin import, mobile (390px), no horizontal overflow", await noOverflow(ap2));
    await shot(ap2, "admin_import_mobile");
    // V0.3.4.1 responsive: Bulk Import and the vocabulary list (with pager) at 360, 390, 768, 1024 and desktop.
    for (const [label, vw, mobile] of [["360px", 360, true], ["768px", 768, false], ["1024px", 1024, false]]) {
      await ap2.setViewport({ width: vw, height: 800, isMobile: mobile, deviceScaleFactor: 1 });
      await new Promise((r) => setTimeout(r, 300));
      ok("layout: admin import, " + label + ", no horizontal overflow", await noOverflow(ap2));
      if (label === "360px") await shot(ap2, "admin_import_360");
    }
    await ap2.setViewport({ width: 1280, height: 900 });
    await ap2.close();
    const vp = await newPage(tAdmin, ADMIN, "admin@test.local");
    await vp.goto(BASE + "/#vocabulary", { waitUntil: "load" });
    await waitFor(() => vp.evaluate(() => document.querySelectorAll("article.word").length > 0), 20000, "vocabulary cards");
    for (const [label, vw, mobile] of [["360px", 360, true], ["390px", 390, true], ["768px", 768, false], ["1024px", 1024, false], ["desktop", 1280, false]]) {
      await vp.setViewport({ width: vw, height: 800, isMobile: mobile, deviceScaleFactor: 1 });
      await new Promise((r) => setTimeout(r, 300));
      ok("layout: vocabulary list and pager, " + label + ", no horizontal overflow", await noOverflow(vp));
    }
    await shot(vp, "vocabulary_desktop");
    await vp.close();
  } finally {
    await browser.close(); srv.close(); pgrst.kill("SIGTERM");
    await db.end();
  }
  console.log(`\nSUMMARY: ${pass} PASS, ${fail} FAIL (live integration)`);
  if (fail) console.log("PostgREST log tail:", pgrstLog.slice(-800));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAIL harness error:", e); process.exit(1); });
