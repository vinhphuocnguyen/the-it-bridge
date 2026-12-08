// V0.3.4.0 — Pure logic of public/js/import.js (no workbook I/O here; workbook I/O is tested in a real browser by
// e2e/test_workbook_browser.js with the shipped ExcelJS build). Loaded into a VM as the browser would load it.
const path = require("path"); const fs = require("fs"); const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { cond ? pass++ : fail++; console.log(cond ? "PASS" : "FAIL", name, cond ? "" : (detail || "")); };

const sandbox = { console, Promise, JSON, Object, Array, Number, String, Boolean, Date, Math, RegExp, Error };
sandbox.window = sandbox; sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js/import.js"), "utf8"), sandbox, { filename: "import.js" });
const I = sandbox.window.ITB_IMPORT;

(async () => {
  ok("five sheets with the exact V1.1 names, in workbook order",
    JSON.stringify(I.SHEETS.map((s) => s.name)) === JSON.stringify(["05_Categories", "01_Vocabulary", "02_Examples", "03_Patterns", "04_RelatedWords"]));
  ok("payload keys match the database contract", JSON.stringify(I.SHEETS.map((s) => s.key)) === JSON.stringify(["categories", "vocabularies", "examples", "patterns", "related_words"]));
  ok("required columns per sheet match the contract", I.SHEETS[1].required.join(",") === "code,word,reading,meaning" && I.SHEETS[4].required.indexOf("relation_type") >= 0);
  ok("size limit is 2 MB and template name is fixed", I.MAX_BYTES === 2 * 1024 * 1024 && I.TEMPLATE_NAME === "THE-IT-BRIDGE_Vocabulary_Template_V1.1.xlsx");

  const bools = [["TRUE", true], ["true", true], ["1", true], ["yes", true], ["FALSE", false], ["0", false], ["no", false]];
  ok("is_published accepts TRUE/FALSE, 1/0, yes/no (case-insensitive)", bools.every(([t, v]) => I.parseBool(t).value === v));
  ok("is_published empty means default (omitted)", I.parseBool("").empty === true && I.parseBool("   ").empty === true);
  ok("is_published MAYBE is an error", !!I.parseBool("MAYBE").error);

  ok("cellText rich text", I.cellText({ richText: [{ text: "認識" }, { text: "合わせ" }] }) === "認識合わせ");
  ok("cellText formula result", I.cellText({ formula: "A1", result: " IT-0011 " }) === "IT-0011");
  ok("cellText hyperlink text", I.cellText({ text: "IT-0012", hyperlink: "x" }) === "IT-0012");
  ok("cellText boolean TRUE / number / null", I.cellText(true) === "TRUE" && I.cellText(2) === "2" && I.cellText(null) === "");

  const p1 = I.toPayloadRow(I.SHEETS[2], { vocabulary_code: "IT-0100", sentence_jp: "x", sentence_vi: "", sort_order: "2" });
  ok("toPayloadRow: sort_order becomes an integer, blanks stay empty text", p1.sort_order === 2 && p1.sentence_vi === "");
  const p2 = I.toPayloadRow(I.SHEETS[2], { sort_order: "two" });
  ok("toPayloadRow: non-numeric sort_order is kept as text (server rejects it)", p2.sort_order === "two");
  const p3 = I.toPayloadRow(I.SHEETS[1], { code: "IT-0100", is_published: "" });
  ok("toPayloadRow: blank is_published is omitted (server default Draft)", !("is_published" in p3));
  const p4 = I.toPayloadRow(I.SHEETS[1], { code: "IT-0100", is_published: "TRUE" });
  ok("toPayloadRow: is_published TRUE becomes JSON true", p4.is_published === true);

  let nofile = null; try { await I.parseFile(null); } catch (e) { nofile = e.message; }
  ok("no file is rejected (no_file)", nofile === "no_file");
  let sized = null; try { await I.parseFile({ name: "big.xlsx", size: I.MAX_BYTES + 1 }); } catch (e) { sized = e.message; }
  ok("oversized file is rejected before reading (file_too_large)", sized === "file_too_large", String(sized));

  ok("normalizeOpenXml is exported (used by the browser test)", typeof I.normalizeOpenXml === "function");
  ok("ExcelJS and JSZip are not loaded at module load time (lazy)", typeof sandbox.ExcelJS === "undefined" && typeof sandbox.JSZip === "undefined");

  console.log(`\nSUMMARY: ${pass} PASS, ${fail} FAIL (module logic)`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAIL harness error:", e); process.exit(1); });
