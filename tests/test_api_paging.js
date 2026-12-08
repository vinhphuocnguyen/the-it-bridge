// V0.3.2 item 4: the paged vocabulary query is built correctly. Uses a recording mock of the Supabase
// query builder, so it checks WHAT is requested, not what the server returns (that needs a real project).
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const fs = require("fs"); const vm = require("vm");
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };

function makeWindow(configured) {
  const calls = [];
  const builder = (table) => {
    const rec = { table, ops: [] };
    const c = new Proxy({}, { get(_, name) {
      if (name === "then") return (res, rej) => Promise.resolve({ data: [], count: 3, error: null }).then(res, rej);
      return (...args) => { rec.ops.push([name, ...args]); return c; };
    } });
    calls.push(rec); return c;
  };
  const win = { window: {}, calls };
  win.window.ITB_CONFIG = configured
    ? { SUPABASE_URL: "https://dev.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" }
    : { SUPABASE_URL: "https://YOUR-DEV-PROJECT.supabase.co", SUPABASE_PUBLISHABLE_KEY: "YOUR_PUBLISHABLE_KEY" };
  win.window.supabase = { createClient: () => ({ from: builder, rpc: async () => ({ data: null, error: null }) }) };
  vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js/utils.js"), "utf8"), win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js/api.js"), "utf8"), win);
  return win;
}
const opsOf = (rec, name) => rec.ops.filter(o => o[0] === name).map(o => o.slice(1));

(async () => {
  let w = makeWindow(true); let API = w.window.ITB_API;
  await API.fetchVocabularyPage({ search: "Báo cáo", category: "dev", include: ["IT-0001", "IT-0002"], exclude: null, page: 2, pageSize: 20 });
  let rec = w.calls[w.calls.length - 1];
  ok("reads vocabularies table", rec.table === "vocabularies");
  ok("requests exact count", opsOf(rec, "select")[0][1] && opsOf(rec, "select")[0][1].count === "exact");
  ok("only published rows", JSON.stringify(opsOf(rec, "eq").find(a => a[0] === "is_published")) === JSON.stringify(["is_published", true]));
  ok("excludes soft-deleted rows", JSON.stringify(opsOf(rec, "is")[0]) === JSON.stringify(["deleted_at", null]));
  ok("search uses folded text on search_text", JSON.stringify(opsOf(rec, "ilike")[0]) === JSON.stringify(["search_text", "%bao cao%"]), JSON.stringify(opsOf(rec, "ilike")));
  ok("category filter applied", JSON.stringify(opsOf(rec, "eq").find(a => a[0] === "category_id")) === JSON.stringify(["category_id", "dev"]));
  ok("favourite/status include list sent as code filter", JSON.stringify(opsOf(rec, "in")[0]) === JSON.stringify(["code", ["IT-0001", "IT-0002"]]));
  ok("page 2 with size 20 -> range(20, 39)", JSON.stringify(opsOf(rec, "range")[0]) === JSON.stringify([20, 39]));
  ok("stable order by code", JSON.stringify(opsOf(rec, "order")[0]) === JSON.stringify(["code", { ascending: true }]));

  await API.fetchVocabularyPage({ search: "a%b_c*d,e(f)", category: "all", include: null, exclude: ["IT-0001"], page: 1, pageSize: 20 });
  rec = w.calls[w.calls.length - 1];
  ok("wildcard and PostgREST separators are stripped from search", JSON.stringify(opsOf(rec, "ilike")[0][1]) === JSON.stringify("%a b c d e f%"), JSON.stringify(opsOf(rec, "ilike")));
  ok("category 'all' adds no category filter", !opsOf(rec, "eq").some(a => a[0] === "category_id"));
  ok("status 'new' sends exclude list as NOT IN", JSON.stringify(opsOf(rec, "not")[0]) === JSON.stringify(["code", "in", "(IT-0001)"]), JSON.stringify(opsOf(rec, "not")));
  await API.fetchVocabularyPage({ search: "", category: "all", include: null, exclude: null, page: 1, pageSize: 20 });
  rec = w.calls[w.calls.length - 1];
  ok("no search -> no ilike", !opsOf(rec, "ilike").length);

  const before = w.calls.length;
  const empty = await API.fetchVocabularyPage({ search: "", include: [], page: 1, pageSize: 20 });
  ok("empty include list short-circuits (no request)", w.calls.length === before && empty.total === 0);

  let rejected = null;
  w = makeWindow(false); API = w.window.ITB_API;
  try { await API.fetchVocabularyPage({ page: 1, pageSize: 20 }); } catch (e) { rejected = e; }
  ok("missing config rejects the promise (no synchronous throw)", !!rejected && rejected.code === "NOT_CONFIGURED", rejected && rejected.code);

  // Admin search uses the same folded column
  w = makeWindow(true); API = w.window.ITB_API;
  await API.fetchAllWordsForAdmin("Tắc Nghẽn", 1, 20);
  rec = w.calls[w.calls.length - 1];
  ok("admin search uses folded search_text too", JSON.stringify(opsOf(rec, "ilike")[0]) === JSON.stringify(["search_text", "%tac nghen%"]));

  // Publish toggle goes through the RPC, not a table UPDATE
  let rpcName = null;
  const w2 = makeWindow(true);
  w2.window.supabase.createClient = () => ({ from: () => { throw new Error("table write attempted"); }, rpc: async (n) => { rpcName = n; return { data: null, error: null }; } });
  vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js/api.js"), "utf8"), w2); // re-run api.js against the new client
  await w2.window.ITB_API.setPublished("uuid-1", true);
  ok("publish toggle uses admin_set_published RPC", rpcName === "admin_set_published", rpcName);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.message); process.exit(1); });
