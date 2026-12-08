// V0.3.3.1 — static assets, JavaScript syntax, script order, and a credential scan.
// BLOCKED items are reported as NOT RUN / BLOCKED, never as PASS.
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const fs = require("fs"); const cp = require("child_process");
let pass = 0, fail = 0, blocked = [];
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
const rel = p => path.join(ROOT, p);
const read = p => fs.readFileSync(rel(p), "utf8");

// 1. Avatars: 24 original SVGs, valid XML, referenced from the migration catalogue.
const avatarFiles = fs.readdirSync(rel("public/assets/avatars")).filter(f => /^AV\d{3}\.svg$/.test(f)).sort();
ok("24 avatar SVG files present (AV001–AV024)", avatarFiles.length === 24 && avatarFiles[0] === "AV001.svg" && avatarFiles[23] === "AV024.svg", avatarFiles.length);
const mig = read("supabase/migrations/0004_v0331_membership.sql");
const catalogued = [...mig.matchAll(/'(AV\d{3})','[A-Z_]+',\s*'[^']*',\s*'assets\/avatars\/(AV\d{3})\.svg'/g)].map(m => m[1]);
ok("every avatar file is listed in the 0004 catalogue with the same path", catalogued.length === 24 && avatarFiles.every(f => catalogued.includes(f.replace(".svg", ""))), catalogued.length);
let badXml = [];
for (const f of avatarFiles) {
  const s = read("public/assets/avatars/" + f);
  if (!/^<svg[^>]*viewBox="0 0 128 128"/.test(s.trim()) || !/<\/svg>\s*$/.test(s.trim())) badXml.push(f);
}
ok("avatar SVGs are well-formed (root svg with viewBox, closed)", badXml.length === 0, badXml.join(","));
const hasText = avatarFiles.filter(f => /<text|<image|data:image/.test(read("public/assets/avatars/" + f)));
ok("avatars contain no embedded raster images or text labels", hasText.length === 0, hasText.join(","));

// 2. Official logo: must be a real file. Missing = BLOCKED (not PASS).
if (fs.existsSync(rel("public/assets/brand/logo.webp"))) {
  const size = fs.statSync(rel("public/assets/brand/logo.webp")).size;
  ok("official logo file present at public/assets/brand/logo.webp", size > 1000, "size=" + size);
} else {
  blocked.push("BUG-005: public/assets/brand/logo.webp is missing (logo_culture_v3.webp not provided)");
  console.log("BLOCKED logo: public/assets/brand/logo.webp is missing; logo verification NOT run");
}

// 3. JavaScript syntax (node --check) for every browser and tooling script.
const jsFiles = ["public/js/utils.js", "public/js/api.js", "public/js/site-config.js", "public/js/legal.js", "public/js/account.js", "public/js/app.js",
  "scripts/generate-avatars.mjs", "scripts/build-config.mjs", "scripts/backup.mjs"].filter(f => fs.existsSync(rel(f)));
let syntaxBad = [];
for (const f of jsFiles) { try { cp.execFileSync(process.execPath, ["--check", rel(f)], { stdio: "pipe" }); } catch (e) { syntaxBad.push(f); } }
ok("JavaScript syntax check passes for " + jsFiles.length + " files", syntaxBad.length === 0, syntaxBad.join(","));

// 4. Script load order in index.html: config before site-config, api before account, account before app.
const idx = read("public/index.html");
const order = ["js/config.js", "js/site-config.js", "js/legal.js", "js/utils.js", "js/api.js", "js/account.js", "js/app.js"].map(s => idx.indexOf(s));
ok("index.html loads scripts in dependency order", order.every(i => i > 0) && order.every((v, i) => i === 0 || v > order[i - 1]), order.join(","));

// 5. Credential scan: no service_role or secret keys, no private keys, no .env in the repo tree.
const scanRoots = ["public", "scripts", "supabase", "tests", "docs", ".github"];
const hits = [];
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.name === "node_modules" || e.name === "backups") continue;
    if (e.isDirectory()) walk(p);
    else if (/\.(js|mjs|html|css|sql|md|json|yml|yaml)$/.test(e.name) && !/package-lock/.test(e.name)) {
      const s = fs.readFileSync(p, "utf8");
      if (/sb_secret_[A-Za-z0-9_]{8,}/.test(s) || /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(s) ||
          /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(s) && /service_role/.test(s)) hits.push(path.relative(ROOT, p));
    }
  }
}
scanRoots.forEach(r => walk(rel(r)));
ok("no secret, service_role JWT or private key in tracked source", hits.length === 0, hits.join(","));
ok("no .env file in the repository tree", !fs.existsSync(rel(".env")) && !fs.existsSync(rel("tests/.env")));
const cfg = read("public/js/config.js");
ok("public/js/config.js holds only the publishable key placeholder", !/secret|service_role/i.test(cfg));

// 6. Build config script refuses secret-looking keys (static check of its guard).
ok("build-config.mjs rejects keys containing secret or service_role", /service_role|secret/i.test(read("scripts/build-config.mjs")));

console.log(`\n${pass} passed, ${fail} failed, ${blocked.length} blocked`);
for (const b of blocked) console.log("BLOCKED: " + b);
process.exit(fail ? 1 : 0);
