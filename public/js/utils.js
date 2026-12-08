/* THE IT BRIDGE — shared helpers (V0.2). No UI code here. */
(function () {
  var FAV_KEY = "itbridge.favorites.v1";
  var PROGRESS_KEY = "itbridge.progress.v1";
  var PAGE_SIZE = 20;
  var STATUS = [
    { key: "new", label: "Chưa học" },
    { key: "learning", label: "Đang học" },
    { key: "mastered", label: "Đã thuộc" }
  ];

  // Lowercase + strip Vietnamese diacritics (so "tim kiem" matches "tìm kiếm").
  // Must stay identical to public.fold_vi() in supabase/migrations/0001 (V0.3.2).
  function fold(s) {
    return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "d").normalize("NFC").toLowerCase().trim();
  }

  // Search by kanji/kana (exact script) or romaji / Vietnamese / ID (folded).
  function matches(w, q) {
    if (!q) return true;
    var nq = q.normalize("NFC").toLowerCase().trim();
    var vq = fold(q);
    if ([w.kanji, w.kana].some(function (x) { return x.indexOf(nq) !== -1; })) return true;
    return [w.romaji, w.meaning, w.id, w.note].some(function (x) { return fold(x).indexOf(vq) !== -1; });
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function speechSupported() {
    return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  }

  function speak(text) {
    try {
      if (!speechSupported()) return;
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "ja-JP";
      u.rate = 0.9;
      var voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      for (var i = 0; i < voices.length; i++) {
        if (/^ja/i.test(voices[i].lang)) { u.voice = voices[i]; break; }
      }
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) { /* speech unavailable: fail silently */ }
  }

  function loadJSON(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage blocked */ }
  }

  window.ITB_UTILS = {
    FAV_KEY: FAV_KEY, PROGRESS_KEY: PROGRESS_KEY, PAGE_SIZE: PAGE_SIZE, STATUS: STATUS,
    fold: fold, matches: matches, shuffle: shuffle,
    speechSupported: speechSupported, speak: speak,
    loadJSON: loadJSON, saveJSON: saveJSON
  };
})();
