/* THE IT BRIDGE — UI components (V0.2). Data lives in data/vocabulary.js. */
(function () {
  var h = React.createElement;
  var useState = React.useState, useEffect = React.useEffect, useMemo = React.useMemo;
  var D = window.ITB_DATA;
  var U = window.ITB_UTILS;
  var WORDS = D.words;

  var MODULES = [
    { id: "home", label: "Home", ready: true, desc: "Trang chủ và lộ trình học." },
    { id: "vocabulary", label: "IT Vocabulary", ready: true, desc: "Từ vựng tiếng Nhật chuyên ngành CNTT, có ví dụ thực tế, flashcard, từ liên quan và theo dõi tiến độ." },
    { id: "kaiwa", label: "IT Kaiwa", ready: false, desc: "Hội thoại tiếng Nhật trong họp dự án, code review và hỗ trợ khách hàng." },
    { id: "podcast", label: "IT Podcast", ready: false, desc: "Nghe tiếng Nhật về công nghệ kèm bản dịch và từ khóa." },
    { id: "video", label: "IT Video", ready: false, desc: "Video ngắn giải thích thuật ngữ IT bằng tiếng Nhật." },
    { id: "quiz", label: "IT Quiz", ready: false, desc: "Kiểm tra kiến thức từ vựng theo từng chủ đề." },
    { id: "mail", label: "Business Mail", ready: false, desc: "Mẫu email tiếng Nhật trong công việc IT." }
  ];

  function readHash() {
    try {
      var k = window.location.hash.replace("#", "");
      return MODULES.some(function (m) { return m.id === k; }) ? k : "home";
    } catch (e) { return "home"; }
  }

  function categoryLabel(key) {
    for (var i = 0; i < D.categories.length; i++) if (D.categories[i].key === key) return D.categories[i].label;
    return key;
  }

  /* ---------- Small components ---------- */
  function SpeakBtn(props) {
    var ok = U.speechSupported();
    return h("button", {
      className: "btn ghost" + (props.small ? " small" : ""),
      disabled: !ok,
      title: ok ? props.label : "Trình duyệt không hỗ trợ phát âm",
      onClick: function () { U.speak(props.text); }
    }, "▶ " + props.label);
  }

  function StatusSelect(props) {
    return h("div", { className: "status", role: "group", "aria-label": "Trạng thái học" },
      U.STATUS.map(function (s) {
        return h("button", {
          key: s.key,
          className: "st st-" + s.key + (props.value === s.key ? " on" : ""),
          "aria-pressed": props.value === s.key,
          onClick: function () { props.onChange(s.key); }
        }, s.label);
      }));
  }

  function Pager(props) {
    if (props.pages <= 1) return null;
    return h("nav", { className: "pager", "aria-label": "Phân trang" },
      h("button", { className: "btn ghost small", disabled: props.page <= 1, onClick: function () { props.setPage(props.page - 1); } }, "← Trước"),
      h("span", { className: "muted small" }, "Trang " + props.page + " / " + props.pages),
      h("button", { className: "btn ghost small", disabled: props.page >= props.pages, onClick: function () { props.setPage(props.page + 1); } }, "Sau →"));
  }

  /* ---------- Related vocabulary ---------- */
  function RelatedItem(props) {
    var item = props.item;
    var target = WORDS.filter(function (w) { return w.kanji === item.ja; })[0];
    var isAnt = props.tone === "ant";
    return h("div", { className: "rel-item " + props.tone },
      h("div", { className: "rel-top" },
        h("div", null,
          h("div", { className: "rel-ja" }, item.ja),
          h("div", { className: "reading" }, item.kana + "  ·  " + item.romaji)),
        isAnt && h("span", { className: "kind " + item.kind },
          item.kind === "direct" ? "Đối nghĩa trực tiếp" : "Tương phản theo ngữ cảnh")),
      h("p", { className: "rel-vi" }, h("strong", null, "Nghĩa: "), item.vi),
      h("p", { className: "rel-nuance" }, h("strong", null, "Sắc thái so với từ chính: "), item.nuance),
      h("div", { className: "example" },
        h("div", { className: "ja" }, item.example.ja),
        h("div", { className: "vi" }, item.example.vi)),
      h("div", { className: "actions" },
        h(SpeakBtn, { text: item.kana, label: "Nghe từ", small: true }),
        h(SpeakBtn, { text: item.example.ja, label: "Nghe câu", small: true }),
        target && h("button", { className: "btn ghost small", onClick: function () { props.onOpenWord(target.kanji); } },
          "Mở bài " + target.id + " →")));
  }

  function RelatedSection(props) {
    var openState = useState(false), open = openState[0], setOpen = openState[1];
    if (!props.items.length) return null;
    return h("div", { className: "rel rel-" + props.tone },
      h("button", { className: "rel-head", "aria-expanded": open, onClick: function () { setOpen(!open); } },
        h("span", { className: "rel-title" }, props.title),
        h("span", { className: "rel-count" }, props.items.length + " từ"),
        h("span", { className: "chev" }, open ? "▴" : "▾")),
      open && h("div", { className: "rel-body" },
        props.items.map(function (it, i) {
          return h(RelatedItem, { key: i, item: it, tone: props.tone, onOpenWord: props.onOpenWord });
        })));
  }

  /* ---------- Word views ---------- */
  function WordCard(props) {
    var w = props.w;
    return h("article", { className: "word" },
      h("div", { className: "word-head" },
        h("div", null,
          h("div", { className: "kanji" }, w.kanji),
          h("div", { className: "reading" }, w.kana + "  ·  " + w.romaji)),
        h("div", { className: "meta" },
          h("span", { className: "tag" }, w.id),
          h("span", { className: "tag alt" }, categoryLabel(w.category)))),
      h(StatusSelect, { value: props.status, onChange: props.onStatus }),
      h("p", { className: "meaning" }, h("strong", null, "Nghĩa: "), w.meaning),
      h("p", { className: "pos" }, w.pos),
      h("p", { className: "note" }, w.note),
      h("div", { className: "patterns" },
        h("div", { className: "label" }, "Mẫu câu thường gặp"),
        h("ul", null, w.patterns.map(function (p, i) {
          return h("li", { key: i }, h("span", { className: "pat" }, p.ja), h("span", { className: "muted small" }, " — " + p.vi));
        }))),
      h("div", { className: "example" },
        h("div", { className: "ja" }, w.example.ja),
        h("div", { className: "vi" }, w.example.vi)),
      h("div", { className: "actions" },
        h(SpeakBtn, { text: w.kana, label: "Nghe từ" }),
        h(SpeakBtn, { text: w.example.ja, label: "Nghe câu" }),
        h("button", { className: "btn ghost" + (props.fav ? " fav-on" : ""), onClick: props.onFav, "aria-pressed": props.fav },
          props.fav ? "♥ Đã lưu" : "♡ Lưu")),
      h("div", { className: "related" },
        h(RelatedSection, { tone: "syn", title: "類義語 · Từ đồng nghĩa", items: w.related.syn, onOpenWord: props.onOpenWord }),
        h(RelatedSection, { tone: "ant", title: "対義語 · Từ trái nghĩa", items: w.related.ant, onOpenWord: props.onOpenWord })));
  }

  function FlashCard(props) {
    var w = props.w;
    return h("div", { className: "flash-wrap" },
      h("div", { className: "flash-meta" }, props.pos + " / " + props.total + "  ·  Nhấn thẻ hoặc Space để lật, ← → để chuyển"),
      h("div", {
        className: "flash", role: "button", tabIndex: 0, "aria-label": "Lật thẻ",
        onClick: props.onFlip,
        onKeyDown: function (e) { if (e.key === "Enter") { e.preventDefault(); props.onFlip(); } }
      },
        props.flipped
          ? h("div", { className: "face" },
              h("div", { className: "reading big" }, w.kana),
              h("div", { className: "reading" }, w.romaji),
              h("p", { className: "meaning" }, w.meaning),
              h("p", { className: "pos" }, w.pos + " · " + categoryLabel(w.category)),
              h("div", { className: "example" },
                h("div", { className: "ja" }, w.example.ja),
                h("div", { className: "vi" }, w.example.vi)))
          : h("div", { className: "face" },
              h("div", { className: "kanji huge" }, w.kanji),
              h("div", { className: "muted" }, w.id))),
      h(StatusSelect, { value: props.status, onChange: props.onStatus }),
      h("div", { className: "flash-ctrl" },
        h("button", { className: "btn ghost", onClick: props.onPrev }, "← Trước"),
        h(SpeakBtn, { text: w.kana, label: "Nghe" }),
        h("button", { className: "btn ghost" + (props.fav ? " fav-on" : ""), onClick: props.onFav }, props.fav ? "♥ Đã lưu" : "♡ Lưu"),
        h("button", { className: "btn primary", onClick: props.onNext }, "Tiếp →")));
  }

  /* ---------- Vocabulary page ---------- */
  function Vocabulary(props) {
    var favs = props.favs, progress = props.progress;
    var qState = useState(""), q = qState[0], setQ = qState[1];
    var catState = useState("all"), category = catState[0], setCategory = catState[1];
    var stState = useState("all"), statusF = stState[0], setStatusF = stState[1];
    var favState = useState("all"), favF = favState[0], setFavF = favState[1];
    var modeState = useState("list"), mode = modeState[0], setMode = modeState[1];
    var pageState = useState(1), page = pageState[0], setPage = pageState[1];
    var idxState = useState(0), idx = idxState[0], setIdx = idxState[1];
    var flipState = useState(false), flipped = flipState[0], setFlipped = flipState[1];
    var seedState = useState(0), seed = seedState[0], setSeed = seedState[1];

    function statusOf(id) { return progress[id] || "new"; }

    var filtered = useMemo(function () {
      return WORDS.filter(function (w) {
        return U.matches(w, q)
          && (category === "all" || w.category === category)
          && (statusF === "all" || statusOf(w.id) === statusF)
          && (favF === "all" || favs.indexOf(w.id) !== -1);
      });
    }, [q, category, statusF, favF, favs, progress]);

    var deck = useMemo(function () { return seed ? U.shuffle(filtered) : filtered; }, [filtered, seed]);

    var pages = Math.max(1, Math.ceil(deck.length / U.PAGE_SIZE));
    var curPage = Math.min(page, pages);
    var pageItems = deck.slice((curPage - 1) * U.PAGE_SIZE, curPage * U.PAGE_SIZE);
    var cur = Math.min(idx, Math.max(deck.length - 1, 0));
    var favCount = WORDS.filter(function (w) { return favs.indexOf(w.id) !== -1; }).length;

    function resetView() { setPage(1); setIdx(0); setFlipped(false); }

    // Keyboard navigation in flashcard mode
    useEffect(function () {
      if (mode !== "card" || deck.length === 0) return;
      var n = deck.length;
      function onKey(e) {
        if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        if (e.key === "ArrowRight") { setIdx((cur + 1) % n); setFlipped(false); }
        else if (e.key === "ArrowLeft") { setIdx((cur - 1 + n) % n); setFlipped(false); }
        else if (e.key === " ") { e.preventDefault(); setFlipped(function (f) { return !f; }); }
      }
      window.addEventListener("keydown", onKey);
      return function () { window.removeEventListener("keydown", onKey); };
    }, [mode, deck.length, cur]);

    // Jump from a related word to its own lesson (matched by kanji)
    function openWord(kanji) {
      setQ(kanji); setCategory("all"); setStatusF("all"); setFavF("all");
      setMode("list"); setSeed(0); resetView();
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {}
    }

    function changePage(p) {
      setPage(p);
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {}
    }

    var body;
    if (deck.length === 0) {
      body = h("div", { className: "empty" },
        favF === "fav" && !q
          ? "Bạn chưa lưu từ nào. Nhấn ♡ Lưu để thêm vào danh sách yêu thích."
          : "Không có từ phù hợp với bộ lọc hiện tại. Thử bỏ bớt bộ lọc hoặc tìm bằng romaji, tiếng Nhật, tiếng Việt.");
    } else if (mode === "list") {
      body = h("div", null,
        h("div", { className: "list" }, pageItems.map(function (w) {
          return h(WordCard, {
            key: w.id, w: w, fav: favs.indexOf(w.id) !== -1, status: statusOf(w.id),
            onFav: function () { props.toggleFav(w.id); },
            onStatus: function (s) { props.setStatus(w.id, s); },
            onOpenWord: openWord
          });
        })),
        h("div", { className: "pager-wrap" },
          h(Pager, { page: curPage, pages: pages, setPage: changePage })));
    } else {
      var w = deck[cur];
      body = h(FlashCard, {
        w: w, pos: cur + 1, total: deck.length, flipped: flipped,
        status: statusOf(w.id),
        onStatus: function (s) { props.setStatus(w.id, s); },
        onFlip: function () { setFlipped(function (f) { return !f; }); },
        onPrev: function () { setIdx((cur - 1 + deck.length) % deck.length); setFlipped(false); },
        onNext: function () { setIdx((cur + 1) % deck.length); setFlipped(false); },
        fav: favs.indexOf(w.id) !== -1,
        onFav: function () { props.toggleFav(w.id); }
      });
    }

    return h("div", { className: "wrap" },
      h("div", { className: "page-head" },
        h("p", { className: "eyebrow" }, "Module 01"),
        h("h2", null, "IT Vocabulary"),
        h("p", { className: "muted" }, "Từ vựng tiếng Nhật thường gặp trong công việc IT, kèm mẫu câu, ví dụ và từ liên quan.")),
      h("div", { className: "toolbar" },
        h("label", { className: "search" },
          h("span", { className: "sr" }, "Tìm kiếm từ vựng"),
          h("input", {
            type: "search",
            placeholder: "Tìm theo 漢字, ひらがな, romaji hoặc tiếng Việt…",
            value: q,
            onChange: function (e) { setQ(e.target.value); resetView(); }
          })),
        h("div", { className: "seg", role: "group", "aria-label": "Chế độ hiển thị" },
          [["list", "Danh sách"], ["card", "Flashcard"]].map(function (m) {
            return h("button", {
              key: m[0], className: mode === m[0] ? "on" : "", "aria-pressed": mode === m[0],
              onClick: function () { setMode(m[0]); resetView(); }
            }, m[1]);
          }))),
      h("div", { className: "filters" },
        h("div", { className: "selects" },
          h("select", {
            className: "select", "aria-label": "Lọc theo lĩnh vực", value: category,
            onChange: function (e) { setCategory(e.target.value); resetView(); }
          },
            h("option", { value: "all" }, "Mọi lĩnh vực"),
            D.categories.map(function (c) { return h("option", { key: c.key, value: c.key }, c.label); })),
          h("select", {
            className: "select", "aria-label": "Lọc theo trạng thái", value: statusF,
            onChange: function (e) { setStatusF(e.target.value); resetView(); }
          },
            h("option", { value: "all" }, "Mọi trạng thái"),
            U.STATUS.map(function (s) { return h("option", { key: s.key, value: s.key }, s.label); }))),
        h("div", { className: "chips" },
          h("button", { className: "chip" + (favF === "all" ? " on" : ""), onClick: function () { setFavF("all"); resetView(); } }, "Tất cả"),
          h("button", { className: "chip" + (favF === "fav" ? " on" : ""), onClick: function () { setFavF("fav"); resetView(); } }, "♥ Yêu thích (" + favCount + ")"),
          mode === "card" && h("button", { className: "chip", onClick: function () { setSeed(seed + 1); resetView(); } }, "⇄ Xáo trộn"),
          h("span", { className: "count muted small" }, deck.length + " từ"))),
      body);
  }

  /* ---------- Home (stats computed from data + progress) ---------- */
  function Home(props) {
    var total = WORDS.length;
    var mastered = WORDS.filter(function (w) { return props.progress[w.id] === "mastered"; }).length;
    var learning = WORDS.filter(function (w) { return props.progress[w.id] === "learning"; }).length;
    var relatedCount = WORDS.reduce(function (n, w) { return n + w.related.syn.length + w.related.ant.length; }, 0);
    var pct = total ? Math.round((mastered / total) * 100) : 0;

    return h("div", { className: "wrap" },
      h("section", { className: "hero" },
        h("p", { className: "eyebrow" }, "Nền tảng học tiếng Nhật miễn phí cho kỹ sư IT Việt Nam"),
        h("h1", null, "THE IT BRIDGE", h("br"), h("span", null, "Speak IT. Work Smart.")),
        h("p", { className: "lead" }, "Học tiếng Nhật qua thuật ngữ và tình huống công việc IT thực tế: từ họp dự án, review tài liệu đến xử lý sự cố."),
        h("div", { className: "hero-actions" },
          h("button", { className: "btn primary", onClick: function () { props.go("vocabulary"); } }, "Bắt đầu với IT Vocabulary"),
          h("span", { className: "hint" }, total + " từ vựng · Miễn phí · Không cần đăng ký"))),
      h("section", { className: "stats" },
        h("div", { className: "stat" }, h("strong", null, String(total)), h("span", null, "từ vựng IT")),
        h("div", { className: "stat" }, h("strong", null, mastered + " / " + total), h("span", null, "đã thuộc (" + pct + "%)")),
        h("div", { className: "stat" }, h("strong", null, String(learning)), h("span", null, "đang học")),
        h("div", { className: "stat" }, h("strong", null, String(relatedCount)), h("span", null, "từ liên quan"))),
      h("h2", { className: "section-title" }, "Lộ trình học"),
      h("div", { className: "grid" },
        MODULES.filter(function (m) { return m.id !== "home"; }).map(function (m) {
          return h("article", { key: m.id, className: "mod-card" + (m.ready ? "" : " is-soon") },
            h("div", { className: "mod-top" },
              h("h3", null, m.label),
              m.ready ? h("span", { className: "badge live" }, "Đang mở") : h("span", { className: "badge" }, "Coming Soon")),
            h("p", null, m.desc),
            h("button", { className: "btn " + (m.ready ? "primary" : "ghost"), onClick: function () { props.go(m.id); } },
              m.ready ? "Mở module" : "Xem thông tin"));
        })));
  }

  function ComingSoon(props) {
    var mod = props.mod;
    return h("div", { className: "wrap" },
      h("div", { className: "soon-box" },
        h("span", { className: "badge" }, "Coming Soon"),
        h("h2", null, mod.label),
        h("p", { className: "muted" }, mod.desc),
        h("p", { className: "muted small" }, "Module này sẽ được phát triển trong các phiên bản tiếp theo."),
        h("button", { className: "btn primary", onClick: function () { props.go("vocabulary"); } }, "Học IT Vocabulary trước")));
  }

  /* ---------- App shell ---------- */
  function App() {
    var viewState = useState(readHash), view = viewState[0], setView = viewState[1];
    var favState = useState(function () { return U.loadJSON(U.FAV_KEY, []); }), favs = favState[0], setFavs = favState[1];
    var progState = useState(function () { return U.loadJSON(U.PROGRESS_KEY, {}); }), progress = progState[0], setProgress = progState[1];

    useEffect(function () { U.saveJSON(U.FAV_KEY, favs); }, [favs]);
    useEffect(function () { U.saveJSON(U.PROGRESS_KEY, progress); }, [progress]);

    useEffect(function () {
      function onHash() { setView(readHash()); }
      window.addEventListener("hashchange", onHash);
      return function () { window.removeEventListener("hashchange", onHash); };
    }, []);

    function go(id) {
      setView(id);
      try { window.location.hash = id; } catch (e) {}
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {}
    }

    function toggleFav(id) {
      setFavs(function (p) { return p.indexOf(id) !== -1 ? p.filter(function (x) { return x !== id; }) : p.concat([id]); });
    }

    function setStatus(id, s) {
      setProgress(function (p) {
        var next = {};
        for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) next[k] = p[k];
        if (s === "new") delete next[id]; else next[id] = s;
        return next;
      });
    }

    var page;
    if (view === "home") page = h(Home, { go: go, progress: progress });
    else if (view === "vocabulary") page = h(Vocabulary, { favs: favs, progress: progress, toggleFav: toggleFav, setStatus: setStatus });
    else page = h(ComingSoon, { mod: MODULES.filter(function (m) { return m.id === view; })[0], go: go });

    return h(React.Fragment, null,
      h("header", { className: "top" },
        h("div", { className: "wrap" },
          h("button", { className: "brand", onClick: function () { go("home"); }, "aria-label": "THE IT BRIDGE — trang chủ" },
            h("div", { className: "logo" }, "IB"),
            h("div", null,
              h("div", { className: "brand-name" }, "THE IT BRIDGE"),
              h("div", { className: "tagline" }, "Speak IT. Work Smart."))),
          h("nav", { className: "menu", "aria-label": "Điều hướng chính" },
            MODULES.map(function (m) {
              return h("button", {
                key: m.id,
                className: "navbtn" + (view === m.id ? " active" : ""),
                onClick: function () { go(m.id); },
                "aria-current": view === m.id ? "page" : undefined
              }, m.label, !m.ready && h("span", { className: "soon", title: "Coming Soon" }, "Soon"));
            })))),
      h("main", null, page),
      h("footer", { className: "foot" },
        h("div", { className: "wrap" }, "THE IT BRIDGE · Miễn phí cho cộng đồng IT Việt Nam · Speak IT. Work Smart.")));
  }

  ReactDOM.createRoot(document.getElementById("root")).render(h(App));
})();
