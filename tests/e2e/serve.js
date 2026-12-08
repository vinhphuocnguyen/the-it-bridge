// Offline test server for the browser checks. Serves public/ from the repo, the test fixtures under /__fixtures/,
// the pinned React and supabase-js copies under /__vendor/ (the app loads them from CDNs in production),
// and proxies /rest/v1/* to a local PostgREST (all methods, Authorization and Prefer forwarded unchanged).
// js/config.js is replaced at serve time so the app talks to this server. No real Supabase project is used.
const http = require("http"); const fs = require("fs"); const path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const PUBLIC = path.join(process.env.ITB_ROOT ? path.resolve(process.env.ITB_ROOT) : ROOT, "public");
const FIXTURES = path.join(ROOT, "tests/fixtures");
const NM = path.join(ROOT, "tests/node_modules");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".md": "text/markdown; charset=utf-8" };
const VENDOR = {
  "react.js": path.join(NM, "react/umd/react.production.min.js"),
  "react-dom.js": path.join(NM, "react-dom/umd/react-dom.production.min.js"),
  "supabase.js": path.join(NM, "@supabase/supabase-js/dist/umd/supabase.js")
};
// CDN URL -> local copy (used by the browser test's request interception)
const CDN_MAP = [
  ["https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js", VENDOR["react.js"]],
  ["https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js", VENDOR["react-dom.js"]],
  ["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js", VENDOR["supabase.js"]]
];

function start(opts) {
  const port = opts.port; const pgrest = opts.pgrest; const key = opts.publishableKey || "local-publishable-key";
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (url.pathname.startsWith("/rest/v1/")) return proxy(req, res, url);
    if (url.pathname === "/js/config.js") {
      res.writeHead(200, { "Content-Type": MIME[".js"] });
      return res.end(`window.ITB_CONFIG = { SUPABASE_URL: "http://127.0.0.1:${port}", SUPABASE_PUBLISHABLE_KEY: ${JSON.stringify(key)} };\n`);
    }
    if (url.pathname.startsWith("/__fixtures/")) {
      // Keep the sub-path (fixtures/limits/...), but never leave the fixtures folder.
      const rel = path.normalize(decodeURIComponent(url.pathname.slice("/__fixtures/".length)));
      const full = path.join(FIXTURES, rel);
      if (rel.startsWith("..") || path.isAbsolute(rel) || !full.startsWith(FIXTURES + path.sep)) { res.writeHead(403); return res.end(); }
      return file(res, full);
    }
    if (url.pathname.startsWith("/__vendor/")) return file(res, VENDOR[path.basename(url.pathname)] || "/nonexistent");
    let p = decodeURIComponent(url.pathname); if (p.endsWith("/")) p += "index.html";
    const full = path.normalize(path.join(PUBLIC, p));
    if (!full.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
    return file(res, full);
  });
  function file(res, f) {
    fs.stat(f, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end("not found"); }
      res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    });
  }
  function proxy(req, res, url) {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      const headers = {};
      for (const h of ["authorization", "apikey", "prefer", "content-type", "accept", "accept-profile", "content-profile", "range", "range-unit"]) if (req.headers[h]) headers[h] = req.headers[h];
      const target = pgrest + url.pathname.slice("/rest/v1".length) + url.search;
      try {
        const r = await fetch(target, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
        const body = Buffer.from(await r.arrayBuffer());
        const out = { "Content-Type": r.headers.get("content-type") || "application/json", "Access-Control-Allow-Origin": "*" };
        if (r.headers.get("content-range")) out["Content-Range"] = r.headers.get("content-range");
        res.writeHead(r.status, out); res.end(body);
      } catch (e) { res.writeHead(502, { "Content-Type": "application/json" }); res.end(JSON.stringify({ message: "pgrest_unreachable" })); }
    });
  }
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}
module.exports = { start, CDN_MAP };
if (require.main === module) {
  start({ port: Number(process.env.PORT || 8790), pgrest: process.env.ITB_PGREST || "http://127.0.0.1:3000" })
    .then(() => console.log("serving on " + (process.env.PORT || 8790)));
}
