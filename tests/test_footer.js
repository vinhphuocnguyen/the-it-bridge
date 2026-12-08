// V0.3.3 — Footer, brand logo, legal pages, centralised config (jsdom + mock client).
// Checks what the browser code does. Does NOT prove the links resolve on the internet (needs a manual check).
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { JSDOM } = require("jsdom"); const fs = require("fs"); const vm = require("vm");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0; const results = [];
const ok = (n, c, d) => { c ? pass++ : fail++; results.push((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + (d || ""))); };
const tick = () => new Promise(r => setTimeout(r, 60));

function mockSupabase(session, role) {
  const chain = (data, single) => {
    const c = { select(){return c}, is(){return c}, eq(){return c}, order(){return c}, or(){return c}, range(){return c}, in(){return c}, not(){return c}, ilike(){return c},
      maybeSingle(){ return Object.assign(c, { _single: true }); },
      then(res, rej) { const d = c._single ? (session ? { role } : null) : data; return Promise.resolve({ data: d, error: null, count: Array.isArray(data) ? data.length : 0 }).then(res, rej); } };
    return c;
  };
  return { createClient() { return {
    from(table) { if (table === "profiles") return chain(session ? [{ role }] : []); return chain([]); },
    auth: { getSession: async () => ({ data: { session } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }), signOut: async () => ({}) },
    rpc: async () => ({ data: null, error: null }) }; } };
}

