// V0.3.4.1 security and correctness of the read functions (migration 0006), run as the anon role.
// Needs a database built from migrations 0001..0006 (see docs/release/DEPLOYMENT_AND_ROLLBACK_V0.3.4.1.md, "Test databases").
// Set ITB_TEST_DB_URL, e.g. postgres://postgres:...@127.0.0.1:5434/itb_embed. Everything runs inside a
// transaction that is rolled back, so no data is changed. Without the variable the tests are NOT TESTED.
const { Client } = require("pg");
let pass = 0, fail = 0, nt = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
const notTested = (n, why) => { nt++; console.log("NOT TESTED", n, "-", why); };

(async () => {
  const url = process.env.ITB_TEST_DB_URL;
  if (!url) { notTested("v0.3.4.1 read functions (anon, draft/deleted, counts, clamp)", "set ITB_TEST_DB_URL"); console.log(`\n${pass} passed, ${fail} failed, ${nt} not tested`); return; }
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    await db.query("begin");
    // Admin-side baseline, before anon sees anything.
    const pubCount = (await db.query("select count(*)::int c from vocabularies where is_published and deleted_at is null")).rows[0].c;
    // One published word becomes a draft and one is soft-deleted, inside this transaction only.
    await db.query("update vocabularies set is_published = false where code = 'IT-0001'");
    await db.query("update vocabularies set deleted_at = now() where code = 'IT-0002'");
    const expected = pubCount - 2;
    await db.query("set local role anon");

    const page = (await db.query("select public.vocabulary_page(null,null,null,null,null,1,20) p")).rows[0].p;
    ok("anon: total counts published, non-deleted rows only", page.total === expected, JSON.stringify({ total: page.total, expected }));
    ok("anon: draft word IT-0001 is never returned", !page.codes.includes("IT-0001"));
    ok("anon: soft-deleted word IT-0002 is never returned", !page.codes.includes("IT-0002"));
    ok("anon: a page holds at most 20 codes", page.codes.length <= 20, String(page.codes.length));

    const s = (await db.query("select public.vocabulary_stats(null,null) s")).rows[0].s;
    ok("anon: stats total equals the published count", s.total === expected, JSON.stringify(s));

    const far = (await db.query("select public.vocabulary_page(null,null,null,null,null,999,20) p")).rows[0].p;
    ok("anon: out-of-range page clamps to the last page", far.page === far.total_pages && far.codes.length > 0 || expected === 0, JSON.stringify({ page: far.page, pages: far.total_pages }));

    const wild = (await db.query("select public.vocabulary_page('%',null,null,null,null,1,20) p")).rows[0].p;
    ok("anon: a literal % in search matches nothing (escaped)", wild.total === 0, String(wild.total));
    const under = (await db.query("select public.vocabulary_page('_',null,null,null,null,1,20) p")).rows[0].p;
    ok("anon: a literal _ in search matches nothing (escaped)", under.total === 0, String(under.total));

    const none = (await db.query("select public.vocabulary_page(null,null,null,'{}',null,1,20) p")).rows[0].p;
    ok("anon: empty include list (no favourites) returns zero rows", none.total === 0 && none.codes.length === 0);

    const jl = (await db.query("select public.vocabulary_page(null,null,'N9',null,null,1,20) p")).rows[0].p;
    ok("anon: unknown JLPT value returns zero rows, no error", jl.total === 0);

    await db.query("reset role");
    const drafts = (await db.query("select count(*)::int c from vocabularies where code in ('IT-0001','IT-0002') and is_published and deleted_at is null")).rows[0].c;
    ok("drafts and deletions were only test state (still inside the open transaction)", drafts === 0);
  } catch (e) {
    ok("read functions executed without error", false, e.message);
  } finally {
    await db.query("rollback");
    await db.end();
  }
  console.log(`\n${pass} passed, ${fail} failed, ${nt} not tested`);
  if (fail) process.exit(1);
})();
