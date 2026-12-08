// V0.3.4.1 performance harness. Isolated databases only (itb_perf_<n>), local Postgres, local PostgREST.
// Measures the real app in headless Chrome through the same proxy the browser tests use, plus EXPLAIN ANALYZE
// of equivalent SQL. Every number written to the output file is measured in the run that wrote it.
// Usage (from tests/):  node perf/perf_harness.js --label=baseline --sizes=20,400,1000,10000 --out=../docs/perf/baseline.json
// Env: ITB_PG_ADMIN_URL (default postgres://postgres@127.0.0.1:5434/postgres), ITB_POSTGREST_BIN, CHROME_PATH.
const path = require("path"); const fs = require("fs"); const crypto = require("crypto"); const { spawn } = require("child_process");
const arg = (k, d) => { const m = process.argv.find((a) => a.startsWith("--" + k + "=")); return m ? m.slice(k.length + 3) : d; };
const ROOT = path.resolve(arg("root", path.resolve(__dirname, "../..")));
process.env.ITB_ROOT = ROOT; // serve.js serves public/ from this root (baseline runs use a clean worktree)
const LABEL = arg("label", "run");
const SIZES = arg("sizes", "20,400,1000,10000").split(",").map(Number);
const OUT = path.resolve(process.cwd(), arg("out", "perf-" + LABEL + ".json"));
const PG_ADMIN = process.env.ITB_PG_ADMIN_URL || "postgres://postgres@127.0.0.1:5434/postgres";
const PGRST_BIN = process.env.ITB_POSTGREST_BIN || "/tmp/itb_live/postgrest";
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const PGRST_PORT = 3101, APP_PORT = 8795;
const BASE = `http://127.0.0.1:${APP_PORT}`;
const MIG_DIR = path.join(ROOT, "supabase/migrations");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (b) => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

function dbUrl(name) { return PG_ADMIN.replace(/\/postgres$/, "/" + name); }

async function buildDb(Client, name, n) {
  const admin = new Client({ connectionString: PG_ADMIN }); await admin.connect();
  await admin.query(`drop database if exists ${name} with (force)`);
  await admin.query(`create database ${name}`);
  await admin.end();
  const db = new Client({ connectionString: dbUrl(name) }); await db.connect();
  await db.query(`create schema if not exists auth;
    create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(coalesce(current_setting('request.jwt.claims', true), '{}')::json->>'sub', '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    grant usage on schema public to authenticator;`);
  const files = fs.readdirSync(MIG_DIR).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) await db.query(fs.readFileSync(path.join(MIG_DIR, f), "utf8"));
  // Isolated dataset: remove the words from the migration seed (categories are kept), then generate exactly n words.
  await db.query("delete from public.vocabularies");
  // Dataset: n words, 70% published, 3 examples, 3 patterns, 2 synonyms and 1 antonym each. Deterministic.
  await db.query(`
    insert into public.vocabularies (code, word, reading, romaji, meaning, pos, usage, nuance, note, category_id, is_published, jlpt_level)
    select 'IT-' || lpad(g::text, 6, '0'), '語' || g, 'ご' || g,
           case when g % 10 = 0 then 'tuan-' || g else 'kango-' || g end,
           'nghĩa từ ' || g, 'noun', 'cách dùng ' || g, 'sắc thái ' || g, '',
           (select id from public.categories order by sort_order, id offset (g % 6) limit 1),
           (g % 10) < 7, (array['N5','N4','N3','N2','N1'])[1 + g % 5]
    from generate_series(1, $1) g`, [n]);
  await db.query(`insert into public.vocabulary_examples (vocabulary_id, sentence_jp, sentence_vi, sort_order)
    select v.id, '例文 ' || v.code || ' ' || s, 'ví dụ ' || s, s from public.vocabularies v cross join generate_series(1,3) s`);
  await db.query(`insert into public.vocabulary_patterns (vocabulary_id, pattern_jp, meaning_vi, sort_order)
    select v.id, '型 ' || v.code || ' ' || s, 'mẫu ' || s, s from public.vocabularies v cross join generate_series(1,3) s`);
  await db.query(`insert into public.related_words (vocabulary_id, target_vocabulary_id, word, reading, romaji, meaning, relation_type, example_jp, example_vi, nuance, sort_order)
    select v.id, t.id, '関連' || t.code, 'かん' || t.code, 'kan-' || t.code, 'liên quan ' || t.code, r.rt, '例 ' || t.code, 'ví dụ', '', r.s
    from public.vocabularies v
    cross join lateral (values ('SYNONYM', 1), ('SYNONYM', 2), ('ANTONYM', 1)) r(rt, s)
    join lateral (select id, code from public.vocabularies x where x.code = 'IT-' || lpad((((substring(v.code from 4)::int + r.s * 7) % $1) + 1)::text, 6, '0')) t on true`, [n]);
  await db.query("analyze");
  const counts = (await db.query(`select (select count(*) from public.vocabularies)::int total,
    (select count(*) from public.vocabularies where is_published and deleted_at is null)::int published,
    (select count(*) from public.related_words)::int related`)).rows[0];
  return { db, counts };
}

