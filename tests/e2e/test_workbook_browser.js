// V0.3.4.0 — Browser parser test with the REAL workbook (tests/fixtures/workbook_v1.1.xlsx), shipped ExcelJS build,
// headless Chrome via puppeteer-core. CDN scripts are served from pinned local copies (see serve.js).
// Requires CHROME_PATH (default /usr/bin/google-chrome). Skips with NOT TESTED if no Chrome is found.
const path = require("path"); const fs = require("fs"); const assert = require("assert");
const ROOT = path.resolve(__dirname, "../..");
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { cond ? pass++ : fail++; console.log(cond ? "PASS" : "FAIL", name, cond ? "" : (detail || "")); };

(async () => {
  if (!fs.existsSync(CHROME)) { console.log("NOT TESTED browser parser: no Chrome at " + CHROME); process.exit(0); }
  const puppeteer = require("puppeteer-core");
  const { start, CDN_MAP } = require("./serve.js");
  const port = 8791;
  const server = await start({ port, pgrest: "http://127.0.0.1:9" });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e.message || e)));
    page.on("request", (req) => {
      const hit = CDN_MAP.find(([u]) => req.url() === u);
      if (hit) return req.respond({ status: 200, contentType: "application/javascript", body: fs.readFileSync(hit[1]) });
      if (req.url().startsWith("http://127.0.0.1:" + port) || req.url().startsWith("data:") || req.url().startsWith("blob:")) return req.continue();
      return req.abort();
    });
    await page.goto("http://127.0.0.1:" + port + "/", { waitUntil: "load" });
    await page.waitForFunction(() => !!window.ITB_IMPORT, { timeout: 15000 });

    // Vendor build is the one from vendor/exceljs/4.4.0 and is same-origin.
    const vendor = await page.evaluate(() => { const s = [...document.scripts].map((x) => x.src); return s.filter((x) => /exceljs/.test(x)); });
    ok("ExcelJS is loaded from the self-hosted path (no CDN)", vendor.length === 0 || vendor.every((u) => u.startsWith("http://127.0.0.1:" + port + "/vendor/exceljs/4.4.0/")), JSON.stringify(vendor));
    const beforeLoad = await page.evaluate(() => typeof window.ExcelJS);
    ok("ExcelJS is NOT loaded before the import screen opens (lazy)", beforeLoad === "undefined", beforeLoad);

    // 1. Parse the real workbook in the browser.
    const out = await page.evaluate(async () => {
      const r = await fetch("/__fixtures/workbook_v1.1.xlsx");
      const f = new File([await r.arrayBuffer()], "THE-IT-BRIDGE_Vocabulary_Master_V1.1.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const p = await window.ITB_IMPORT.parseFile(f);
      return { ok: p.ok, errors: p.errors, warnings: p.warnings, counts: p.counts, payload: p.payload, rowMap: p.rowMap, exceljs: typeof window.ExcelJS, version: window.ExcelJS && window.ExcelJS.Workbook ? "loaded" : "" };
    });
    ok("browser parser: real workbook parses with no errors", out.ok === true, JSON.stringify(out.errors));
    ok("ExcelJS loads on demand through parseFile", out.exceljs === "object" && out.version === "loaded");
    ok("browser parser: counts 10 / 30 / 30 / 12 / 6", out.counts.vocabularies === 10 && out.counts.examples === 30 && out.counts.patterns === 30 && out.counts.related_words === 12 && out.counts.categories === 6, JSON.stringify(out.counts));
    const expected = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/workbook_v1.1.json"), "utf8"));
    let diff = [];
    for (const k of ["categories", "vocabularies", "examples", "patterns", "related_words"]) { try { assert.deepStrictEqual(out.payload[k], expected[k]); } catch (e) { diff.push(k); } }
    ok("browser parser output equals the independent reader fixture (all five sheets, field by field)", diff.length === 0, diff.join(","));
    ok("sheet row numbers map to the workbook (IT-0011 row 2, IT-0020 row 11)", out.rowMap.vocabularies[0] === 2 && out.rowMap.vocabularies[9] === 11);

    // 2. Negative files, built in the browser with ExcelJS
    const neg = await page.evaluate(async () => {
      const E = window.ExcelJS; const I = window.ITB_IMPORT;
      const toFile = async (wb, name) => new File([await wb.xlsx.writeBuffer()], name);
      const results = {};
      // missing required column: 01_Vocabulary without "meaning"
      let wb = I.buildTemplate(E); const v = wb.getWorksheet("01_Vocabulary");
      v.getRow(1).values = [, "code", "word", "reading", "romaji", "pos", "usage", "nuance", "note", "jlpt_level", "category_id", "is_published"];
      v.addRow(["IT-0100", "a", "b", "", "", "", "", "", "", "", "", "FALSE"]);
      results.missingCol = await I.parseFile(await toFile(wb, "miss.xlsx"));
      // bad boolean, missing word
      wb = I.buildTemplate(E); wb.getWorksheet("01_Vocabulary").addRow(["IT-0101", "", "よみ", "", "", "意味", "", "", "", "", "", "MAYBE"]);
      results.badRow = await I.parseFile(await toFile(wb, "bad.xlsx"));
      // rich text cell and formula cell
      wb = I.buildTemplate(E); const vv = wb.getWorksheet("01_Vocabulary");
      vv.addRow([{ richText: [{ text: "IT-0102" }] }, { formula: "1+1", result: "語彙" }, "よみ", "", "", "nghĩa", "", "", "", "", "", ""]);
      results.rich = await I.parseFile(await toFile(wb, "rich.xlsx"));
      // oversize (2 MB + 1 byte)
      const big = new File([new Uint8Array(I.MAX_BYTES + 1)], "big.xlsx");
      results.big = await I.parseFile(big).then(() => "accepted", (e) => e.message);
      // not an xlsx at all
      results.junk = await I.parseFile(new File([new Uint8Array([1, 2, 3, 4])], "junk.xlsx")).then(() => "accepted", (e) => "rejected:" + (e.message || "error"));
      return {
        missingCol: { ok: results.missingCol.ok, errs: results.missingCol.errors },
        badRow: { ok: results.badRow.ok, errs: results.badRow.errors },
        rich: { ok: results.rich.ok, vocab: results.rich.payload.vocabularies, errs: results.rich.errors },
        big: results.big, junk: results.junk
      };
    });
    ok("missing required column 'meaning' is reported on 01_Vocabulary and nothing is sent", neg.missingCol.ok === false && neg.missingCol.errs.length === 1 && neg.missingCol.errs[0].sheet === "01_Vocabulary" && /Thiếu cột bắt buộc: meaning/.test(neg.missingCol.errs[0].problem), JSON.stringify(neg.missingCol));
    ok("bad row: missing word and bad is_published both reported on row 2", neg.badRow.ok === false && neg.badRow.errs.some((e) => e.row === 2 && /word/.test(e.problem)) && neg.badRow.errs.some((e) => /is_published/.test(e.problem)), JSON.stringify(neg.badRow));
    ok("rich-text and formula cells are read as text", neg.rich.ok === true && neg.rich.vocab[0].code === "IT-0102" && neg.rich.vocab[0].word === "語彙", JSON.stringify(neg.rich));
    ok("oversize file rejected before reading", neg.big === "file_too_large", neg.big);
    ok("non-workbook bytes rejected with a message", /^rejected:/.test(neg.junk), neg.junk);

    // 2b. V0.3.4.0 hostile-file limits (ZIP sizes are checked BEFORE any decompression) and a second producer.
    const lim = await page.evaluate(async () => {
      const out = {};
      for (const n of ["part_too_large", "bad_ratio", "too_many_parts", "total_too_large"]) {
        const r = await fetch("/__fixtures/limits/" + n + ".xlsx");
        if (!r.ok) { out[n] = "fetch " + r.status; continue; }
        out[n] = await window.ITB_IMPORT.parseFile(new File([await r.arrayBuffer()], n + ".xlsx")).then(() => "accepted", (e) => e.message);
      }
      return out;
    });
    ok("zip bomb: one part too large after decompression is refused (zip_part_too_large)", lim.part_too_large === "zip_part_too_large", JSON.stringify(lim));
    ok("zip bomb: extreme compression ratio is refused (zip_bad_ratio)", lim.bad_ratio === "zip_bad_ratio", JSON.stringify(lim));
    ok("package with too many parts is refused (zip_too_many_parts)", lim.too_many_parts === "zip_too_many_parts", JSON.stringify(lim));
    ok("package whose total uncompressed size is too large is refused (zip_total_too_large)", lim.total_too_large === "zip_total_too_large", JSON.stringify(lim));
    const libre = await page.evaluate(async () => {
      const r = await fetch("/__fixtures/libreoffice_roundtrip_v1.1.xlsx");
      const p = await window.ITB_IMPORT.parseFile(new File([await r.arrayBuffer()], "libreoffice.xlsx"));
      return { ok: p.ok, errors: p.errors, warnings: p.warnings, counts: p.counts, payload: p.payload };
    });
    ok("LibreOffice-saved copy of the V1.1 workbook parses with no errors (second producer)", libre.ok === true, JSON.stringify(libre.errors).slice(0, 300));
    ok("LibreOffice-saved copy: counts 10 / 30 / 30 / 12 / 6", libre.counts.vocabularies === 10 && libre.counts.examples === 30 && libre.counts.patterns === 30 && libre.counts.related_words === 12 && libre.counts.categories === 6, JSON.stringify(libre.counts));
    const expLibre = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/workbook_v1.1.json"), "utf8"));
    let libreDiff = [];
    for (const k of ["categories", "vocabularies", "examples", "patterns", "related_words"]) { try { assert.deepStrictEqual(libre.payload[k], expLibre[k]); } catch (e) { libreDiff.push(k); } }
    ok("LibreOffice-saved copy equals the independent reader output (all five sheets)", libreDiff.length === 0, libreDiff.join(","));

    // 3. Template download: capture the actual blob the app downloads, then parse it back.
    const tpl = await page.evaluate(async () => {
      let captured = null;
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { captured = { href: this.href, name: this.download }; };
      try { await window.ITB_IMPORT.downloadTemplate(); } finally { HTMLAnchorElement.prototype.click = origClick; }
      const blob = await (await fetch(captured.href)).arrayBuffer();
      const bytes = Array.from(new Uint8Array(blob)).join(",");
      const p = await window.ITB_IMPORT.parseFile(new File([new Uint8Array(blob.slice(0))], captured.name));
      return { name: captured.name, size: blob.byteLength, errors: p.errors, sheets: p.counts, magic: bytes.slice(0, 12) };
    });
    ok("template download offers THE-IT-BRIDGE_Vocabulary_Template_V1.1.xlsx", tpl.name === "THE-IT-BRIDGE_Vocabulary_Template_V1.1.xlsx", tpl.name);
    ok("template is a zip (xlsx) of non-trivial size", tpl.magic.startsWith("80,75,3,4") && tpl.size > 2000, tpl.magic + " size=" + tpl.size);
    ok("template passes header validation (only the empty-sheet error remains)", tpl.errors.length === 1 && /không có dòng/.test(tpl.errors[0].problem), JSON.stringify(tpl.errors));

    // 4. Reimport round trip: download the real workbook template, fill it with the real rows, parse it.
    const rt = await page.evaluate(async () => {
      const E = window.ExcelJS; const I = window.ITB_IMPORT;
      const r = await fetch("/__fixtures/workbook_v1.1.xlsx");
      const src = new E.Workbook(); await src.xlsx.load(await I.normalizeOpenXml(window.JSZip, await r.arrayBuffer()));
      const dst = I.buildTemplate(E);
      I.SHEETS.forEach((spec) => {
        const s = src.getWorksheet(spec.name); const d = dst.getWorksheet(spec.name);
        s.eachRow((row, n) => { if (n > 1) d.addRow(row.values.slice(1)); });
      });
      const buf = await dst.xlsx.writeBuffer();
      const p = await I.parseFile(new File([buf], "roundtrip.xlsx"));
      return { ok: p.ok, counts: p.counts, errors: p.errors };
    });
    ok("reimport round trip: filled template parses to the same counts", rt.ok === true && rt.counts.vocabularies === 10 && rt.counts.examples === 30 && rt.counts.patterns === 30 && rt.counts.related_words === 12, JSON.stringify(rt));

    // 5. Japanese text survives encoding (no mojibake)
    const jp = await page.evaluate(async () => {
      const r = await fetch("/__fixtures/workbook_v1.1.xlsx");
      const p = await window.ITB_IMPORT.parseFile(new File([await r.arrayBuffer()], "x.xlsx"));
      return p.payload.vocabularies[0].word + "|" + p.payload.examples[0].sentence_jp;
    });
    ok("Japanese text decoded correctly (認識合わせ | お客様と仕様の認識合わせを行います。)", jp === "認識合わせ|お客様と仕様の認識合わせを行います。", jp);
    ok("no uncaught page errors during parser checks", errors.length === 0, errors.join(" ; "));
  } finally {
    await browser.close(); server.close();
  }
  console.log(`\nSUMMARY: ${pass} PASS, ${fail} FAIL (browser parser)`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAIL harness error:", e); process.exit(1); });
