// V0.3.3.1 — account UI: header navigation, profile onboarding, Profile Guard, account dropdown,
// favourites/progress sync. Runs the real public/js files in jsdom against an in-memory Supabase mock.
// The mock does NOT enforce RLS (that is tested in test_membership.js on PGlite). It records calls so we
// can check what the browser code asks the database to do.
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { JSDOM } = require("jsdom");
const fs = require("fs");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + (d || ""))); };
const tick = (ms = 40) => new Promise(r => setTimeout(r, ms));

const UID = "aaaaaaaa-0000-0000-0000-000000000001";
const WORDS = [
  { id: "IT-0001", dbId: "10000000-0000-0000-0000-000000000001", word: "API", reading: "エーピーアイ", meaning: "giao diện lập trình" },
  { id: "IT-0002", dbId: "10000000-0000-0000-0000-000000000002", word: "データベース", reading: "データベース", meaning: "cơ sở dữ liệu" },
  { id: "IT-0003", dbId: "10000000-0000-0000-0000-000000000003", word: "サーバー", reading: "サーバー", meaning: "máy chủ" }
];
const AVATARS = Array.from({ length: 24 }, (_, i) => {
  const n = String(i + 1).padStart(3, "0");
  return { id: "AV" + n, category: "ANIME_MALE", label: "Avatar " + n, asset_path: "assets/avatars/AV" + n + ".svg", sort_order: i + 1, is_active: true };
});