async function startPostgrest(name) {
  const secret = crypto.randomBytes(32).toString("hex");
  const confPath = path.join("/tmp", "itb_perf", "postgrest_" + name + ".conf");
  fs.mkdirSync(path.dirname(confPath), { recursive: true });
  fs.writeFileSync(confPath, `db-uri = "postgres://authenticator:localonly@127.0.0.1:5434/${name}"\ndb-schemas = "public"\ndb-anon-role = "anon"\nserver-port = ${PGRST_PORT}\njwt-secret = "${secret}"\n`);
  const proc = spawn(PGRST_BIN, [confPath], { stdio: ["ignore", "ignore", "pipe"] });
  let err = ""; proc.stderr.on("data", (d) => { err += d; });
  for (let i = 0; i < 100; i++) { try { const r = await fetch(`http://127.0.0.1:${PGRST_PORT}/`); if (r.status < 500) return { proc, secret }; } catch (e) {} await sleep(200); }
  proc.kill("SIGTERM"); throw new Error("PostgREST did not start: " + err.slice(0, 300));
}

function median(a) { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; }

async function explainMs(db, sql, params) {
  const r = await db.query("explain (analyze, buffers, format json) " + sql, params || []);
  const plan = r.rows[0]["QUERY PLAN"][0];
  return { exec_ms: Math.round(plan["Execution Time"] * 100) / 100, plan_ms: Math.round(plan["Planning Time"] * 100) / 100 };
}

// Equivalent SQL of the request shapes the app issues. These are hand-written approximations of PostgREST output.
const CHILD_JSON = `
  coalesce((select json_agg(json_build_object('sentence_jp', e.sentence_jp, 'sentence_vi', e.sentence_vi, 'sort_order', e.sort_order) order by e.sort_order) from public.vocabulary_examples e where e.vocabulary_id = v.id), '[]') as ex,
  coalesce((select json_agg(json_build_object('pattern_jp', p.pattern_jp, 'meaning_vi', p.meaning_vi, 'sort_order', p.sort_order) order by p.sort_order) from public.vocabulary_patterns p where p.vocabulary_id = v.id), '[]') as pt,
  coalesce((select json_agg(json_build_object('word', r.word, 'relation_type', r.relation_type, 'example_jp', r.example_jp, 'sort_order', r.sort_order) order by r.sort_order) from public.related_words r where r.vocabulary_id = v.id), '[]') as rw`;

