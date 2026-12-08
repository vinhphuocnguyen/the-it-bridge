/* THE IT BRIDGE — V0.3.4.0 workbook import helpers (pure logic + lazy ExcelJS loader).
 * Contract: THE-IT-BRIDGE_Vocabulary_Master_V1.1.xlsx. Sheets and headers below must match exactly.
 * Parsing happens in the browser; the database re-validates everything (migration 0005) before any write.
 * ExcelJS is self-hosted at vendor/exceljs/4.4.0 and is loaded only when the admin import screen opens.
 */
(function () {
  "use strict";

  var EXCELJS_SRC = "vendor/exceljs/4.4.0/exceljs.min.js"; // same origin; pinned; see SOURCE.md
  var JSZIP_SRC = "vendor/jszip/3.10.1/jszip.min.js";      // same origin; pinned; used only by normalizeOpenXml
  var MAX_BYTES = 2 * 1024 * 1024;
  // V0.3.4.0: limits on the workbook's ZIP contents, checked from the central directory BEFORE any
  // decompression, so a small file cannot expand into a large one in memory (zip bomb).
  var MAX_ZIP_ENTRIES = 100;                 // parts in the package (a V1.1 workbook has ~20)
  var MAX_ENTRY_UNCOMPRESSED = 8 * 1024 * 1024;   // one part, uncompressed
  var MAX_TOTAL_UNCOMPRESSED = 24 * 1024 * 1024;  // whole package, uncompressed
  var MAX_COMPRESSION_RATIO = 100;           // uncompressed / compressed, per part
  var TEMPLATE_NAME = "THE-IT-BRIDGE_Vocabulary_Template_V1.1.xlsx";

  // One entry per worksheet. "key" is the payload key the RPC expects.
  var SHEETS = [
    { key: "categories", name: "05_Categories", headers: ["id", "name", "description", "sort_order"], required: ["id", "name"] },
    { key: "vocabularies", name: "01_Vocabulary", headers: ["code", "word", "reading", "romaji", "pos", "meaning", "usage", "nuance", "note", "jlpt_level", "category_id", "is_published"], required: ["code", "word", "reading", "meaning"] },
    { key: "examples", name: "02_Examples", headers: ["vocabulary_code", "sentence_jp", "sentence_vi", "sort_order"], required: ["vocabulary_code", "sentence_jp", "sort_order"] },
    { key: "patterns", name: "03_Patterns", headers: ["vocabulary_code", "pattern_jp", "meaning_vi", "sort_order"], required: ["vocabulary_code", "pattern_jp", "sort_order"] },
    { key: "related_words", name: "04_RelatedWords", headers: ["vocabulary_code", "target_code", "word", "reading", "romaji", "meaning", "relation_type", "example_jp", "example_vi", "nuance", "sort_order"], required: ["vocabulary_code", "relation_type", "word", "reading", "meaning", "example_jp", "sort_order"] }
  ];

  var README_LINES = [
    "THE IT BRIDGE — mẫu nhập từ vựng (Vocabulary Master V1.1)",
    "Giữ nguyên tên sheet và dòng tiêu đề (dòng 1). Dữ liệu bắt đầu từ dòng 2.",
    "01_Vocabulary: code (IT-0011), word, reading, meaning là bắt buộc. is_published: TRUE/FALSE (mặc định FALSE = Draft).",
    "02_Examples, 03_Patterns, 04_RelatedWords: vocabulary_code phải tồn tại trong 01_Vocabulary hoặc trong hệ thống.",
    "04_RelatedWords: target_code là tùy chọn; relation_type = SYNONYM, ANTONYM hoặc CONTRAST.",
    "05_Categories: dữ liệu tham chiếu. Mã đã có sẽ không bị ghi đè.",
    "Sheet này được bỏ qua khi nhập."
  ];

  // Cell -> trimmed text. ExcelJS returns objects for rich text, formulas, hyperlinks and dates.
  function cellText(v) {
    if (v === null || v === undefined) return "";
    if (v instanceof Date) return v.toISOString();
    if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
    if (typeof v === "number") return String(v);
    if (typeof v === "string") return v.trim();
    if (typeof v === "object") {
      if (Array.isArray(v.richText)) return v.richText.map(function (t) { return t.text || ""; }).join("").trim();
      if (v.result !== undefined) return cellText(v.result);
      // V0.3.4.0: LibreOffice saves booleans as formulas (TRUE() / FALSE()) with no cached value.
      // Read the literal boolean. Any other formula without a cached value is empty, so it is reported as missing.
      if (typeof v.formula === "string") {
        var f = v.formula.trim().toUpperCase().replace(/\(\)$/, "");
        return (f === "TRUE" || f === "FALSE") ? f : "";
      }
      if (v.text !== undefined) return cellText(v.text);
    }
    return String(v).trim();
  }

  function parseBool(text) {
    var t = String(text || "").trim().toUpperCase();
    if (t === "") return { empty: true };
    if (t === "TRUE" || t === "1" || t === "YES") return { value: true };
    if (t === "FALSE" || t === "0" || t === "NO") return { value: false };
    return { error: "is_published phải là TRUE hoặc FALSE" };
  }

  function headerIndex(row) {
    var idx = {};
    row.forEach(function (cell, i) {
      var k = cellText(cell).toLowerCase();
      if (k) idx[k] = i + 1; // ExcelJS columns are 1-based
    });
    return idx;
  }

  // Parse one ExcelJS worksheet. Returns { rows, errors }.
  function readSheet(ws, spec, errors) {
    var out = { rows: [], errors: [] };
    if (!ws) {
      errors.push({ sheet: spec.name, row: null, problem: "Không tìm thấy sheet " + spec.name + "." });
      return out;
    }
    var headerRow = ws.getRow(1);
    var idx = headerIndex(headerRow.values.slice(1));
    var missing = spec.required.filter(function (h) { return !idx[h]; });
    var expected = spec.headers.filter(function (h) { return !idx[h]; });
    if (missing.length) {
      errors.push({ sheet: spec.name, row: 1, problem: "Thiếu cột bắt buộc: " + missing.join(", ") + "." });
      return out;
    }
    var unknown = Object.keys(idx).filter(function (h) { return spec.headers.indexOf(h) < 0; });
    if (unknown.length) out.unknownColumns = unknown;
    if (expected.length) out.optionalMissing = expected;

    ws.eachRow({ includeEmpty: false }, function (row, rowNumber) {
      if (rowNumber === 1) return;
      var item = {};
      var any = false;
      spec.headers.forEach(function (h) {
        if (!idx[h]) return;
        var t = cellText(row.getCell(idx[h]).value);
        if (t !== "") any = true;
        item[h] = t;
      });
      if (!any) return;
      out.rows.push({ row: rowNumber, data: item });
    });
    return out;
  }

  // Convert a parsed row into the JSON object the database expects (integers, booleans, omitted blanks).
  function toPayloadRow(spec, data) {
    var o = {};
    spec.headers.forEach(function (h) {
      if (data[h] === undefined) return;
      if (h === "sort_order") {
        o.sort_order = /^\d+$/.test(data[h]) ? parseInt(data[h], 10) : data[h];
      } else if (h === "is_published") {
        var b = parseBool(data[h]);
        if (!b.empty && b.value !== undefined) o.is_published = b.value;
      } else {
        o[h] = data[h];
      }
    });
    return o;
  }

  // Full parse of an ArrayBuffer (or Node Buffer) with a loaded ExcelJS Workbook class.
  // Returns { ok, payload, errors, counts }. ok=false means nothing should be sent to the server.
  function parseWorkbook(ExcelJS, workbook) {
    var errors = [];
    var payload = {};
    var rowMap = {};
    var counts = {};
    var warnings = [];
    SHEETS.forEach(function (spec) {
      var ws = workbook.getWorksheet(spec.name);
      var r = readSheet(ws, spec, errors);
      if (r.unknownColumns) warnings.push({ sheet: spec.name, row: 1, problem: "Cột không dùng và sẽ bị bỏ qua: " + r.unknownColumns.join(", ") + "." });
      if (r.optionalMissing && r.rows.length) warnings.push({ sheet: spec.name, row: 1, problem: "Thiếu cột tùy chọn (dùng giá trị mặc định): " + r.optionalMissing.join(", ") + "." });
      var list = [];
      r.rows.forEach(function (x) {
        // Row-level checks that do not depend on the database. The server repeats them.
        var bad = [];
        spec.required.forEach(function (h) { if (!x.data[h]) bad.push("thiếu " + h); });
        if (spec.key === "vocabularies" && x.data.is_published) {
          var b = parseBool(x.data.is_published);
          if (b.error) bad.push(b.error);
        }
        if (bad.length) { errors.push({ sheet: spec.name, row: x.row, problem: bad.join("; ") + "." }); return; }
        list.push({ row: x.row, obj: toPayloadRow(spec, x.data) });
      });
      payload[spec.key] = list.map(function (x) { return x.obj; });
      rowMap[spec.key] = list.map(function (x) { return x.row; }); // sheet row numbers, for error mapping
      counts[spec.key] = list.length;
    });
    if (counts.vocabularies === 0 && !errors.some(function (e) { return e.sheet === SHEETS[1].name; })) {
      errors.push({ sheet: SHEETS[1].name, row: null, problem: "Sheet không có dòng từ vựng nào để nhập." });
    }
    return { ok: errors.length === 0, payload: payload, rowMap: rowMap, errors: errors, warnings: warnings, counts: counts };
  }

  // Template workbook (headers only + README sheet). ExcelJS workbook object is returned; caller writes it.
  function buildTemplate(ExcelJS) {
    var wb = new ExcelJS.Workbook();
    wb.creator = "THE IT BRIDGE";
    var rd = wb.addWorksheet("00_README");
    README_LINES.forEach(function (line) { rd.addRow([line]); });
    rd.getColumn(1).width = 110;
    SHEETS.forEach(function (spec) {
      var ws = wb.addWorksheet(spec.name);
      ws.addRow(spec.headers);
      ws.getRow(1).font = { bold: true };
      ws.views = [{ state: "frozen", ySplit: 1 }];
      spec.headers.forEach(function (h, i) { ws.getColumn(i + 1).width = Math.max(12, h.length + 4); });
    });
    return wb;
  }

  // Adds one same-origin script once. Resolves the given global.
  var pending = {};
  function loadScript(src, global) {
    if (window[global]) return Promise.resolve(window[global]);
    if (pending[src]) return pending[src];
    pending[src] = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = function () { window[global] ? resolve(window[global]) : reject(new Error(global + "_unavailable")); };
      s.onerror = function () { delete pending[src]; reject(new Error(global + "_unavailable")); };
      document.head.appendChild(s);
    });
    return pending[src];
  }

  // Lazy loader for the import screen: ExcelJS (parser/writer) and JSZip (namespace normalisation).
  function loadExcelJs() {
    return Promise.all([loadScript(JSZIP_SRC, "JSZip"), loadScript(EXCELJS_SRC, "ExcelJS")]).then(function (r) { return r[1]; });
  }

  // Some workbooks (OpenXML SDK output) prefix SpreadsheetML elements, e.g. <x:sheets>. ExcelJS matches element
  // names literally, so it cannot read them. Rewrite only the prefix of the SpreadsheetML main namespace, in memory.
  // The uploaded file is not changed. Returns an ArrayBuffer.
  var SML_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  // Returns null when the package is within limits, otherwise a message key for the UI.
  function zipLimitProblem(zip) {
    var names = Object.keys(zip.files);
    if (names.length > MAX_ZIP_ENTRIES) return "zip_too_many_parts";
    var total = 0;
    for (var i = 0; i < names.length; i++) {
      var f = zip.files[names[i]];
      if (f.dir) continue;
      var d = f._data || {};
      var u = d.uncompressedSize, c = d.compressedSize;
      if (typeof u !== "number" || typeof c !== "number") return "zip_unreadable_sizes";
      if (u > MAX_ENTRY_UNCOMPRESSED) return "zip_part_too_large";
      if (c > 0 && u / c > MAX_COMPRESSION_RATIO) return "zip_bad_ratio";
      total += u;
      if (total > MAX_TOTAL_UNCOMPRESSED) return "zip_total_too_large";
    }
    return null;
  }

  function normalizeOpenXml(JSZip, buf) {
    return JSZip.loadAsync(buf).then(function (zip) {
      var problem = zipLimitProblem(zip);
      if (problem) throw new Error(problem);
      var names = Object.keys(zip.files).filter(function (n) { return /\.xml$/i.test(n) && !zip.files[n].dir; });
      return Promise.all(names.map(function (name) {
        return zip.file(name).async("string").then(function (xml) {
          var prefixes = [];
          var re = /xmlns:([A-Za-z_][\w.-]*)="([^"]+)"/g, m;
          while ((m = re.exec(xml))) { if (m[2] === SML_MAIN) prefixes.push(m[1]); }
          prefixes.forEach(function (p) {
            xml = xml.replace(new RegExp("<(\\/?)" + p.replace(/[.-]/g, "\\$&") + ":", "g"), "<$1");
          });
          if (prefixes.length) zip.file(name, xml);
        });
      })).then(function () { return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }); });
    });
  }

  // File -> parsed result. Rejects oversize files before reading them.
  function parseFile(file) {
    if (!file) return Promise.reject(new Error("no_file"));
    if (file.size > MAX_BYTES) return Promise.reject(new Error("file_too_large"));
    return loadExcelJs().then(function (ExcelJS) {
      return file.arrayBuffer().then(function (raw) {
        return normalizeOpenXml(window.JSZip, raw).then(function (buf) {
          var wb = new ExcelJS.Workbook();
          return wb.xlsx.load(buf).then(function () { return parseWorkbook(ExcelJS, wb); });
        });
      });
    });
  }

  function downloadTemplate() {
    return loadExcelJs().then(function (ExcelJS) {
      var wb = buildTemplate(ExcelJS);
      return wb.xlsx.writeBuffer().then(function (buf) {
        var blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url; a.download = TEMPLATE_NAME;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        return TEMPLATE_NAME;
      });
    });
  }

  window.ITB_IMPORT = {
    SHEETS: SHEETS,
    MAX_BYTES: MAX_BYTES,
    TEMPLATE_NAME: TEMPLATE_NAME,
    cellText: cellText,
    parseBool: parseBool,
    toPayloadRow: toPayloadRow,
    parseWorkbook: parseWorkbook,
    buildTemplate: buildTemplate,
    loadExcelJs: loadExcelJs,
    normalizeOpenXml: normalizeOpenXml,
    parseFile: parseFile,
    downloadTemplate: downloadTemplate
  };
})();
