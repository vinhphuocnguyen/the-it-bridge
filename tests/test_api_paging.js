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
  win.rpcCalls = [];
  win.rpcOverride = null;
  const rpc = async (name, args) => { win.rpcCalls.push({ name, args }); return { data: win.rpcOverride || { total: 1, total_pages: 1, page: 1, codes: ["IT-0001"] }, error: null }; };
  win.window.supabase = { createClient: () => ({ from: builder, rpc }) };
  vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js/utils.js"), "utf8"), win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js/api.js"), "utf8"), win);
  return win;
}
const opsOf = (rec, name) => rec.ops.filter(o => o[0] === name).map(o => o.slice(1));

(async () => {
  let w = makeWindow(true); let API = w.window.ITB_API;
  await API.fetchVocabularyPage({ search: "Báo cáo", category: "dev", jlpt: "N4", include: ["IT-0001", "IT-0002"], exclude: null, page: 2, pageSize: 20 });
  let rpc = w.rpcCalls[w.rpcCalls.length - 1];
  ok("paging runs in the vocabulary_page RPC", rpc.name === "vocabulary_page", rpc.name);
  ok("raw search text is sent (folding happens on the server)", rpc.args.p_search === "Báo cáo", JSON.stringify(rpc.args));
  ok("category and JLPT are sent as filters", rpc.args.p_category === "dev" && rpc.args.p_jlpt === "N4", JSON.stringify(rpc.args));
  ok("favourite/status include list is sent to the RPC", JSON.stringify(rpc.args.p_include) === JSON.stringify(["IT-0001", "IT-0002"]));
  ok("page and page size are sent", rpc.args.p_page === 2 && rpc.args.p_page_size === 20);
  let rec = w.calls[w.calls.length - 1];
  ok("children are fetched from vocabularies only for the returned codes", rec.table === "vocabularies" && JSON.stringify(opsOf(rec, "in")[0]) === JSON.stringify(["code", ["IT-0001"]]), JSON.stringify(opsOf(rec, "in")));
  ok("children query keeps published and soft-delete filters", opsOf(rec, "eq").some(a => a[0] === "is_published" && a[1] === true) && opsOf(rec, "is").some(a => a[0] === "deleted_at"));
  ok("no client-side range paging of the table", !opsOf(rec, "range").length);

  await API.fetchVocabularyPage({ search: "a%b_c*d,e(f)", category: "all", include: null, exclude: ["IT-0001"], page: 1, pageSize: 20 });
  rpc = w.rpcCalls[w.rpcCalls.length - 1];
  ok("wildcards and separators are passed to the server unchanged for escaping", rpc.args.p_search === "a%b_c*d,e(f)", rpc.args.p_search);
  ok("category 'all' sends no category filter", rpc.args.p_category === null);
  ok("status 'new' sends exclude list", JSON.stringify(rpc.args.p_exclude) === JSON.stringify(["IT-0001"]));
  await API.fetchVocabularyPage({ search: "", category: "all", include: null, exclude: null, page: 1, pageSize: 20 });
  rpc = w.rpcCalls[w.rpcCalls.length - 1];
  ok("empty search sends no search text", rpc.args.p_search === null);

  // An empty include list is a real filter (no favourites or progress): the server returns zero rows.
  const before = w.rpcCalls.length;
  w.rpcOverride = { total: 0, total_pages: 1, page: 1, codes: [] };
  const empty = await API.fetchVocabularyPage({ search: "", include: [], page: 1, pageSize: 20 });
  ok("empty include list calls the RPC and returns zero rows", w.rpcCalls.length === before + 1 && empty.total === 0 && empty.rows.length === 0);

  // Out-of-range page: the server clamps and returns the page actually shown.
  w.rpcOverride = { total: 14, total_pages: 1, page: 1, codes: ["IT-0001"] };
  const clamped = await API.fetchVocabularyPage({ search: "", page: 9, pageSize: 20 });
  ok("out-of-range page reports the clamped page", clamped.page === 1 && clamped.totalPages === 1, JSON.stringify({ p: clamped.page, t: clamped.totalPages }));
  w.rpcOverride = null;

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