const SQL = {
  // Startup today: every published word with all children (fetchPublishedWords).
  startup_all: `select v.*, ${CHILD_JSON} from public.vocabularies v where v.is_published and v.deleted_at is null order by v.code`,
  // Vocabulary page 1, no filter (fetchVocabularyPage). Count is a separate statement, as PostgREST count=exact does.
  page1: `select v.*, ${CHILD_JSON} from public.vocabularies v where v.is_published and v.deleted_at is null order by v.code limit 20 offset 0`,
  page1_count: `select count(*) from public.vocabularies v where v.is_published and v.deleted_at is null`,
  // Search on search_text, as the app does today (ILIKE, no index).
  search: `select v.*, ${CHILD_JSON} from public.vocabularies v where v.is_published and v.deleted_at is null and v.search_text ilike $1 order by v.code limit 20 offset 0`,
  search_count: `select count(*) from public.vocabularies v where v.is_published and v.deleted_at is null and v.search_text ilike $1`,
  // V0.3.4.1 read paths (migration 0006): the functions the app calls now.
  rpc_page1: "select public.vocabulary_page(null, null, null, null, null, 1, 20)",
  rpc_search_tuan: "select public.vocabulary_page('tuan', null, null, null, null, 1, 20)",
  rpc_stats: "select public.vocabulary_stats(null, null)"
};

async function dbMeasures(db, n) {
  const out = [];
  for (const [name, sql, params] of [["startup_all", SQL.startup_all], ["page1", SQL.page1], ["page1_count", SQL.page1_count],
    ["search_tuan", SQL.search, ["%tuan%"]], ["search_tuan_count", SQL.search_count, ["%tuan%"]],
    ["rpc_page1", SQL.rpc_page1], ["rpc_search_tuan", SQL.rpc_search_tuan], ["rpc_stats", SQL.rpc_stats]]) {
    // A function missing from this build (the baseline has no migration 0006) is recorded, not fatal.
    try {
      const runs = [];
      for (let i = 0; i < 3; i++) runs.push((await explainMs(db, sql, params || [])).exec_ms);
      out.push({ size: n, query: name, exec_ms_median_of_3: median(runs), runs_ms: runs });
    } catch (e) {
      out.push({ size: n, query: name, not_available: String(e.message).slice(0, 160) });
    }
  }
  return out;
}

// Guests send the anon key. PostgREST needs it to be a JWT signed with the same secret, so sign an anon token.
function anonJwt(secret) {
  const h = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const p = b64(JSON.stringify({ role: "anon", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 7200 }));
  return h + "." + p + "." + b64(crypto.createHmac("sha256", secret).update(h + "." + p).digest());
}

