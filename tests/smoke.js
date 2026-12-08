const path = require("path"); const ROOT = path.resolve(__dirname, "..");
 

const { JSDOM } = require("jsdom"); const fs = require("fs"); 
const { PGlite } = require("@electric-sql/pglite");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
(async () => {
  // 1. Build the nested rows PostgREST would return from the migrated DB
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql"]) await db.exec(fs.readFileSync(M + f, "utf8"));
  const vs = (await db.query(`select * from public.vocabularies where is_published order by code`)).rows;
  const nested = [];
  for (const v of vs) {
    nested.push(Object.assign({}, v, {
      vocabulary_examples: (await db.query(`select sentence_jp, sentence_vi, sort_order from public.vocabulary_examples where vocabulary_id=$1`, [v.id])).rows,
      vocabulary_patterns: (await db.query(`select pattern_jp, meaning_vi, sort_order from public.vocabulary_patterns where vocabulary_id=$1`, [v.id])).rows,
      related_words: (await db.query(`select r.word, r.reading, r.romaji, r.meaning, r.relation_type, r.example_jp, r.example_vi, r.nuance, r.sort_order,
          case when t.id is null then null else json_build_object('code', t.code) end as target
          from public.related_words r left join public.vocabularies t on t.id=r.target_vocabulary_id where r.vocabulary_id=$1`, [v.id])).rows.map(x => Object.assign({}, x, { target: x.target }))
    }));
  }
  const cats = (await db.query(`select id, name, sort_order from public.categories order by sort_order`)).rows;

  // 2. Minimal Supabase mock: returns the rows above for the public read
  function mockSupabase() {
    // Read filters: in() narrows rows by column, as PostgREST does for the code lists the app sends.
    const chain = (data) => { let d = data; const c = { select(){return c}, is(){return c}, eq(){return c}, order(){return c}, or(){return c}, range(){return c}, maybeSingle(){return c}, limit(){return c},
      in(col, vals){ if (Array.isArray(d)) d = d.filter(r => vals.indexOf(r[col]) !== -1); return c; },
      then(res, rej){ return Promise.resolve({ data: d, error: null, count: Array.isArray(d) ? d.length : 0 }).then(res, rej); } }; return c; };
    // V0.3.4.1 RPCs (migration 0006): answered from the same fixture rows.
    const rpc = async (name, args) => {
      const pub = nested.filter(v => v.is_published && !v.deleted_at);
      if (name === "vocabulary_stats") {
        const m = args.p_mastered || [], l = args.p_learning || [];
        const rel = pub.reduce((n, v) => n + (v.related_words || []).filter(r => ["SYNONYM","ANTONYM","CONTRAST"].indexOf(r.relation_type) !== -1).length, 0);
        return { data: { total: pub.length, related: rel, mastered: pub.filter(v => m.indexOf(v.code) !== -1).length, learning: pub.filter(v => l.indexOf(v.code) !== -1).length }, error: null };
      }
      if (name === "vocabulary_page") {
        let rows = pub.slice().sort((a, b) => a.code < b.code ? -1 : 1);
        if (args.p_include) rows = rows.filter(v => args.p_include.indexOf(v.code) !== -1);
        if (args.p_exclude) rows = rows.filter(v => args.p_exclude.indexOf(v.code) === -1);
        const size = args.p_page_size || 20, total = rows.length, pages = Math.max(1, Math.ceil(total / size));
        const page = Math.min(Math.max(args.p_page || 1, 1), pages);
        return { data: { total, total_pages: pages, page, page_size: size, codes: rows.slice((page - 1) * size, page * size).map(v => v.code) }, error: null };
      }
      return { data: null, error: null };
    };
    return { createClient() { return {
      from(table) { if (table === "vocabularies") return chain(nested); if (table === "categories") return chain(cats); return chain([]); },
      auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }), signOut: async () => ({}) },
      rpc }; } };
  }

  async function render(configured, hash) {
    const cfg = configured ? `window.ITB_CONFIG = { SUPABASE_URL: "https://dev.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" };`
                           : `window.ITB_CONFIG = { SUPABASE_URL: "https://YOUR-DEV-PROJECT.supabase.co", SUPABASE_PUBLISHABLE_KEY: "YOUR_PUBLISHABLE_KEY" };`;
    const dom = new JSDOM(`<!DOCTYPE html><html><body><div id="root"></div></body></html>`, { url: "https://example.test/" + hash, runScripts: "outside-only", pretendToBeVisual: true });
    const w = dom.window; w.scrollTo = () => {};
    w.eval(fs.readFileSync(require.resolve("react/package.json").replace("package.json","")+"umd/react.production.min.js", "utf8"));
    w.eval(fs.readFileSync(require.resolve("react-dom/package.json").replace("package.json","")+"umd/react-dom.production.min.js", "utf8"));
    w.supabase = mockSupabase();
    w.eval(cfg);
    for (const f of ["public/js/utils.js", "public/js/api.js", "public/js/site-config.js", "public/js/legal.js", "public/js/account.js", "public/js/app.js"]) w.eval(read(f));
    await new Promise(r => setTimeout(r, 80));
    return w;
  }
  const tick = () => new Promise(r => setTimeout(r, 60));
  const results = [];
  const ok = (n, c, d) => results.push((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + (d || "")));

  // A. Configured, home
  let w = await render(true, "#home"); await tick();
  const stats = [...w.document.querySelectorAll(".stat strong")].map(e => e.textContent);
  ok("home stat total words from DB = 10", stats[0] === "10", stats.join("|"));
  ok("home related count = 52", stats[3] === "52", stats.join("|"));
  ok("no config notice when configured", !w.document.querySelector(".notice.warn"));

  // B. Vocabulary from DB
  [...w.document.querySelectorAll(".navbtn")].find(b => b.textContent.startsWith("IT語彙")).click(); await tick();
  ok("vocabulary renders 10 cards from DB", w.document.querySelectorAll(".word").length === 10, w.document.querySelectorAll(".word").length);
  [...w.document.querySelectorAll(".rel-head")][0].click(); await tick();
  ok("related section expands", w.document.querySelectorAll(".rel-syn .rel-item").length === 3);
  ok("nav shows ログイン/Đăng ký when logged out", [...w.document.querySelectorAll(".navbtn")].some(b => b.textContent.trim() === "ログイン") && ![...w.document.querySelectorAll(".navbtn")].some(b => b.textContent === "Quản trị"));
  // C2. V0.3.3.2 header and Japanese Light UI (UI-001..UI-007)
  {
    const navBtns = [...w.document.querySelectorAll("nav.menu > button.navbtn")];
    const navTexts = navBtns.map(b => b.textContent.trim());
    ok("V0.3.3.2 UI-001 six Japanese nav labels in order", JSON.stringify(navTexts) === JSON.stringify(["IT語彙", "ITポッドキャスト", "IT資料", "日本のIT文化", "ITゲーム", "ランキング"]), JSON.stringify(navTexts));
    ok("V0.3.3.2 UI-007 each nav item has an outline SVG icon", navBtns.length === 6 && navBtns.every(b => !!b.querySelector("svg.ico")));
    ok("V0.3.3.2 Sakura accent on the culture icon", !!w.document.querySelector("nav.menu .ico-sakura"));
    ok("V0.3.3.2 UI-004 no Coming Soon badge in header", !/Coming Soon/.test(w.document.querySelector("header").textContent));
    ok("V0.3.3.2 Romaji labels removed from header", !navTexts.some(t => /^IT (Goi|Podcast|Shiryou|Culture|Game)|^IT Ranking/.test(t)));
    const brandTxt = (w.document.querySelector("header .brand") || {}).textContent || "";
    ok("V0.3.3.2 UI-005 brand name and slogan shown", /THE IT BRIDGE/.test(brandTxt) && /Speak IT\. Work Smart\./.test(brandTxt), brandTxt);
    const sup = w.document.querySelector("header .support-btn");
    ok("V0.3.3.2 UI-002 Support Us has heart SVG and no emoji", !!sup && !!sup.querySelector("svg.ico-heart") && !/❤/.test(sup.textContent) && /Support Us/.test(sup.textContent));
    ok("V0.3.3.2 Admin Portal not a header nav item", !navTexts.some(t => /Quản trị|Admin/i.test(t)));
    ok("V0.3.3.2 guest header uses ログイン with user icon", [...w.document.querySelectorAll("header .navbtn")].some(b => b.textContent.trim() === "ログイン" && !!b.querySelector("svg")));
    const css = fs.readFileSync(path.join(ROOT, "public/css/styles.css"), "utf8");
    const tokens = { "--primary": "#0369A1", /* V0.3.4.0 BUG-UI-001: text/button colour, WCAG AA; the V0.3.3.2 blue is kept as --brand */ "--light-blue": "#E0F2FE", "--sakura": "#F4A6B7", "--sakura-bg": "#FFF1F4", "--washi": "#FAF9F6", "--surface": "#FFFFFF", "--text": "#172B4D", "--text-2": "#64748B", "--border": "#E2E8F0", "--gold": "#D4AF37" };
    const missing = Object.keys(tokens).filter(k => !new RegExp(k.replace(/-/g, "\\-") + ":" + tokens[k], "i").test(css));
    ok("V0.3.3.2 theme: all 10 design tokens declared in :root", missing.length === 0, "missing=" + missing.join(","));
    ok("V0.3.3.2 header background is white, not navy", /header\.top\{background:var\(--surface\)/.test(css) && !/header\.top\{background:var\(--navy\)/.test(css));
  }

  // C. Admin guard for logged-out visitor (direct URL)
  w = await render(true, "#admin"); await tick();
  ok("direct #admin without session -> access denied", /Không đủ quyền truy cập/.test(w.document.querySelector("main").textContent));
  ok("admin data not rendered without session", !w.document.querySelector(".admin-table"));

  // D. Login page renders; signup page renders
  w = await render(true, "#login"); await tick();
  ok("login form renders", !!w.document.querySelector("form.auth-card input[type=password]"));
  w = await render(true, "#signup"); await tick();
  ok("signup form renders with 8-char hint", /tối thiểu 8/.test(w.document.querySelector("form.auth-card").textContent));

  // E. Not configured: clear message, no crash
  w = await render(false, "#home"); await tick();
  ok("not-configured notice on home", !!w.document.querySelector(".notice.warn"));
  [...w.document.querySelectorAll(".navbtn")].find(b => b.textContent.startsWith("IT語彙")).click(); await tick();
  ok("not-configured vocabulary shows error + retry", !!w.document.querySelector(".notice.error") && /Thử lại/.test(w.document.querySelector(".notice.error").textContent));

  // F. Support Us (FR-012): header + footer, modal on click, closes by button and Escape, no auto popup
  w = await render(true, "#home"); await tick();
  ok("no Support Us popup on load (no auto modal)", !w.document.querySelector(".modal-overlay"));
  const supportBtns = [...w.document.querySelectorAll("button")].filter(b => /Support Us/.test(b.textContent));
  ok("Support Us in header and footer (AC-019)", supportBtns.length >= 2 && !!w.document.querySelector("header .support-btn") && !!w.document.querySelector("footer button"), supportBtns.length);
  supportBtns[0].click(); await tick();
  ok("modal shows title, QR placeholder for guest (AC-020/021)", !!w.document.querySelector(".modal") && /Support THE IT BRIDGE/.test(w.document.querySelector(".modal").textContent) && !!w.document.querySelector(".modal img.qr"));
  w.document.querySelector(".modal-close").click(); await tick();
  ok("modal closes with close button", !w.document.querySelector(".modal-overlay"));
  supportBtns[1].click(); await tick();
  w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })); await tick();
  ok("modal closes with Escape", !w.document.querySelector(".modal-overlay"));
  supportBtns[1].click(); await tick();
  w.document.querySelector(".modal-overlay").click(); await tick();
  ok("modal closes on overlay click", !w.document.querySelector(".modal-overlay"));
  ok("learning still works without donating (AC-023): Vocabulary lists words", (() => { [...w.document.querySelectorAll(".navbtn")].find(b => b.textContent.startsWith("IT語彙")).click(); return true; })());
  await tick();
  ok("vocabulary cards visible after Support Us use", w.document.querySelectorAll(".word").length === 10, w.document.querySelectorAll(".word").length);

  console.log(results.join("\n"));
  const allPass = results.every(r => r.startsWith("PASS"));
  console.log(allPass ? "\nALL SMOKE PASS" : "\nSOME FAILED");
  // V0.3.4.0: a failing smoke check must fail the run (previously it printed SOME FAILED with exit code 0).
  if (!allPass) process.exitCode = 1;
})().catch(e => { console.error("ERROR", String(e.message).slice(0, 300)); process.exit(1); });
