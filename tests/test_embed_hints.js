// V0.3.3.3 — PGRST201 regression. The vocabulary select embeds related_words, which has TWO foreign keys to
// vocabularies. Every embed must name its FK explicitly. Three layers:
//   1. static:  api.js query text uses the explicit hints (offline, always runs)
//   2. catalog: the FK names and counts on PGlite with migrations 0001..0004 + seed 0002 (offline, always runs)
//   3. live:    the same select sent to a real PostgREST at ITB_REST_URL (optional; NOT TESTED if unset)
// Live checks never run against Production or with secret keys. Use a local PostgREST or DEV with the anon key only.
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
let pass = 0, fail = 0, notTested = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
const nt = (n, why) => { notTested++; console.log("NOT TESTED", n, "-", why); };

// Extract WORD_SELECT from api.js exactly as the browser code defines it.
function wordSelect() {
  const src = fs.readFileSync(path.join(ROOT, "public/js/api.js"), "utf8");
  const start = src.indexOf("var WORD_SELECT");
  if (start < 0) return null;
  const end = src.indexOf(";", src.indexOf('"target:vocabularies', start)) + 1;
  return eval(src.slice(start + "var WORD_SELECT = ".length, end - 1));
}

(async () => {
  // ---- 1. static
  const sel = wordSelect();
  ok("static: WORD_SELECT found in api.js", typeof sel === "string" && sel.length > 0);
  ok("static: outgoing related_words embed names related_words_vocabulary_id_fkey",
     /related_words!related_words_vocabulary_id_fkey\(/.test(sel), sel);
  ok("static: no bare related_words(...) embed without a hint", !/(^|[^!\w])related_words\(/.test(sel), sel);
  ok("static: target embed names related_words_target_vocabulary_id_fkey",
     /target:vocabularies!related_words_target_vocabulary_id_fkey\(code\)/.test(sel));

  // ---- 2. catalog on PGlite
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql", "0004_v0331_membership.sql"])
    await db.exec(fs.readFileSync(M + f, "utf8"));
  const fkNames = (await db.query(`select conname from pg_constraint where contype='f' and conrelid='public.related_words'::regclass and confrelid='public.vocabularies'::regclass order by conname`)).rows.map(r => r.conname);
  ok("catalog: related_words has exactly the two FKs to vocabularies", JSON.stringify(fkNames) === JSON.stringify(["related_words_target_vocabulary_id_fkey", "related_words_vocabulary_id_fkey"]), JSON.stringify(fkNames));
  for (const child of ["vocabulary_examples", "vocabulary_patterns"]) {
    const n = (await db.query(`select count(*)::int c from pg_constraint where contype='f' and conrelid='public.${child}'::regclass and confrelid='public.vocabularies'::regclass`)).rows[0].c;
    ok(`catalog: ${child} has one FK to vocabularies (no hint needed)`, n === 1, "count=" + n);
  }
  const published = (await db.query(`select count(*)::int c from public.vocabularies where is_published and deleted_at is null`)).rows[0].c;
  ok("catalog: 10 published vocabularies in the seed", published === 10, "count=" + published);
  // Outgoing relations counted by the vocabulary_id FK are the ones the UI shows as "related of this word".
  const outgoing = (await db.query(`select v.code, count(r.id)::int c from public.vocabularies v left join public.related_words r on r.vocabulary_id=v.id where v.is_published and v.deleted_at is null group by v.code order by v.code`)).rows;
  ok("catalog: every published word has an outgoing-relation count", outgoing.length === 10);
  const distinctSourcesWithAny = outgoing.filter(r => r.c > 0).length;
  ok("catalog: outgoing relations exist for the seeded words", distinctSourcesWithAny >= 5, "words with related=" + distinctSourcesWithAny);

  // ---- 3. live PostgREST (optional)
  const base = process.env.ITB_REST_URL;
  if (!base) {
    nt("live: vocabulary select through PostgREST (no PGRST201, 10 rows)", "set ITB_REST_URL (local PostgREST or DEV, anon key only) to run");
  } else {
    try {
      const u = new URL("/vocabularies", base);
      u.searchParams.set("select", sel); u.searchParams.set("is_published", "eq.true");
      u.searchParams.set("deleted_at", "is.null"); u.searchParams.set("order", "code.asc");
      const headers = { Prefer: "count=exact" };
      if (process.env.ITB_REST_KEY) { headers.apikey = process.env.ITB_REST_KEY; headers.Authorization = "Bearer " + process.env.ITB_REST_KEY; }
      const res = await fetch(u, { headers });
      const body = await res.json().catch(() => null);
      ok("live: HTTP 200 from PostgREST", res.status === 200, "status=" + res.status);
      ok("live: no PGRST201 in response", !(body && body.code === "PGRST201"), JSON.stringify(body).slice(0, 160));
      // The live database may hold extra rows (imports, drafts). Check the 10 seed words by code and count.
      const seedCodes = outgoing.map(r => r.code);
      const apiCodes = Array.isArray(body) ? body.map(v => v.code) : [];
      ok("live: all 10 seed vocabulary items load", seedCodes.every(c => apiCodes.includes(c)), "missing=" + seedCodes.filter(c => !apiCodes.includes(c)).join(","));
      if (Array.isArray(body)) {
        const sqlCounts = Object.fromEntries(outgoing.map(r => [r.code, r.c]));
        const apiCounts = Object.fromEntries(body.map(v => [v.code, (v.related_words || []).length]));
        ok("live: related words attach to their source word (counts match outgoing FK for seed words)",
           seedCodes.every(k => sqlCounts[k] === apiCounts[k]), JSON.stringify({ sqlCounts, apiCounts }));
      }
    } catch (e) { ok("live: PostgREST reachable", false, e.message); }
  }

  console.log(`\n${pass} passed, ${fail} failed, ${notTested} not tested`);
  if (fail) process.exit(1);
})();