async function browserMeasures(puppeteer, n, secret) {
  const rows = [];
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  try {
    const { start, CDN_MAP } = require("../e2e/serve.js");
    const srv = await start({ port: APP_PORT, pgrest: `http://127.0.0.1:${PGRST_PORT}`, publishableKey: anonJwt(secret) });
    try {
      const newPage = async () => {
        const ctx = await browser.createBrowserContext();
        const p = await ctx.newPage();
        await p.setCacheEnabled(false);
        await p.setViewport({ width: 1280, height: 900 });
        await p.setRequestInterception(true);
        p.on("request", (req) => {
          const hit = CDN_MAP.find(([u]) => req.url() === u);
          if (hit) return req.respond({ status: 200, contentType: "application/javascript", body: fs.readFileSync(hit[1]) });
          if (req.url().startsWith(BASE) || req.url().startsWith("data:") || req.url().startsWith("blob:")) return req.continue();
          return req.abort();
        });
        const log = { reqs: 0, bytes: 0, urls: [] };
        // Transfer bytes come from the DevTools Network domain (encodedDataLength), not from reading bodies:
        // Chrome may evict a 10 MB body from its inspector cache before puppeteer can read it.
        const cdp = await p.createCDPSession();
        await cdp.send("Network.enable");
        const restIds = new Map();
        cdp.on("Network.requestWillBeSent", (e) => { if (e.request.url.includes("/rest/v1/")) restIds.set(e.requestId, e.request.url); });
        cdp.on("Network.loadingFinished", (e) => { if (restIds.has(e.requestId)) { log.bytes += e.encodedDataLength; restIds.delete(e.requestId); } });
        p.on("response", async (res) => {
          if (!res.url().includes("/rest/v1/")) return;
          log.reqs++; log.urls.push(res.request().method() + " " + res.url().split("?")[0].replace(/^.*\/rest\/v1\//, "") );
          try {
            // Non-2xx REST responses: record the status and a short body so failures are explained, not guessed.
            if (res.status() >= 300) {
              const body = await res.text();
              log.errors = (log.errors || []).concat([{ status: res.status(), url: res.url().split("?")[0].replace(/^.*\/rest\/v1\//, ""), body: body.slice(0, 300) }]);
            }
          } catch (e) { log.errors = (log.errors || []).concat([{ status: res.status(), url: res.url().split("?")[0], body: "read failed: " + String(e.message).slice(0, 120) }]); }
        });
        return { p, ctx, log };
      };
      const scenario = async (name, fn) => {
        const { p, ctx, log } = await newPage();
        const t = Date.now();
        let extra = {};
        try { extra = (await fn(p, log)) || {}; } catch (e) { extra = { error: String(e.message).slice(0, 200) }; }
        const ms = Date.now() - t;
        rows.push(Object.assign({ size: n, scenario: name, rest_requests: log.reqs, rest_response_bytes: log.bytes, wall_ms: ms, requests: log.urls.slice(0, 12), rest_errors: log.errors || [] }, extra));
        await p.close(); await ctx.close();
      };
      await scenario("home", async (p) => {
        await p.goto(BASE + "/#home", { waitUntil: "load" });
        await p.waitForSelector(".stat", { timeout: 30000 });
        // Wait until every REST response has finished (large startup payloads at 10,000 records).
        await p.waitForNetworkIdle({ idleTime: 800, timeout: 120000 });
        await sleep(300);
      });
      await scenario("vocabulary_page1", async (p) => {
        await p.goto(BASE + "/#vocabulary", { waitUntil: "load" });
        await p.waitForSelector("article.word", { timeout: 60000 });
        const cards = await p.$$eval("article.word", (els) => els.length);
        return { cards_rendered: cards };
      });
      await scenario("search_typing_tuan", async (p, log) => {
        await p.goto(BASE + "/#vocabulary", { waitUntil: "load" });
        await p.waitForSelector("article.word", { timeout: 60000 });
        const before = log.reqs;
        await p.click(".search input");
        await p.type(".search input", "tuan", { delay: 60 });
        await sleep(1500);
        const cards = await p.$$eval("article.word", (els) => els.length);
        return { requests_during_typing: log.reqs - before, cards_rendered: cards };
      });
      await scenario("page2_next", async (p, log) => {
        await p.goto(BASE + "/#vocabulary", { waitUntil: "load" });
        await p.waitForSelector("article.word", { timeout: 60000 });
        const before = log.reqs;
        const clicked = await p.evaluate(() => { const b = [...document.querySelectorAll(".pager-wrap button")].find((x) => /Sau/.test(x.textContent) && !x.disabled); if (b) b.click(); return !!b; });
        await sleep(1200);
        return { clicked, requests_after_click: log.reqs - before };
      });
    } finally { srv.close(); }
  } finally { await browser.close(); }
  return rows;
}

(async () => {
  const { Client } = require("pg");
  const puppeteer = require("puppeteer-core");
  const result = { label: LABEL, git_head: require("child_process").execSync("git -C " + ROOT + " rev-parse --short HEAD").toString().trim(),
    migrations: fs.readdirSync(MIG_DIR).filter((f) => f.endsWith(".sql")).sort(), generated_at: new Date().toISOString(), sizes: [], db: [], browser: [] };
  for (const n of SIZES) {
    const name = "itb_perf_" + n;
    console.log("== size", n);
    const { db, counts } = await buildDb(Client, name, n);
    result.sizes.push({ size: n, database: name, counts });
    result.db.push(...await dbMeasures(db, n));
    await db.end();
    const { proc, secret } = await startPostgrest(name);
    try { result.browser.push(...await browserMeasures(puppeteer, n, secret)); }
    finally { proc.kill("SIGTERM"); await sleep(300); }
    console.log("   done", n);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  console.log("wrote", OUT);
})().catch((e) => { console.error("ERROR", e.stack || e.message); process.exit(1); });