// Minimal Supabase stand-in: tables as arrays, chainable builder, call log.
function makeMock(opts) {
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));  // never share fixtures between tests
  opts = Object.assign({}, opts, { profile: clone(opts.profile), favorites: clone(opts.favorites), progress: clone(opts.progress) });
  const store = {
    vocabularies: WORDS.map((w, i) => ({ id: w.dbId, code: w.id, word: w.word, reading: w.reading, romaji: "", pos: "", meaning: w.meaning,
      usage: "", nuance: "", note: "", category_id: null, is_published: true, jlpt_level: null, deleted_at: null,
      vocabulary_examples: [], vocabulary_patterns: [], related_words: [] })),
    categories: [],
    avatars: AVATARS.slice(),
    profiles: opts.profile ? [opts.profile] : [],
    user_favorites: (opts.favorites || []).slice(),
    user_learning_progress: (opts.progress || []).slice()
  };
  const calls = [];
  const profileFail = !!opts.profileFail;

  function builder(table) {
    const st = { op: "select", eqs: [], payload: null, single: false, count: false, returning: false };
    const api = {
      select(cols, o) { if (o && o.count) st.count = true; st.returning = true; return api; },
      eq(c, v) { st.eqs.push([c, v]); return api; },
      is(c, v) { st.eqs.push([c, v]); return api; },
      in(c, v) { st.ins = (st.ins || []).concat([[c, v]]); return api; }, not() { return api; }, ilike() { return api; }, range() { return api; },
      order() { return api; }, limit() { return api; },
      maybeSingle() { st.single = true; return api; },
      insert(p) { st.op = "insert"; st.payload = p; return api; },
      update(p) { st.op = "update"; st.payload = p; return api; },
      delete() { st.op = "delete"; return api; },
      then(res, rej) { return run().then(res, rej); }
    };
    function match(r) {
      return st.eqs.every(([c, v]) => v === null ? r[c] == null : r[c] === v) &&
        (st.ins || []).every(([c, v]) => v.indexOf(r[c]) !== -1);
    }
    function run() {
      return Promise.resolve().then(() => {
        const rows = store[table] || [];
        if (table === "profiles" && profileFail) { calls.push({ table, op: "select", error: true }); return { data: null, error: { message: "network" } }; }
        if (st.op === "select") {
          calls.push({ table, op: "select", eqs: st.eqs.slice() });
          let data = rows.filter(match);
          if (st.single) data = data[0] || null;
          return { data, error: null, count: rows.length };
        }
        if (st.op === "insert") {
          calls.push({ table, op: "insert", payload: st.payload });
          const row = Object.assign({}, st.payload);
          const dup = rows.some(r => r.user_id === row.user_id && r.vocabulary_id === row.vocabulary_id) && table !== "profiles";
          if (dup) return { data: null, error: { code: "23505", message: "duplicate key" } };
          rows.push(row);
          return { data: [row], error: null };
        }
        if (st.op === "update") {
          calls.push({ table, op: "update", payload: st.payload, eqs: st.eqs.slice() });
          const hit = rows.filter(match);
          hit.forEach(r => Object.assign(r, st.payload));
          return { data: st.returning ? hit.map(r => ({ vocabulary_id: r.vocabulary_id })) : null, error: null };
        }
        if (st.op === "delete") {
          calls.push({ table, op: "delete", eqs: st.eqs.slice() });
          for (let i = rows.length - 1; i >= 0; i--) if (match(rows[i])) rows.splice(i, 1);
          return { data: null, error: null };
        }
      });
    }
    return api;
  }

  const client = {
    from: builder,
    rpc(name, args) {
      calls.push({ rpc: name, args });
      // V0.3.4.1 read paths (migration 0006), answered from the same fixture rows the server would filter.
      if (name === "vocabulary_page" || name === "vocabulary_stats") {
        return Promise.resolve().then(() => {
          const pub = store.vocabularies.filter(v => v.is_published && v.deleted_at == null);
          if (name === "vocabulary_stats") {
            const m = (args.p_mastered || []), l = (args.p_learning || []);
            return { data: { total: pub.length, related: 0, mastered: pub.filter(v => m.indexOf(v.code) !== -1).length,
              learning: pub.filter(v => l.indexOf(v.code) !== -1).length }, error: null };
          }
          let rows = pub.slice().sort((a, b) => a.code < b.code ? -1 : 1);
          if (args.p_include) rows = rows.filter(v => args.p_include.indexOf(v.code) !== -1);
          if (args.p_exclude) rows = rows.filter(v => args.p_exclude.indexOf(v.code) === -1);
          const size = args.p_page_size || 20, total = rows.length;
          const pages = Math.max(1, Math.ceil(total / size));
          const page = Math.min(Math.max(args.p_page || 1, 1), pages);
          const codes = rows.slice((page - 1) * size, page * size).map(v => v.code);
          return { data: { total, total_pages: pages, page, page_size: size, codes }, error: null };
        });
      }
      return Promise.resolve().then(() => {
        const p = store.profiles[0];
        const nick = String(args.p_nickname || "").replace(/\s+/g, " ").trim();
        if (Array.from(nick).length < 2 || Array.from(nick).length > 30) return { data: null, error: { message: "invalid_nickname" } };
        if (!store.avatars.some(a => a.id === args.p_avatar_id)) return { data: null, error: { message: "invalid_avatar" } };
        if (p) { p.nickname = nick; p.avatar_id = args.p_avatar_id; p.profile_completed_at = p.profile_completed_at || new Date().toISOString(); }
        return { data: p, error: null };
      });
    },
    auth: {
      getSession: () => Promise.resolve({ data: { session: opts.session || null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: () => { calls.push({ auth: "signOut" }); return Promise.resolve({ error: null }); },
      resetPasswordForEmail: (email) => { calls.push({ auth: "reset", email }); return Promise.resolve({ error: null }); }
    }
  };
  return { client, store, calls };
}

async function boot({ hash = "#home", session = null, profile = null, favorites, progress, profileFail, storage } = {}) {
  const mock = makeMock({ session, profile, favorites, progress, profileFail });
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', {
    url: "https://example.test/" + hash, runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window; w.scrollTo = () => {};
  w.eval(fs.readFileSync(path.join(ROOT, "tests/node_modules/react/umd/react.production.min.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(ROOT, "tests/node_modules/react-dom/umd/react-dom.production.min.js"), "utf8"));
  if (storage) Object.keys(storage).forEach(k => w.localStorage.setItem(k, JSON.stringify(storage[k])));
  w.supabase = { createClient: () => mock.client };
  w.eval(`window.ITB_CONFIG = { SUPABASE_URL: "https://dev.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" };`);
  for (const f of ["public/js/utils.js", "public/js/api.js", "public/js/site-config.js", "public/js/legal.js", "public/js/account.js", "public/js/app.js"]) w.eval(read(f));
  await tick(120);
  return { w, doc: w.document, mock, dispose: () => dom.window.close() };
}

const SESSION = { user: { id: UID, email: "member@example.test" } };
const COMPLETE = { id: UID, role: "USER", nickname: "Tên Thử", avatar_id: "AV001", profile_completed_at: "2026-12-01T00:00:00Z", created_at: "2026-11-30T00:00:00Z" };
const INCOMPLETE = { id: UID, role: "USER", nickname: null, avatar_id: null, profile_completed_at: null, created_at: "2026-11-30T00:00:00Z" };
const ADMIN = Object.assign({}, COMPLETE, { role: "ADMIN" });

// Header navigation = the module buttons only (Support Us and account buttons are separate).
const MODULE_LABELS = ["IT語彙", "ITポッドキャスト", "IT資料", "日本のIT文化", "ITゲーム", "ランキング"];
function navLabels(doc) {
  return [...doc.querySelectorAll("nav.menu > button.navbtn")]
    .map(b => b.textContent.replace(/Coming Soon$/, "").trim())
    .filter(t => MODULE_LABELS.indexOf(t) !== -1);
}
function byText(doc, sel, text) { return [...doc.querySelectorAll(sel)].find(e => e.textContent.trim().indexOf(text) !== -1); }
function clickEl(el) { el.dispatchEvent(new el.ownerDocument.defaultView.MouseEvent("click", { bubbles: true, cancelable: true })); }
function setInput(w, el, value) {
  const proto = w.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  el.dispatchEvent(new w.Event("input", { bubbles: true }));
}

(async () => {
  // ---------- pure rules ----------
  const ctx = { window: {}, Array, String, Number };
  require("vm").createContext(ctx);
  // account.js needs React and ITB_API only at call time for components; pure rules work without them.
  ctx.React = { createElement() {}, };
  ctx.window.ITB_API = {};
  require("vm").runInContext(read("public/js/account.js"), ctx);
  const A = ctx.window.ITB_ACCOUNT;

  ok("V-01 nickname: empty rejected", !A.validateNickname("   ").ok);
  ok("V-02 nickname: 1 character rejected", !A.validateNickname("A").ok);
  ok("V-03 nickname: 2 characters accepted", A.validateNickname("Ab").ok);
  ok("V-04 nickname: 30 characters accepted", A.validateNickname("x".repeat(30)).ok);
  ok("V-05 nickname: 31 characters rejected", !A.validateNickname("x".repeat(31)).ok);
  ok("V-06 nickname: whitespace trimmed and collapsed", A.validateNickname("  Nguyễn   Văn  A ").value === "Nguyễn Văn A");
  ok("V-07 nickname: Japanese and Vietnamese accepted", A.validateNickname("山田太郎").ok && A.validateNickname("Hoàng Yến").ok);
  ok("V-08 nickname: counts code points, not UTF-16 units", A.validateNickname("😀".repeat(2)).ok && !A.validateNickname("😀".repeat(1)).ok);
  ok("V-09 email is never used as nickname (no auto value)", A.validateNickname("").ok === false);
  ok("G-01 incomplete profile: complete = false", A.isProfileComplete({ nickname: null, avatar_id: null, profile_completed_at: null }) === false);
  ok("G-02 nickname without avatar is not complete", A.isProfileComplete({ nickname: "Ab", avatar_id: null, profile_completed_at: "x" }) === false);
  ok("G-03 complete profile is complete", A.isProfileComplete(COMPLETE) === true);
  const gd = (o) => A.gateDecision(Object.assign({ authReady: true, profileState: "ready", profile: COMPLETE, session: SESSION, view: "home" }, o));
  ok("G-04 session not restored yet: wait (never redirect)", gd({ authReady: false, view: "my-profile", session: null }).action === "wait");
  ok("G-05 guest on my-profile: redirect to login", JSON.stringify(gd({ session: null, view: "my-profile" })) === JSON.stringify({ action: "redirect", to: "login" }));
  ok("G-06 guest on my-learning: redirect to login", gd({ session: null, view: "my-learning" }).to === "login");
  ok("G-07 guest on vocabulary: allowed (public content)", gd({ session: null, view: "vocabulary" }).action === "allow");
  ok("G-08 guest on home: allowed", gd({ session: null, view: "home" }).action === "allow");
  ok("G-09 incomplete profile on vocabulary: redirect to profile-setup", gd({ profile: INCOMPLETE, view: "vocabulary" }).to === "profile-setup");
  ok("G-10 incomplete profile on my-profile: redirect to profile-setup", gd({ profile: INCOMPLETE, view: "my-profile" }).to === "profile-setup");
  ok("G-11 incomplete profile on admin: redirect to profile-setup", gd({ profile: INCOMPLETE, view: "admin" }).to === "profile-setup");
  ok("G-12 incomplete profile may open profile-setup, terms, privacy", ["profile-setup", "terms", "privacy"].every(v => gd({ profile: INCOMPLETE, view: v }).action === "allow"));
  ok("G-13 complete profile on profile-setup: redirect home", gd({ view: "profile-setup" }).to === "home");
  ok("G-14 profile load error: protected view shows error, not content", gd({ profileState: "error", profile: null, view: "my-profile" }).action === "error");
  ok("G-15 profile load error on terms still readable", gd({ profileState: "error", profile: null, view: "terms" }).action === "allow");
  ok("G-16 profile loading: wait", gd({ profileState: "loading", profile: null, view: "vocabulary" }).action === "wait");

  // ---------- header and guest ----------
  let t = await boot({ hash: "#home" });
  ok("H-01 header has exactly six navigation items", navLabels(t.doc).length === 6, JSON.stringify(navLabels(t.doc)));
  ok("H-02 header labels in required order",
    JSON.stringify(navLabels(t.doc)) === JSON.stringify(["IT語彙", "ITポッドキャスト", "IT資料", "日本のIT文化", "ITゲーム", "ランキング"]), JSON.stringify(navLabels(t.doc)));
  const soon = [...t.doc.querySelectorAll("nav.menu > button.navbtn")].filter(b => /Coming Soon/.test(b.textContent) && MODULE_LABELS.some(m => b.textContent.indexOf(m) === 0)).length;
  ok("H-03 V0.3.3.2: no Coming Soon badge in header (UI-004)", soon === 0, "soon=" + soon);
  ok("H-04 Support Us kept in header", !!byText(t.doc, "header .support-btn", "Support Us"));
  ok("H-05 guest sees ログイン and Đăng ký", !!byText(t.doc, "header", "ログイン") && !!byText(t.doc, "header", "Đăng ký"));
  ok("H-06 guest has no account dropdown", !t.doc.querySelector(".account-menu"));
  ok("H-07 Admin Portal is not a top-level header button", !byText(t.doc, "nav.menu > button", "Quản trị"));
  ok("H-08 guest made no profile, favourite or progress request",
    t.mock.calls.every(c => c.table !== "profiles" && c.table !== "user_favorites" && c.table !== "user_learning_progress"), JSON.stringify(t.mock.calls.slice(0, 3)));
  t.dispose();

  // ---------- incomplete account routing and onboarding ----------
  t = await boot({ hash: "#vocabulary", session: SESSION, profile: INCOMPLETE });
  ok("P-01 incomplete account on #vocabulary is redirected to Profile Setup", t.w.location.hash === "#profile-setup", t.w.location.hash);
  ok("P-02 Profile Setup form is shown", !!byText(t.doc, "h2", "Thiết lập hồ sơ"));
  ok("P-03 nickname not auto-filled from email", t.doc.querySelector("form.account-card input[type=text]").value === "");
  ok("P-04 24 avatars offered", t.doc.querySelectorAll(".avatar-choice").length === 24);
  let form = t.doc.querySelector("form.account-card");
  clickEl(form.querySelector("button[type=submit]")); await tick();
  ok("P-05 empty nickname and no avatar show validation message", /Vui lòng nhập biệt danh/.test(t.doc.querySelector(".notice").textContent));
  setInput(t.w, form.querySelector("input[type=text]"), "A");
  clickEl(form.querySelector("button[type=submit]")); await tick();
  ok("P-06 1-character nickname rejected", /từ 2 đến 30/.test(t.doc.querySelector(".notice").textContent));
  setInput(t.w, form.querySelector("input[type=text]"), "  Tên   Mới ");
  clickEl(form.querySelector("button[type=submit]")); await tick();
  ok("P-07 nickname without avatar rejected", /chọn một avatar/.test(t.doc.querySelector(".notice").textContent));
  clickEl(t.doc.querySelectorAll(".avatar-choice")[3]); await tick();
  ok("P-08 selected avatar shows aria-pressed and tick", t.doc.querySelectorAll(".avatar-choice")[3].getAttribute("aria-pressed") === "true" && !!t.doc.querySelector(".avatar-choice .tick"));
  clickEl(form.querySelector("button[type=submit]")); await tick(90);
  const rpc = t.mock.calls.find(c => c.rpc === "save_profile");
  ok("P-09 save calls save_profile RPC with trimmed nickname and avatar", rpc && rpc.args.p_nickname === "Tên Mới" && rpc.args.p_avatar_id === "AV004", JSON.stringify(rpc));
  ok("P-10 after saving, app goes to Home", t.w.location.hash === "#home", t.w.location.hash);
  ok("P-11 after saving, header shows account dropdown", !!t.doc.querySelector(".account-menu"));
  t.dispose();

  // ---------- complete member: dropdown, guard, sync ----------
  t = await boot({ hash: "#home", session: SESSION, profile: COMPLETE, favorites: [{ user_id: UID, vocabulary_id: WORDS[0].dbId }],
    progress: [{ user_id: UID, vocabulary_id: WORDS[1].dbId, status: "LEARNED" }] });
  ok("M-01 complete member: no Login/Register buttons", !byText(t.doc, "header", "ログイン") && !byText(t.doc, "header", "Đăng ký"));
  clickEl(t.doc.querySelector(".avatar-btn")); await tick();
  const items = [...t.doc.querySelectorAll(".account-dropdown [role=menuitem]")].map(b => b.textContent.trim());
  ok("M-02 member dropdown: My Profile, My Learning, Logout (no admin)",
    JSON.stringify(items) === JSON.stringify(["Hồ sơ của tôi", "Học tập của tôi", "Đăng xuất"]), JSON.stringify(items));
  ok("M-03 dropdown uses menu role and closes on Escape", !!t.doc.querySelector(".account-dropdown[role=menu]"));
  t.w.document.dispatchEvent(new t.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick();
  ok("M-04 Escape closes the dropdown", !t.doc.querySelector(".account-dropdown"));
  // Favourites and progress come from the server, mapped to word codes.
  const sync = t.mock.calls.filter(c => c.table === "user_favorites" && c.op === "select");
  ok("M-05 favourites loaded from user_favorites for this user only", sync.length >= 1 && sync[0].eqs.some(([c, v]) => c === "user_id" && v === UID));
  const progSel = t.mock.calls.filter(c => c.table === "user_learning_progress" && c.op === "select");
  ok("M-06 progress loaded from user_learning_progress for this user only", progSel.length >= 1 && progSel[0].eqs.some(([c, v]) => c === "user_id" && v === UID));
  // Go to vocabulary and toggle favourite on IT-0002 (not yet saved).
  t.w.location.hash = "#vocabulary"; await tick(150);
  const favBtns = [...t.doc.querySelectorAll("button")].filter(b => /Lưu$|Đã lưu/.test(b.textContent));
  ok("M-07 vocabulary list renders word cards with favourite buttons", favBtns.length >= 1, "buttons=" + favBtns.length);
  const beforeInsert = t.mock.calls.filter(c => c.table === "user_favorites" && c.op === "insert").length;
  const target = [...t.doc.querySelectorAll(".word-card, .card, article, li")].find(e => /データベース/.test(e.textContent) && e.querySelector("button"));
  const lightBtn = target ? [...target.querySelectorAll("button")].find(b => /Lưu/.test(b.textContent)) : null;
  if (lightBtn) { clickEl(lightBtn); await tick(90); }
  const inserted = t.mock.calls.filter(c => c.table === "user_favorites" && c.op === "insert").length - beforeInsert;
  ok("M-08 saving a favourite writes a row for the signed-in user with the word UUID",
    inserted === 1 && t.mock.calls.filter(c => c.table === "user_favorites" && c.op === "insert").slice(-1)[0].payload.user_id === UID,
    "inserted=" + inserted + " target=" + !!target);
  ok("M-09 favourite is stored server-side, not in guest LocalStorage",
    t.w.localStorage.getItem("itbridge.favorites.v1") === null || JSON.parse(t.w.localStorage.getItem("itbridge.favorites.v1")).indexOf("IT-0002") === -1);
  t.dispose();

  // Guest and member storage stay separate: guest data is not merged into the account.
  t = await boot({ hash: "#vocabulary", session: null, profile: null, storage: { "itbridge.favorites.v1": ["IT-0003"] } });
  ok("S-01 guest favourites are read from LocalStorage", JSON.parse(t.w.localStorage.getItem("itbridge.favorites.v1") || "[]").indexOf("IT-0003") !== -1);
  ok("S-02 guest session makes no account calls at all", t.mock.calls.filter(c => c.table && c.table !== "vocabularies" && c.table !== "categories" && c.table !== "avatars").length === 0,
    JSON.stringify(t.mock.calls.filter(c => c.table).map(c => c.table)));
  t.dispose();

  // ---------- direct URL bypass ----------
  t = await boot({ hash: "#my-learning", session: null, profile: null });
  ok("B-01 guest typing #my-learning is sent to login", t.w.location.hash === "#login", t.w.location.hash);
  t.dispose();
  t = await boot({ hash: "#my-profile", session: SESSION, profile: INCOMPLETE });
  ok("B-02 incomplete member typing #my-profile is sent to profile-setup", t.w.location.hash === "#profile-setup", t.w.location.hash);
  t.dispose();
  t = await boot({ hash: "#admin", session: SESSION, profile: COMPLETE });
  ok("B-03 USER opening #admin is refused (AccessDenied, no editor)", !t.doc.querySelector("table") && /không có quyền|Quyền/i.test(t.doc.querySelector("main").textContent), t.doc.querySelector("main").textContent.slice(0, 120));
  t.dispose();
  t = await boot({ hash: "#admin", session: SESSION, profile: ADMIN });
  clickEl(t.doc.querySelector(".avatar-btn")); await tick();
  ok("B-04 ADMIN dropdown shows Cổng quản trị", !!byText(t.doc, ".account-dropdown", "Cổng quản trị"));
  t.dispose();
  t = await boot({ hash: "#home", session: SESSION, profile: null, profileFail: true });
  t.w.location.hash = "#my-profile"; await tick(120);
  ok("B-05 profile load failure shows error, not profile content", !!t.doc.querySelector("main").textContent.match(/Không tải được hồ sơ/) && !byText(t.doc, "h2", "Hồ sơ của tôi"));
  t.dispose();

  // ---------- My Profile and My Learning ----------
  t = await boot({ hash: "#my-profile", session: SESSION, profile: COMPLETE,
    progress: [{ user_id: UID, vocabulary_id: WORDS[0].dbId, status: "LEARNING" }] });
  ok("MP-01 My Profile shows nickname and private email", t.doc.querySelector(".profile-nick").textContent === "Tên Thử" && /member@example\.test/.test(t.doc.querySelector("main").textContent));
  ok("MP-02 My Profile shows member ID and join date", /Mã thành viên/.test(t.doc.querySelector("main").textContent) && /Ngày tham gia/.test(t.doc.querySelector("main").textContent));
  ok("MP-03 rank section states no ranking data is available", /Chưa có dữ liệu/.test(t.doc.querySelector("main").textContent));
  const resetBtn = byText(t.doc, "button", "Gửi email đổi mật khẩu");
  clickEl(resetBtn); await tick();
  ok("MP-04 password change sends reset email to the signed-in address", t.mock.calls.some(c => c.auth === "reset" && c.email === "member@example.test"));
  const nickInput = t.doc.querySelector("form.account-card input[type=text]");
  setInput(t.w, nickInput, "Tên Đổi"); clickEl(byText(t.doc, "button", "Lưu biệt danh")); await tick(80);
  ok("MP-05 nickname edit saves through save_profile", t.mock.calls.some(c => c.rpc === "save_profile" && c.args.p_nickname === "Tên Đổi"));
  t.dispose();

  t = await boot({ hash: "#my-learning", session: SESSION, profile: COMPLETE,
    progress: [{ user_id: UID, vocabulary_id: WORDS[1].dbId, status: "LEARNED" }] });
  await tick(60);
  ok("ML-01 My Learning lists learned words with counts", /Đã thuộc \(1\)/.test(t.doc.querySelector("main").textContent), t.doc.querySelector("main").textContent.slice(0, 200));
  t.dispose();

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.stack || e.message); process.exit(1); });
