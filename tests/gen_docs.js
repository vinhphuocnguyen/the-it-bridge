// Writes docs/RLS_MATRIX.md and docs/DATA_DICTIONARY.md from the live catalog (scratch PGlite). Run: npm run docs:gen
const path = require("path"); const fs = require("fs");
const { generate } = require("./lib/schema_docs");
(async () => {
  const out = await generate();
  const root = path.resolve(__dirname, "..", "docs");
  fs.writeFileSync(path.join(root, "RLS_MATRIX.md"), out.rls, "utf8");
  fs.writeFileSync(path.join(root, "DATA_DICTIONARY.md"), out.dict, "utf8");
  console.log("wrote docs/RLS_MATRIX.md and docs/DATA_DICTIONARY.md");
  process.exit(0);
})().catch(e => { console.error("ERROR", e.stack || e.message); process.exit(1); });