async function render({ hash = "#home", configured = true, session = null, role = "USER", siteOverride = "" } = {}) {
  const cfg = configured ? `window.ITB_CONFIG = { SUPABASE_URL: "https://dev.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" };`
    : `window.ITB_CONFIG = { SUPABASE_URL: "https://YOUR-DEV-PROJECT.supabase.co", SUPABASE_PUBLISHABLE_KEY: "YOUR_PUBLISHABLE_KEY" };`;
  const dom = new JSDOM(`<!DOCTYPE html><html><body><div id="root"></div></body></html>`, { url: "https://example.test/" + hash, runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window; w.scrollTo = () => {};
  w.eval(fs.readFileSync(path.join(__dirname, "node_modules/react/umd/react.production.min.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(__dirname, "node_modules/react-dom/umd/react-dom.production.min.js"), "utf8"));
  w.supabase = mockSupabase(session, role);
  w.eval(cfg);
  for (const f of ["public/js/utils.js", "public/js/api.js", "public/js/site-config.js", "public/js/legal.js", "public/js/account.js"]) w.eval(read(f));
  if (siteOverride) w.eval(siteOverride);
  w.eval(read("public/js/app.js"));
  await new Promise(r => setTimeout(r, 80));
  return w;
}
const footerHTML = w => w.document.querySelector("footer.site-footer") ? w.document.querySelector("footer.site-footer").outerHTML : "";
const socialLinks = w => [...w.document.querySelectorAll("footer.site-footer .social-link")];

(async () => {
  // ---------- Static: configuration and content ----------
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(read("public/js/site-config.js"), ctx);
  vm.runInContext(read("public/js/legal.js"), ctx);
  const S = ctx.window.ITB_SITE, L = ctx.window.ITB_LEGAL;
  const fb = S.social.find(c => c.id === "facebook"), tt = S.social.find(c => c.id === "tiktok");
  ok("F-01 Facebook URL is the confirmed profile URL", fb && fb.url === "https://www.facebook.com/profile.php?id=61596681526261" && fb.enabled === true);
  ok("F-02 TikTok URL is the confirmed handle URL", tt && tt.url === "https://www.tiktok.com/@the.it.bridge" && tt.enabled === true);
  const yt = S.social.find(c => c.id === "youtube");
  ok("F-03 YouTube is configured but hidden (no URL, disabled)", yt && yt.url === "" && yt.enabled === false);
  ok("F-04 Contact Us is configured but hidden (no URL, disabled)", S.contact.url === "" && S.contact.enabled === false);
  ok("F-05 every non-empty social/contact URL is https", [...S.social, S.contact].filter(c => c.url).every(c => /^https:\/\//.test(c.url)));
  const appSrc = read("public/js/app.js"), htmlSrc = read("public/index.html"), cssSrc = read("public/css/styles.css");
  ok("F-06 social URLs are centralised (not hardcoded in app/html/css)", !/facebook\.com|tiktok\.com|youtube\.com/.test(appSrc + htmlSrc + cssSrc));
  const legalText = JSON.stringify(L);
  ok("F-07 no unverified company data (tax code, address, phone, company name) in config or legal text",
    !/Mã số thuế|\bMST\b|trụ sở|Công ty|Công Ty|\b0\d{9}\b|\+84/i.test(legalText + JSON.stringify(S))&&!/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(legalText),
    (legalText + JSON.stringify(S)).match(/Mã số thuế|\bMST\b|trụ sở|Công ty|\b0\d{9}\b|\+84/i));
  ok("F-08 privacy policy covers account data, learning progress, localStorage and future ranking consent",
    /email/.test(L.privacy.sections.map(s => s.p.join(" ")).join(" ")) && /localStorage/.test(legalText) && /tiến độ học/i.test(legalText) && /đồng ý riêng/.test(legalText),
    "missing topic");
  ok("F-09 privacy states public ranking is not implemented and needs separate opt-in", /Hiện tại chưa có bảng xếp hạng công khai/.test(legalText) && /đồng ý riêng/.test(legalText) && S.legal.publicRankingEnabled === false);
  ok("F-10 legal review flag defaults to false (draft banner shown)", S.legal.reviewed === false);
  ok("F-11 copyright year is computed at runtime (no hardcoded year in source)", !/©\s*20\d\d/.test(appSrc + htmlSrc));
  ok("F-12 external links use target _blank + rel noopener noreferrer in the component",
    /target: "_blank", rel: "noopener noreferrer"/.test(appSrc));
  ok("F-13 brand logo path is a relative static asset", S.brand.logo === "assets/brand/logo.webp");
  const pal = ["#0284C7", "#E0F2FE", "#F4A6B7", "#FFF1F4", "#FAF9F6", "#FFFFFF", "#172B4D", "#64748B", "#E2E8F0", "#D4AF37"]; // V0.3.3.2 Japanese Light tokens
  ok("F-14 V0.3.3.2 light palette tokens present in CSS", pal.every(c => new RegExp(c, "i").test(cssSrc)));
  ok("F-15 responsive: single column by default, two columns from 768px", /\.foot-grid\{[^}]*grid-template-columns:1fr/.test(cssSrc) && /@media \(min-width:768px\)\{[^}]*foot-grid\{grid-template-columns:1\.1fr 1fr/.test(cssSrc.replace(/\n/g, "")));

  // ---------- Rendered: footer on every page, for guest / user / admin ----------
  const routes = ["#home", "#vocabulary", "#login", "#signup", "#forgot", "#reset", "#terms", "#privacy", "#admin"];
  const variants = [
    { who: "guest", session: null, role: "USER" },
    { who: "user", session: { user: { id: "u1", email: "u@x.test" } }, role: "USER" },
    { who: "admin", session: { user: { id: "a1", email: "a@x.test" } }, role: "ADMIN" }
  ];
  const seen = {};
  for (const v of variants) {
    for (const r of routes) {
      const w = await render({ hash: r, session: v.session, role: v.role }); await tick();
      const count = w.document.querySelectorAll("footer.site-footer").length;
      ok(`F-16 footer present on ${r} for ${v.who}`, count === 1, "count=" + count);
      seen[v.who + r] = footerHTML(w);
    }
  }
  const same = routes.every(r => seen["guest" + r] === seen["user" + r] && seen["user" + r] === seen["admin" + r]);
  ok("F-17 footer markup is identical for guest, user and admin on every route", same);

  let w = await render({ hash: "#home" }); await tick();
  const links = socialLinks(w);
  ok("F-18 exactly two social links visible (Facebook, TikTok)", links.length === 2, links.length);
  ok("F-19 Facebook link href and new-tab attributes correct",
    links[0] && links[0].href === fb.url && links[0].target === "_blank" && links[0].rel === "noopener noreferrer", links[0] && links[0].outerHTML);
  ok("F-20 TikTok link href and new-tab attributes correct",
    links[1] && links[1].href === tt.url && links[1].target === "_blank" && links[1].rel === "noopener noreferrer", links[1] && links[1].outerHTML);
  ok("F-21 social links have accessible names and an icon", links.every(a => /mở trang mới/.test(a.getAttribute("aria-label")) && a.querySelector("svg path")));
  const ftxt = w.document.querySelector("footer.site-footer").textContent;
  ok("F-22 YouTube and Contact Us are NOT shown while unconfigured", !/YouTube/.test(ftxt) && !/Contact Us/.test(ftxt));
  ok("F-23 footer shows brand slogan, description, community message",
    /Speak IT\. Work Smart\./.test(ftxt) && /Nền tảng học tiếng Nhật chuyên ngành IT\./.test(ftxt) && /Học tập – Chia sẻ – Kết nối cộng đồng\./.test(ftxt));
  ok("F-24 copyright shows the current year automatically",
    ftxt.includes("© " + new Date().getFullYear() + " THE IT BRIDGE. All rights reserved."), ftxt.match(/©[^.]*\./));
  const img = w.document.querySelector("footer.site-footer img.brand-img");
  ok("F-25 footer logo uses the static asset with lazy loading and alt text",
    img && img.getAttribute("src") === "assets/brand/logo.webp" && img.getAttribute("loading") === "lazy" && img.alt.length > 0);
  img.dispatchEvent(new w.Event("error"));
  await tick();
  ok("F-26 missing logo file falls back to text, footer still renders",
    w.document.querySelector("footer.site-footer .logo-fallback") && w.document.querySelector("footer.site-footer").textContent.includes("Support Us"));

  // Support Us from footer reuses the existing modal
  w = await render({ hash: "#home" }); await tick();
  w.document.querySelector("footer.site-footer .support-cta").click(); await tick();
  ok("F-27 footer Support Us opens the existing modal (AC-020)", !!w.document.querySelector(".modal") && /Support THE IT BRIDGE/.test(w.document.querySelector(".modal").textContent));
  w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })); await tick();
  ok("F-28 Support Us modal closes with Escape", !w.document.querySelector(".modal-overlay"));

  // Legal navigation from the footer
  w = await render({ hash: "#home" }); await tick();
  const legalBtn = txt => [...w.document.querySelectorAll("footer.site-footer .legal-list button")].find(b => b.textContent === txt);
  legalBtn("Điều khoản sử dụng").click(); await tick();
  ok("F-29 footer Terms link opens Terms of Service page", /terms/.test(w.location.hash) && /Điều khoản sử dụng/.test(w.document.querySelector("main").textContent));
  ok("F-30 footer still present on Terms page", w.document.querySelectorAll("footer.site-footer").length === 1);
  ok("F-31 draft banner shown while legal review is pending", !!w.document.querySelector(".notice.warn") && /chưa được rà soát pháp lý/.test(w.document.querySelector("main").textContent));
  legalBtn("Chính sách bảo mật").click(); await tick();
  ok("F-32 footer Privacy link opens Privacy Policy page", /privacy/.test(w.location.hash) && /Chính sách bảo mật/.test(w.document.querySelector("main .legal").textContent));
  ok("F-33 privacy page renders all sections", w.document.querySelectorAll(".legal-sec").length === L.privacy.sections.length);

  // Config-driven visibility: enabling YouTube with a valid URL shows it; invalid URL stays hidden
  const override = `window.ITB_SITE.social[2].enabled = true; window.ITB_SITE.social[2].url = "https://www.youtube.com/@the-it-bridge-test";
    window.ITB_SITE.contact.enabled = true; window.ITB_SITE.contact.url = "http://insecure.example";`;
  w = await render({ hash: "#home", siteOverride: override }); await tick();
  const txt2 = w.document.querySelector("footer.site-footer").textContent;
  ok("F-34 enabling YouTube in config shows it (no code change)", /YouTube/.test(txt2) && [...socialLinks(w)].length === 3);
  ok("F-35 non-https Contact URL stays hidden even if enabled", !/Contact Us/.test(txt2));

  // Unconfigured app still shows footer (footer is independent of backend)
  w = await render({ hash: "#home", configured: false }); await tick();
  ok("F-36 footer renders when Supabase is not configured", w.document.querySelectorAll("footer.site-footer").length === 1);

  // Responsive: layout verified by CSS only here; real viewport check is manual (TC-FT-M01..M03)
  ok("F-37 brand logo keeps aspect ratio (height set, width auto, no fixed width)", /\.brand-img\{[^}]*height:44px;width:auto/.test(cssSrc.replace(/\n/g, "")) && !/\.brand-img\{[^}]*width:\d+px/.test(cssSrc));

  results.forEach(r => console.log(r));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.stack || e.message); process.exit(1); });
