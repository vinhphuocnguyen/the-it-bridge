// V0.3.4.0 BUG-UI-001 — WCAG 2.x contrast audit for every visible text node in the real page.
// Runs inside headless Chrome. For each element with its own text, the text colour is compared with the
// effective background (alpha-composited over the page background, walking up the ancestors). Gradient
// backgrounds are checked against every colour stop, and the worst case counts.
// Thresholds (WCAG 2.1 SC 1.4.3): normal text 4.5:1; large text (>= 24px, or >= 18.66px bold) 3:1.

const AUDIT_SRC = `(() => {
  const PAGE_BG = { r: 255, g: 255, b: 255, a: 1 };
  function parse(c) {
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  // Colours are {r,g,b,a}. Result is an [r,g,b] array (opaque).
  function over(top, below) {
    const a = top.a;
    const bb = Array.isArray(below) ? below : [below.r, below.g, below.b];
    return [top.r * a + bb[0] * (1 - a), top.g * a + bb[1] * (1 - a), top.b * a + bb[2] * (1 - a)];
  }
  function lum(rgb) {
    const c = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) {
    const la = lum(a), lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  // Background layers from the element up to the page, painted bottom-up.
  function backdrop(el) {
    const layers = [];
    let n = el;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      const bc = parse(cs.backgroundColor);
      if (bc && bc.a > 0) layers.push({ col: bc, img: cs.backgroundImage });
      if (cs.backgroundImage && cs.backgroundImage !== "none") layers.push({ img: cs.backgroundImage, col: null });
      n = n.parentElement;
    }
    return layers;
  }
  function bgCandidates(el) {
    // Returns a list of candidate background colours (RGB). Multiple candidates when a gradient is present.
    const layers = backdrop(el);
    const base = PAGE_BG;
    // Composite bottom-up. Gradient layers contribute each colour stop as a separate candidate.
    const stops = [];
    for (const L of layers) if (L.img && L.img !== "none") {
      const found = (L.img.match(/rgba?\\([^)]+\\)|#[0-9a-fA-F]{6}/g) || []).map((c) => c.startsWith("#") ? {
        r: parseInt(c.slice(1, 3), 16), g: parseInt(c.slice(3, 5), 16), b: parseInt(c.slice(5, 7), 16), a: 1 } : parse(c));
      stops.push(...found.filter(Boolean));
    }
    const solid = layers.filter((L) => L.col && !(L.img && L.img !== "none")).map((L) => L.col);
    let cur = base;
    for (let i = solid.length - 1; i >= 0; i--) cur = over(solid[i], cur);
    if (stops.length === 0) return [Array.isArray(cur) ? cur : [cur.r, cur.g, cur.b]];
    return stops.map((s) => over(s, cur));
  }
  function visible(el) {
    const r = el.getClientRects();
    if (!r.length) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    if (parseFloat(cs.opacity) === 0) return false;
    return true;
  }
  const out = { checked: 0, failures: [] };
  const all = Array.from(document.querySelectorAll("body *"));
  for (const el of all) {
    if (el.closest("script,style,noscript,svg")) continue;
    const own = Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own.length) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    if (!fg) { out.failures.push({ text: own.map((n) => n.textContent.trim()).join(' ').slice(0, 60), reason: 'unparsed colour ' + cs.color }); continue; }
    const size = parseFloat(cs.fontSize);
    const bold = parseInt(cs.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    // Text is painted over its own background; the element's own text colour is the foreground.
    const fgRgb = [fg.r, fg.g, fg.b];
    const cands = bgCandidates(el);
    let worst = null;
    for (const bg of cands) {
      const fgOver = fg.a < 1 ? over(fg, bg) : fgRgb;
      const rt = ratio(fgOver, bg);
      // A non-finite ratio means the colour could not be computed. That counts as a failure, never a pass.
      const score = isFinite(rt) ? rt : 0;
      if (!worst || score < worst.ratio) worst = { ratio: score, bg: bg.map((v) => Math.round(v)) };
    }
    out.checked++;
    if (worst && worst.ratio < need) {
      out.failures.push({
        text: own.map((n) => n.textContent.trim()).join(" ").slice(0, 60),
        tag: el.tagName.toLowerCase(), cls: (el.className && el.className.baseVal === undefined ? el.className : "").toString().slice(0, 60),
        fg: [fg.r, fg.g, fg.b], bg: worst.bg, ratio: Math.round(worst.ratio * 100) / 100, need, size, bold
      });
    }
  }
  return out;
})()`;

async function auditContrast(page) {
  return page.evaluate(AUDIT_SRC);
}

module.exports = { auditContrast };
