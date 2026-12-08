// Exports every V0.3 table to JSON using an ADMIN account. Run from a trusted machine only.
// Usage (Node 18+):
//   ITB_SUPABASE_URL=https://xxxx.supabase.co \
//   ITB_PUBLISHABLE_KEY=... \
//   ITB_ADMIN_EMAIL=... ITB_ADMIN_PASSWORD=... \
//   node scripts/backup.mjs
// Output goes to backups/<timestamp>/ which is git-ignored.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const need = (k) => { const v = process.env[k]; if (!v) throw new Error("Missing env " + k); return v; };

const BASE = need("ITB_SUPABASE_URL").replace(/\/+$/, "");
const KEY = need("ITB_PUBLISHABLE_KEY");
const EMAIL = need("ITB_ADMIN_EMAIL");
const PASSWORD = need("ITB_ADMIN_PASSWORD");

const TABLES = [
  { name: "categories", query: "select=*" },
  { name: "profiles", query: "select=*" },
  { name: "vocabularies", query: "select=*&order=code.asc" },
  { name: "vocabulary_examples", query: "select=*&order=vocabulary_id.asc,sort_order.asc" },
  { name: "vocabulary_patterns", query: "select=*&order=vocabulary_id.asc,sort_order.asc" },
  { name: "related_words", query: "select=*&order=vocabulary_id.asc,sort_order.asc" }
];

async function signIn() {
  const res = await fetch(BASE + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD })
  });
  if (!res.ok) throw new Error("Sign-in failed (HTTP " + res.status + ")");
  return (await res.json()).access_token;
}

async function fetchAll(token, table) {
  // Page through the table 1000 rows at a time.
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(BASE + "/rest/v1/" + table.name + "?" + table.query, {
      headers: {
        apikey: KEY,
        Authorization: "Bearer " + token,
        Range: from + "-" + (from + 999),
        "Range-Unit": "items"
      }
    });
    if (!res.ok) throw new Error(table.name + " failed (HTTP " + res.status + ")");
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outDir = path.join(ROOT, "backups", stamp);
await mkdir(outDir, { recursive: true });

const token = await signIn();
const counts = {};
for (const t of TABLES) {
  const rows = await fetchAll(token, t);
  counts[t.name] = rows.length;
  await writeFile(path.join(outDir, t.name + ".json"), JSON.stringify(rows, null, 2), "utf8");
}
await writeFile(path.join(outDir, "manifest.json"),
  JSON.stringify({ exported_at: new Date().toISOString(), counts }, null, 2), "utf8");
console.log("Backup written to " + path.relative(ROOT, outDir));
console.log(JSON.stringify(counts));
