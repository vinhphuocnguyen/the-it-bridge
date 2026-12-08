// V0.3.3.1 — the generated RLS matrix and data dictionary must match the live catalog (no stale docs).
const path = require("path"); const fs = require("fs");
const { generate } = require("./lib/schema_docs");
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
(async () => {
  const out = await generate();
  const root = path.resolve(__dirname, "..", "docs");
  for (const [file, text] of [["RLS_MATRIX.md", out.rls], ["DATA_DICTIONARY.md", out.dict]]) {
    const p = path.join(root, file);
    const current = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
    ok(`docs/${file} matches the catalog (run npm run docs:gen if this fails)`, current === text);
  }
  ok("RLS matrix lists row policies for membership tables", /user_learning_progress/.test(out.rls) && /progress_insert_own/.test(out.rls));
  ok("data dictionary lists profiles.nickname and avatars table", /`nickname`/.test(out.dict) && /## `avatars`/.test(out.dict));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.stack || e.message); process.exit(1); });
