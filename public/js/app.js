/* THE IT BRIDGE — UI (V0.3). Data goes through window.ITB_API only. */
(function () {
  var h = React.createElement;
  var useState = React.useState, useEffect = React.useEffect, useMemo = React.useMemo, useRef = React.useRef;
  var U = window.ITB_UTILS;
  var API = window.ITB_API;
  var ITB_ACCOUNT = window.ITB_ACCOUNT;
  var PAGE_SIZE = U.PAGE_SIZE;

  // Header navigation (V0.3.3.2, UI-001/UI-007): exactly six items, Japanese labels, outline icons.
  // Only IT語彙 is active. Route ids are unchanged so existing links and tests keep working.
  var MODULES = [
    { id: "vocabulary", label: "IT語彙", icon: "book", ready: true, desc: "Từ vựng tiếng Nhật chuyên ngành CNTT, có ví dụ thực tế, flashcard, từ liên quan và theo dõi tiến độ." },
    { id: "podcast", label: "ITポッドキャスト", icon: "headphones", ready: false, desc: "Nghe tiếng Nhật về công nghệ kèm bản dịch và từ khóa." },
    { id: "shiryou", label: "IT資料", icon: "files", ready: false, desc: "Tài liệu tiếng Nhật trong công việc IT." },
    { id: "culture", label: "日本のIT文化", icon: "sakura", ready: false, desc: "Văn hóa làm việc IT tại Nhật Bản." },
    { id: "game", label: "ITゲーム", icon: "gamepad", ready: false, desc: "Trò chơi học thuật ngữ IT. Chưa có gameplay trong phiên bản này." },
    { id: "ranking", label: "ランキング", icon: "trophy", ready: false, desc: "Xếp hạng dựa trên kết quả game đã được xác thực. Chưa có tính điểm trong phiên bản này." }
  ];

  // Outline icons, Lucide-inspired (hand-drawn paths, 24x24 grid, stroke only). Shapes are [tag, attrs].
  var SAKURA_PETALS = [0, 72, 144, 216, 288].map(function (deg) {
    return ["path", { d: "M12 12C9 9 9 4 12 3c3 1 3 6 0 9z", transform: "rotate(" + deg + " 12 12)" }];
  });
  var ICON_SHAPES = {
    book: [["path", { d: "M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" }], ["path", { d: "M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" }]],
    headphones: [["path", { d: "M3 14v-2a9 9 0 0 1 18 0v2" }], ["rect", { x: 3, y: 14, width: 4, height: 6, rx: 1 }], ["rect", { x: 17, y: 14, width: 4, height: 6, rx: 1 }]],
    files: [["path", { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" }], ["path", { d: "M14 2v6h6" }], ["path", { d: "M8 13h8M8 17h8" }]],
    sakura: SAKURA_PETALS.concat([["circle", { cx: 12, cy: 12, r: 1.5 }]]),
    gamepad: [["rect", { x: 2, y: 7, width: 20, height: 12, rx: 4 }], ["path", { d: "M6 11v4M4 13h4M15 12h2M16.5 10.5v3" }]],
    trophy: [["path", { d: "M8 21h8M12 17v4" }], ["path", { d: "M7 4h10v5a5 5 0 0 1-10 0z" }], ["path", { d: "M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3" }]],
    heart: [["path", { d: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" }]],
    user: [["circle", { cx: 12, cy: 8, r: 4 }], ["path", { d: "M4 21c0-4 3.6-7 8-7s8 3 8 7" }]]
  };
  function Icon(props) {
    var shapes = ICON_SHAPES[props.name] || [];
    var cls = "ico" + (props.cls ? " " + props.cls : "");
    return h("svg", { className: cls, viewBox: "0 0 24 24", width: 22, height: 22, fill: "none", stroke: "currentColor",
      strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false" },
      shapes.map(function (s, i) { return h(s[0], Object.assign({ key: i }, s[1])); }));
  }
  var ROUTES = ["home", "login", "signup", "forgot", "reset", "terms", "privacy", "admin", "admin-add", "admin-edit", "admin-import",
    "profile-setup", "my-profile", "my-learning"].concat(MODULES.map(function (m) { return m.id; }));

  function readHash() {
    try {
      var k = window.location.hash.replace("#", "");
      return ROUTES.indexOf(k) !== -1 ? k : "home";
    } catch (e) { return "home"; }
  }

  var ERRORS = {
    NOT_CONFIGURED: "Chưa kết nối cơ sở dữ liệu. Cần cấu hình js/config.js.",
    SDK_MISSING: "Không tải được thư viện Supabase. Kiểm tra kết nối mạng.",
    FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
    DUPLICATE_CODE: "Mã từ vựng đã tồn tại. Hãy dùng mã khác.",
    INVALID_DATA: "Dữ liệu không hợp lệ. Kiểm tra lại các trường bắt buộc và độ dài.",
    LIMIT: "Mỗi từ tối đa 3 từ đồng nghĩa và 3 từ trái nghĩa/tương phản."
  };
  function errText(e, fallback) {
    var code = e && e.code;
    if (code && ERRORS[code]) return ERRORS[code];
    return (e && e.message && code === "AUTH") ? e.message : (fallback || "Có lỗi xảy ra. Vui lòng thử lại.");
  }

  /* ---------- Shared small components ---------- */
  function SpeakBtn(props) {
    var ok = U.speechSupported();
    return h("button", {
      className: "btn ghost" + (props.small ? " small" : ""), disabled: !ok,
      title: ok ? props.label : "Trình duyệt không hỗ trợ phát âm",
      onClick: function () { U.speak(props.text); }
    }, "▶ " + props.label);
  }

  function StatusSelect(props) {
    return h("div", { className: "status", role: "group", "aria-label": "Trạng thái học" },
      U.STATUS.map(function (s) {
        return h("button", {
          key: s.key, className: "st st-" + s.key + (props.value === s.key ? " on" : ""),
          "aria-pressed": props.value === s.key, onClick: function () { props.onChange(s.key); }
        }, s.label);
      }));
  }

  // V0.3.4.1: numbered pages around the current page (window of 5), plus previous/next.
  function Pager(props) {
    if (props.pages <= 1) return null;
    var from = Math.max(1, Math.min(props.page - 2, props.pages - 4));
    var to = Math.min(props.pages, from + 4);
    var nums = [];
    for (var p = from; p <= to; p++) nums.push(p);
    return h("nav", { className: "pager", "aria-label": "Phân trang" },
      h("button", { className: "btn ghost small", disabled: props.page <= 1, onClick: function () { props.setPage(props.page - 1); } }, "← Trước"),
      nums.map(function (n) {
        return h("button", {
          key: n, className: "btn ghost small" + (n === props.page ? " on" : ""),
          "aria-current": n === props.page ? "page" : undefined,
          "aria-label": "Trang " + n,
          onClick: function () { props.setPage(n); }
        }, String(n));
      }),
      h("span", { className: "muted small" }, "Trang " + props.page + " / " + props.pages),
      h("button", { className: "btn ghost small", disabled: props.page >= props.pages, onClick: function () { props.setPage(props.page + 1); } }, "Sau →"));
  }

  function Notice(props) {
    return h("div", { className: "notice " + (props.tone || "info"), role: props.tone === "error" ? "alert" : "status" },
      props.children);
  }

  function categoryLabel(categories, key) {
    for (var i = 0; i < categories.length; i++) if (categories[i].id === key) return categories[i].name;
    return key || "";
  }

  /* ---------- Related vocabulary ---------- */
  function RelatedItem(props) {
    var item = props.item;
    var target = item.link; // target code from the embedded select; empty when the target is not visible
    var isAnt = props.tone === "ant";
    return h("div", { className: "rel-item" },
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
        h(SpeakBtn, { text: item.example.ja, label: "Nghe câu", small: true }),
        h("div", { className: "vi" }, item.example.vi)),
      h("div", { className: "actions" },
        h(SpeakBtn, { text: item.kana, label: "Nghe từ", small: true }),
        target && h("button", { className: "btn ghost small", onClick: function () { props.onOpenWord(item.ja); } },
          "Mở bài " + target + " →")));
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
          h("span", { className: "tag alt" }, categoryLabel(props.categories, w.category)))),
      h(StatusSelect, { value: props.status, onChange: props.onStatus }),
      h("p", { className: "meaning" }, h("strong", null, "Nghĩa: "), w.meaning),
      h("p", { className: "pos" }, w.pos),
      w.usage && h("p", { className: "usage" }, h("strong", null, "Cách dùng: "), w.usage),
      w.nuance && h("p", { className: "nuance" }, h("strong", null, "Sắc thái: "), w.nuance),
      h("p", { className: "note" }, w.note),
      w.patterns.length > 0 && h("div", { className: "patterns" },
        h("div", { className: "label" }, "Mẫu câu thường gặp"),
        h("ul", null, w.patterns.map(function (p, i) {
          return h("li", { key: i }, h("span", { className: "pat" }, p.ja), h("span", { className: "muted small" }, " — " + p.vi),
            " ", h(SpeakBtn, { text: p.ja, label: "Nghe mẫu", small: true }));
        }))),
      // V0.3.4.0 (BUG-UI-001 final): every imported example is shown, each with its own speak button.
      w.examples && w.examples.length > 0 && h("div", { className: "examples" },
        w.examples.map(function (ex, i) {
          return h("div", { className: "example", key: i },
            h("div", { className: "ja" }, ex.ja),
            h(SpeakBtn, { text: ex.ja, label: "Nghe câu", small: true }),
            h("div", { className: "vi" }, ex.vi));
        })),
      h("div", { className: "actions" },
        h(SpeakBtn, { text: w.kana, label: "Nghe từ" }),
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
              h("p", { className: "pos" }, w.pos + " · " + categoryLabel(props.categories, w.category)),
              w.examples && w.examples.length > 0 && h("div", { className: "examples" },
                w.examples.map(function (ex, i) {
                  return h("div", { className: "example", key: i },
                    h("div", { className: "ja" }, ex.ja),
                    h("div", { className: "vi" }, ex.vi));
                })))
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

  /* ---------- Vocabulary page (public, DB-backed) ---------- */
  function Vocabulary(props) {
    var categories = props.categories, favs = props.favs, progress = props.progress;
    // qIn is what the user typed; q is the debounced value (300 ms) that the server query uses.
    var qInS = useState(""), qIn = qInS[0], setQIn = qInS[1];
    var qS = useState(""), q = qS[0], setQ = qS[1];
    var jlS = useState("all"), jlpt = jlS[0], setJlpt = jlS[1];
    var catS = useState("all"), category = catS[0], setCategory = catS[1];
    var stS = useState("all"), statusF = stS[0], setStatusF = stS[1];
    var favS = useState("all"), favF = favS[0], setFavF = favS[1];
    var modeS = useState("list"), mode = modeS[0], setMode = modeS[1];
    var pageS = useState(1), page = pageS[0], setPage = pageS[1];
    var idxS = useState(0), idx = idxS[0], setIdx = idxS[1];
    var flipS = useState(false), flipped = flipS[0], setFlipped = flipS[1];
    var seedS = useState(0), seed = seedS[0], setSeed = seedS[1];
    var tickS = useState(0), tick = tickS[0], setTick = tickS[1];
    var listS = useState({ rows: [], total: 0, loading: true, error: null }), list = listS[0], setList = listS[1];

    function statusOf(id) { return progress[id] || "new"; }

    // Favourites and progress live in LocalStorage, so the browser turns them into code lists for the server.
    var nonNew = Object.keys(progress).filter(function (c) { return progress[c] && progress[c] !== "new"; });
    var include = null, exclude = null;
    if (statusF === "learning" || statusF === "mastered") {
      include = Object.keys(progress).filter(function (c) { return progress[c] === statusF; });
    }
    if (statusF === "new") exclude = nonNew;
    if (favF === "fav") include = (include || favs.slice()).filter(function (c) { return favs.indexOf(c) !== -1; });
    var incKey = include ? include.join(",") : "*";
    var excKey = exclude ? exclude.join(",") : "-";

    function resetView() { setPage(1); setIdx(0); setFlipped(false); }

    // Debounce: the server query runs 300 ms after the last keystroke, and a new search resets to page 1.
    useEffect(function () {
      var t = setTimeout(function () {
        if (qIn !== q) { setQ(qIn); setPage(1); setIdx(0); setFlipped(false); }
      }, 300);
      return function () { clearTimeout(t); };
    }, [qIn]);

    // List and flashcard modes: one server page (20 records) at a time. A stale response never overwrites a newer one.
    useEffect(function () {
      var alive = true;
      setList(function (s) { return Object.assign({}, s, { loading: true, error: null }); });
      API.fetchVocabularyPage({ search: q, category: category, jlpt: jlpt, include: include, exclude: exclude, page: page, pageSize: PAGE_SIZE })
        .then(function (r) {
          if (!alive) return;
          if (props.onRows) props.onRows(r.rows);
          setList({ rows: r.rows, total: r.total, totalPages: r.totalPages, loading: false, error: null });
          // The server clamps out-of-range pages; follow it so the pager shows the page actually displayed.
          if (r.page !== page) setPage(r.page);
        })
        .catch(function (x) { if (alive) setList({ rows: [], total: 0, loading: false, error: x.code || "UNKNOWN" }); });
      return function () { alive = false; };
    }, [mode, q, category, jlpt, incKey, excKey, page, tick]);

    // Flashcards use the same 20-record pages as the list. Shuffle reorders only the current page.
    var cards = useMemo(function () { return seed ? U.shuffle(list.rows) : list.rows; }, [list.rows, seed]);
    var pages = Math.max(1, list.totalPages || Math.ceil(list.total / PAGE_SIZE));
    var curPage = Math.min(page, pages);
    var cur = Math.min(idx, Math.max(cards.length - 1, 0));
    var favCount = favs.length;
    var hasFilter = !!q || category !== "all" || jlpt !== "all" || statusF !== "all" || favF !== "all";

    // Flashcard navigation crosses page boundaries: the next page loads when the last card is passed.
    function cardNext() {
      if (cur + 1 < cards.length) { setIdx(cur + 1); setFlipped(false); return; }
      if (curPage < pages) { setPage(curPage + 1); setIdx(0); setFlipped(false); }
    }
    function cardPrev() {
      if (cur > 0) { setIdx(cur - 1); setFlipped(false); return; }
      if (curPage > 1) { setPage(curPage - 1); setIdx(PAGE_SIZE - 1); setFlipped(false); }
    }
    useEffect(function () {
      if (mode !== "card" || cards.length === 0) return undefined;
      function onKey(e) {
        if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        if (e.key === "ArrowRight") cardNext();
        else if (e.key === "ArrowLeft") cardPrev();
        else if (e.key === " ") { e.preventDefault(); setFlipped(function (f) { return !f; }); }
      }
      window.addEventListener("keydown", onKey);
      return function () { window.removeEventListener("keydown", onKey); };
    }, [mode, cards.length, cur, curPage, pages]);

    function openWord(kanji) {
      setQIn(kanji); setQ(kanji); setJlpt("all"); setCategory("all"); setStatusF("all"); setFavF("all");
      setMode("list"); setSeed(0); resetView();
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {}
    }

    function changePage(p) {
      setPage(p);
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {}
    }

    var body;
    if (list.loading && list.rows.length === 0) {
      body = h("div", { className: "empty" }, "Đang tải từ vựng…");
    } else if (list.error) {
      body = h(Notice, { tone: "error" },
        h("span", null, errText({ code: list.error }, "Không tải được từ vựng.")), " ",
        h("button", { className: "btn ghost small", onClick: function () { setTick(tick + 1); } }, "Thử lại"));
    } else if (list.total === 0) {
      body = h("div", { className: "empty" },
        !hasFilter && !favs.length && statusF === "all"
          ? "Chưa có từ vựng nào được công khai."
          : favF === "fav" && !q
            ? "Bạn chưa lưu từ nào. Nhấn ♡ Lưu để thêm vào danh sách yêu thích."
            : "Không có từ phù hợp với bộ lọc hiện tại. Thử bỏ bớt bộ lọc hoặc tìm bằng romaji, tiếng Nhật, tiếng Việt.");
    } else if (mode === "list") {
      body = h("div", null,
        h("div", { className: "list" }, list.rows.map(function (w) {
          return h(WordCard, {
            key: w.id, w: w, categories: categories, fav: favs.indexOf(w.id) !== -1, status: statusOf(w.id),
            onFav: function () { props.toggleFav(w.id); },
            onStatus: function (s) { props.setStatus(w.id, s); },
            onOpenWord: openWord
          });
        })),
        h("div", { className: "pager-wrap" }, h(Pager, { page: curPage, pages: pages, setPage: changePage })));
    } else {
      var w = cards[cur];
      body = w ? h(FlashCard, {
        w: w, categories: categories, pos: (curPage - 1) * PAGE_SIZE + cur + 1, total: list.total, flipped: flipped,
        status: statusOf(w.id),
        onStatus: function (s) { props.setStatus(w.id, s); },
        onFlip: function () { setFlipped(function (f) { return !f; }); },
        onPrev: cardPrev,
        onNext: cardNext,
        fav: favs.indexOf(w.id) !== -1,
        onFav: function () { props.toggleFav(w.id); }
      }) : h("div", { className: "empty" }, "Đang tải từ vựng…");
    }

    return h("div", { className: "wrap" },
      h("div", { className: "page-head" },
        h("p", { className: "eyebrow" }, "Module 01"),
        h("h2", null, "IT語彙"),
        h("p", { className: "muted" }, "Từ vựng tiếng Nhật thường gặp trong công việc IT, kèm mẫu câu, ví dụ và từ liên quan.")),
      h("div", { className: "toolbar" },
        h("label", { className: "search" },
          h("span", { className: "sr" }, "Tìm kiếm từ vựng"),
          h("input", {
            type: "search", placeholder: "Tìm theo 漢字, ひらがな, romaji hoặc tiếng Việt…", value: qIn,
            onChange: function (e) { setQIn(e.target.value); }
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
            categories.map(function (c) { return h("option", { key: c.id, value: c.id }, c.name); })),
          h("select", {
            className: "select", "aria-label": "Lọc theo cấp độ JLPT", value: jlpt,
            onChange: function (e) { setJlpt(e.target.value); resetView(); }
          },
            h("option", { value: "all" }, "Mọi cấp JLPT"),
            ["N5", "N4", "N3", "N2", "N1"].map(function (l) { return h("option", { key: l, value: l }, l); })),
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
          h("span", { className: "count muted small" }, (list.loading ? "…" : list.total) + " từ"))),
      body);
  }

  /* ---------- Home (stats computed from DB + progress) ---------- */
  function Home(props) {
    var sv = props.stats || null;
    var total = sv ? sv.total : 0;
    var mastered = sv ? sv.mastered : 0;
    var learning = sv ? sv.learning : 0;
    var relatedCount = sv ? sv.related : 0;
    var pct = total ? Math.round((mastered / total) * 100) : 0;
    var dash = props.stats === null ? "—" : null;

    return h("div", { className: "wrap" },
      h("section", { className: "hero" },
        h("p", { className: "eyebrow" }, "Nền tảng học tiếng Nhật miễn phí cho kỹ sư IT Việt Nam"),
        h("h1", null, "THE IT BRIDGE", h("br"), h("span", null, "Speak IT. Work Smart.")),
        h("p", { className: "lead" }, "Học tiếng Nhật qua thuật ngữ và tình huống công việc IT thực tế: từ họp dự án, review tài liệu đến xử lý sự cố."),
        h("div", { className: "hero-actions" },
          h("button", { className: "btn primary", onClick: function () { props.go("vocabulary"); } }, "Bắt đầu với IT語彙"),
          h("span", { className: "hint" }, (dash || total) + " từ vựng · Miễn phí · Không cần đăng ký để học"))),
      !props.configured && h(Notice, { tone: "warn" }, "Chưa kết nối cơ sở dữ liệu. Cần điền SUPABASE_URL và SUPABASE_PUBLISHABLE_KEY trong js/config.js."),
      props.statsErr && props.configured && h(Notice, { tone: "error" }, "Không tải được thống kê. Vui lòng tải lại trang."),
      h("section", { className: "stats" },
        h("div", { className: "stat" }, h("strong", null, dash || String(total)), h("span", null, "từ vựng IT")),
        h("div", { className: "stat" }, h("strong", null, dash || (mastered + " / " + total)), h("span", null, dash ? "đã thuộc" : "đã thuộc (" + pct + "%)")),
        h("div", { className: "stat" }, h("strong", null, dash || String(learning)), h("span", null, "đang học")),
        h("div", { className: "stat" }, h("strong", null, dash || String(relatedCount)), h("span", null, "từ liên quan"))),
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
        h("button", { className: "btn primary", onClick: function () { props.go("vocabulary"); } }, "Học IT語彙 trước")));
  }

  /* ---------- Auth pages ---------- */
  function Login(props) {
    var eS = useState(""), email = eS[0], setEmail = eS[1];
    var pS = useState(""), pass = pS[0], setPass = pS[1];
    var errS = useState(null), err = errS[0], setErr = errS[1];
    var busyS = useState(false), busy = busyS[0], setBusy = busyS[1];
    var unconfS = useState(false), unconfirmed = unconfS[0], setUnconfirmed = unconfS[1];
    var resS = useState(null), resent = resS[0], setResent = resS[1];
    function submit(e) {
      e.preventDefault();
      if (!email || !pass) { setErr("Nhập đầy đủ email và mật khẩu."); return; }
      setBusy(true); setErr(null); setUnconfirmed(false); setResent(null);
      API.signIn(email.trim(), pass).then(function () {
        setBusy(false); props.go("home");
      }).catch(function (x) {
        setBusy(false);
        setUnconfirmed(!!x && x.code === "EMAIL_NOT_CONFIRMED");
        setErr(errText(x, "Đăng nhập thất bại."));
      });
    }
    function resend() {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setResent("Nhập email hợp lệ để gửi lại."); return; }
      setBusy(true);
      API.resendConfirmation(email.trim()).then(function () {
        setBusy(false); setResent("Nếu tài khoản tồn tại và chưa xác nhận, email xác nhận đã được gửi lại.");
      }).catch(function (x) { setBusy(false); setResent(errText(x, "Không gửi lại được email.")); });
    }
    return h("div", { className: "wrap" },
      h("form", { className: "auth-card", onSubmit: submit },
        h(BrandLogo, { className: "auth-logo", alt: "THE IT BRIDGE" }),
        h("h2", null, "Đăng nhập"),
        h("label", null, h("span", null, "Email"),
          h("input", { type: "email", autoComplete: "email", value: email, onChange: function (e) { setEmail(e.target.value); }, required: true })),
        h("label", null, h("span", null, "Mật khẩu"),
          h("input", { type: "password", autoComplete: "current-password", value: pass, onChange: function (e) { setPass(e.target.value); }, required: true })),
        err && h(Notice, { tone: "error" }, err),
        unconfirmed && h("button", { className: "btn ghost", type: "button", onClick: resend, disabled: busy }, "Gửi lại email xác nhận"),
        resent && h(Notice, { tone: "ok" }, resent),
        h("button", { className: "btn primary", type: "submit", disabled: busy }, busy ? "Đang đăng nhập…" : "Đăng nhập"),
        h("p", { className: "muted small" }, "Chưa có tài khoản? ",
          h("button", { className: "link", type: "button", onClick: function () { props.go("signup"); } }, "Đăng ký")),
        h("p", { className: "muted small" },
          h("button", { className: "link", type: "button", onClick: function () { props.go("forgot"); } }, "Quên mật khẩu?"))));
  }

  function Signup(props) {
    var nS = useState(""), name = nS[0], setName = nS[1];
    var eS = useState(""), email = eS[0], setEmail = eS[1];
    var pS = useState(""), pass = pS[0], setPass = pS[1];
    var errS = useState(null), err = errS[0], setErr = errS[1];
    var okS = useState(null), ok = okS[0], setOk = okS[1];
    var busyS = useState(false), busy = busyS[0], setBusy = busyS[1];
    var pendS = useState(null), pendingEmail = pendS[0], setPendingEmail = pendS[1];
    function resend() {
      setBusy(true); setErr(null);
      API.resendConfirmation(pendingEmail).then(function () {
        setBusy(false); setOk("Nếu tài khoản tồn tại và chưa xác nhận, email xác nhận đã được gửi lại.");
      }).catch(function (x) { setBusy(false); setErr(errText(x, "Không gửi lại được email.")); });
    }
    function submit(e) {
      e.preventDefault();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr("Email không đúng định dạng."); return; }
      if (pass.length < 8) { setErr("Mật khẩu tối thiểu 8 ký tự."); return; }
      setBusy(true); setErr(null);
      API.signUp(email.trim(), pass, name.trim()).then(function (r) {
        setBusy(false);
        if (r.needsConfirmation) { setPendingEmail(email.trim()); setOk("Đăng ký thành công. Kiểm tra email để xác nhận tài khoản trước khi đăng nhập."); }
        else props.go("home");
      }).catch(function (x) { setBusy(false); setErr(errText(x, "Đăng ký thất bại.")); });
    }
    return h("div", { className: "wrap" },
      h("form", { className: "auth-card", onSubmit: submit },
        h(BrandLogo, { className: "auth-logo", alt: "THE IT BRIDGE" }),
        h("h2", null, "Đăng ký"),
        h("p", { className: "muted small" }, "Tài khoản mới có vai trò USER. Quyền ADMIN do quản trị viên cấp."),
        h("label", null, h("span", null, "Tên hiển thị"),
          h("input", { type: "text", autoComplete: "name", maxLength: 60, value: name, onChange: function (e) { setName(e.target.value); } })),
        h("label", null, h("span", null, "Email"),
          h("input", { type: "email", autoComplete: "email", value: email, onChange: function (e) { setEmail(e.target.value); }, required: true })),
        h("label", null, h("span", null, "Mật khẩu (tối thiểu 8 ký tự)"),
          h("input", { type: "password", autoComplete: "new-password", value: pass, onChange: function (e) { setPass(e.target.value); }, required: true })),
        err && h(Notice, { tone: "error" }, err),
        ok && h(Notice, { tone: "ok" }, ok),
        pendingEmail && h("button", { className: "btn ghost", type: "button", onClick: resend, disabled: busy }, "Gửi lại email xác nhận"),
        h("button", { className: "btn primary", type: "submit", disabled: busy }, busy ? "Đang đăng ký…" : "Đăng ký"),
        h("p", { className: "muted small" }, "Đã có tài khoản? ",
          h("button", { className: "link", type: "button", onClick: function () { props.go("login"); } }, "Đăng nhập"))));
  }

  function AccessDenied(props) {
    return h("div", { className: "wrap" },
      h("div", { className: "soon-box" },
        h("h2", null, "Không đủ quyền truy cập"),
        h("p", { className: "muted" }, props.session
          ? "Trang này chỉ dành cho quản trị viên."
          : "Vui lòng đăng nhập bằng tài khoản quản trị viên để tiếp tục."),
        h("div", { className: "hero-actions" },
          !props.session && h("button", { className: "btn primary", onClick: function () { props.go("login"); } }, "Đăng nhập"),
          h("button", { className: "btn ghost", onClick: function () { props.go("home"); } }, "Về trang chủ"))));
  }

  /* ---------- Admin ---------- */
  /* ---------- Admin: workbook import (V0.3.4.0) ---------- */
  // Flow: ExcelJS loads only while this screen is open -> five sheets parsed in the browser ->
  // server preview (no writes) -> explicit import. Skip-existing is the default. Update mode needs confirmation.
  function fmtWhen(iso) { try { return new Date(iso).toLocaleString("vi-VN"); } catch (e) { return String(iso || ""); } }
  function errLine(e) { return (e.sheet ? e.sheet + (e.row ? ", dòng " + e.row : "") + ": " : "") + e.problem; }

  function AdminImport(props) {
    var xS = useState("loading"), xl = xS[0], setXl = xS[1];
    var fS = useState(null), file = fS[0], setFile = fS[1];
    var pS = useState(null), parsed = pS[0], setParsed = pS[1];
    var mS = useState("skip"), mode = mS[0], setMode = mS[1];
    var cS = useState(false), confirmUpd = cS[0], setConfirmUpd = cS[1];
    var vS = useState(null), preview = vS[0], setPreview = vS[1];
    var rS = useState(null), result = rS[0], setResult = rS[1];
    var eS = useState(null), err = eS[0], setErr = eS[1];
    var bS = useState(false), busy = bS[0], setBusy = bS[1];
    var hS = useState(null), hist = hS[0], setHist = hS[1];
    var tS = useState(0), tick = tS[0], setTick = tS[1];
    var dgS = useState(false), dragOver = dgS[0], setDragOver = dgS[1];
    var lockRef = useRef(false); // blocks a second submit before React re-renders (duplicate-submit guard)

    useEffect(function () {
      var alive = true;
      window.ITB_IMPORT.loadExcelJs().then(function () { if (alive) setXl("ready"); })
        .catch(function () { if (alive) setXl("error"); });
      return function () { alive = false; };
    }, []);

    useEffect(function () {
      var alive = true;
      API.fetchImportHistory(20).then(function (rows) { if (alive) setHist(rows); })
        .catch(function () { if (alive) setHist([]); });
      return function () { alive = false; };
    }, [tick]);

    function runPreview(p, m) {
      setBusy(true); setErr(null); setPreview(null);
      return API.previewWorkbook(p.payload, m).then(function (r) { setPreview(r); setBusy(false); })
        .catch(function (x) { setBusy(false); setErr(errText(x, "Không kiểm tra được tệp trên máy chủ. Chưa ghi dữ liệu nào.")); });
    }
    // One path for a picked file and a dropped file. Only .xlsx is accepted; size and ZIP limits are checked in parseFile.
    function takeFile(f) {
      setFile(f || null); setParsed(null); setPreview(null); setResult(null); setErr(null); setConfirmUpd(false);
      if (!f) return;
      if (!/\.xlsx$/i.test(f.name)) { setErr("Chỉ hỗ trợ tệp .xlsx theo mẫu Vocabulary Master V1.1."); setFile(null); return; }
      setBusy(true);
      window.ITB_IMPORT.parseFile(f).then(function (p) {
        setParsed(p); setBusy(false);
        if (p.ok) runPreview(p, mode);
      }).catch(function (x) {
        setBusy(false);
        var ZIP_MSG = {
          zip_too_many_parts: "Tệp có quá nhiều thành phần nội bộ (tối đa 100).",
          zip_part_too_large: "Một thành phần của tệp quá lớn sau khi giải nén (tối đa 8 MB).",
          zip_total_too_large: "Tệp quá lớn sau khi giải nén (tối đa 24 MB). Có thể tệp bị nén bất thường.",
          zip_bad_ratio: "Tỷ lệ nén của tệp bất thường; tệp bị từ chối vì lý do an toàn.",
          zip_unreadable_sizes: "Không đọc được kích thước nội bộ của tệp .xlsx."
        };
        setErr(x && x.message === "file_too_large" ? "Tệp quá lớn (tối đa 2 MB)."
          : x && ZIP_MSG[x.message] ? ZIP_MSG[x.message]
          : x && x.message === "exceljs_unavailable" ? "Không tải được bộ đọc Excel. Kiểm tra kết nối rồi thử lại."
          : "Không đọc được tệp. Hãy dùng tệp .xlsx đúng mẫu Vocabulary Master V1.1.");
      });
    }
    function onFile(e) {
      var f = e.target.files && e.target.files[0];
      // Clear the input so choosing the same file again fires a change event (browsers ignore re-selection otherwise).
      try { e.target.value = ""; } catch (x) {}
      takeFile(f);
    }
    function onDrop(e) {
      e.preventDefault(); setDragOver(false);
      if (busy || xl !== "ready") return;
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) takeFile(f);
    }
    function resetAll() {
      setFile(null); setParsed(null); setPreview(null); setResult(null); setErr(null); setConfirmUpd(false);
    }
    function onMode(m) {
      setMode(m); setConfirmUpd(false); setResult(null);
      if (parsed && parsed.ok) runPreview(parsed, m);
    }
    function onTemplate() {
      setErr(null);
      window.ITB_IMPORT.downloadTemplate().catch(function () { setErr("Không tạo được mẫu Excel. Kiểm tra kết nối rồi thử lại."); });
    }
    var canImport = !!parsed && parsed.ok && !!preview && preview.valid && !busy && !result && (mode === "skip" || confirmUpd);
    function doImport() {
      if (!canImport || lockRef.current) return;
      lockRef.current = true;
      setBusy(true); setErr(null);
      API.importWorkbook(parsed.payload, mode, mode === "update" && confirmUpd, file ? file.name : "").then(function (r) {
        lockRef.current = false; setBusy(false); setResult(r); setTick(function (t) { return t + 1; });
      }).catch(function (x) {
        lockRef.current = false; setBusy(false); setErr(errText(x, "Nhập không thành công. Không có dòng nào được ghi."));
      });
    }

    var problems = parsed && !parsed.ok ? parsed.errors : (preview && !preview.valid ? preview.errors : []);
    var warnings = (parsed && parsed.warnings || []).concat(preview && preview.warnings || []);
    var c = preview && preview.counts;
    var upd = mode === "update";
    var waitingConfirm = upd && !confirmUpd && !!preview && preview.valid && !result;
    var stateMsg = busy ? "Đang đọc và kiểm tra tệp trên máy chủ. Chưa ghi dữ liệu nào." : null;

    return h("div", { className: "wrap admin-import" },
      h("div", { className: "admin-head" }, h("h2", null, "Nhập từ vựng (Excel)"),
        h("button", { className: "btn ghost small", onClick: function () { props.go("admin"); } }, "← Danh sách")),
      h("p", { className: "muted small" }, "Tệp .xlsx theo mẫu Vocabulary Master V1.1, gồm 5 sheet: 01_Vocabulary, 02_Examples, 03_Patterns, 04_RelatedWords, 05_Categories. Mọi sheet được kiểm tra trước; nếu có lỗi thì không dòng nào được ghi."),
      h("div", { className: "row-gap" },
        h("button", { className: "btn ghost", onClick: onTemplate, disabled: xl !== "ready" }, "Tải mẫu Excel")),
      xl === "loading" && h(Notice, { tone: "info" }, "Đang tải bộ đọc Excel…"),
      xl === "error" && h(Notice, { tone: "error" }, "Không tải được bộ đọc Excel. Kiểm tra kết nối rồi tải lại trang."),

      // 1. File: drag and drop, or keyboard-accessible selection through the (visually hidden, focusable) input.
      h("section", { className: "import-step", "aria-labelledby": "imp-step1" },
        h("h3", { id: "imp-step1" }, "1. Chọn tệp"),
        h("label", {
          htmlFor: "import-file",
          className: "drop-zone" + (dragOver ? " is-over" : "") + (busy || xl !== "ready" ? " is-disabled" : ""),
          onDragOver: function (e) { e.preventDefault(); if (!busy && xl === "ready") setDragOver(true); },
          onDragLeave: function () { setDragOver(false); },
          onDrop: onDrop
        },
          h("input", { id: "import-file", type: "file", accept: ".xlsx", className: "sr", onChange: onFile, disabled: busy || xl !== "ready" }),
          h("span", { className: "drop-title" }, file ? file.name : "Kéo thả tệp .xlsx vào đây"),
          h("span", { className: "drop-sub" }, file
            ? "Kích thước: " + fmtSize(file.size) + ". Chọn tệp khác để thay thế."
            : "hoặc nhấn để chọn tệp. Dùng Tab để đến khu vực này, rồi nhấn Enter hoặc Space."),
          h("span", { className: "drop-limits" }, "Định dạng: .xlsx · Tối đa 2 MB · Giải nén tối đa 24 MB · Tối đa 100 thành phần trong tệp"))),

      // 2. Mode: two accessible cards (radio inputs keep the same names as before). Skip Existing is the default.
      h("fieldset", { className: "import-mode mode-cards" },
        h("legend", null, "2. Chế độ nhập"),
        h("label", { className: "mode-card" + (!upd ? " is-on" : "") },
          h("input", { type: "radio", name: "imode", checked: mode === "skip", onChange: function () { onMode("skip"); } }),
          h("span", { className: "mode-title" }, "Bỏ qua mã đã có (mặc định, an toàn)"),
          h("span", { className: "mode-desc" }, "Chỉ thêm từ mới. Nội dung của mã đã có trong hệ thống không thay đổi.")),
        h("label", { className: "mode-card" + (upd ? " is-on" : "") },
          h("input", { type: "radio", name: "imode", checked: mode === "update", onChange: function () { onMode("update"); } }),
          h("span", { className: "mode-title" }, "Cập nhật mã đã có"),
          h("span", { className: "mode-desc" }, "Ghi đè nội dung của mã đã có. Cần xác nhận riêng trước khi nhập."))),
      upd && h("label", { className: "notice warn confirm-update" },
        h("input", { type: "checkbox", checked: confirmUpd, onChange: function (e) { setConfirmUpd(e.target.checked); } }),
        " Tôi xác nhận: nội dung các mã đã có trong tệp sẽ bị ghi đè; ví dụ, mẫu câu và từ liên quan của những mã đó sẽ được thay bằng nội dung trong tệp. UUID, yêu thích, tiến độ học và hồ sơ được giữ nguyên. Trạng thái công khai của từ đã có không đổi."),

      // 3. Status: loading, failure, validation, warnings, preview.
      stateMsg && h("div", { className: "notice info", role: "status", "aria-live": "polite" }, stateMsg),
      err && h("div", { className: "notice error", role: "alert" }, err),
      problems.length > 0 && h("div", { className: "notice error", role: "alert" },
        h("strong", null, "Tệp chưa hợp lệ. Chưa ghi dữ liệu nào. Sửa các dòng sau rồi chọn lại tệp:"),
        h("ul", null, problems.slice(0, 200).map(function (e, i) { return h("li", { key: i }, errLine(e)); })),
        problems.length > 200 && h("p", null, "Còn " + (problems.length - 200) + " lỗi khác.")),
      warnings.length > 0 && h("div", { className: "notice info" },
        h("strong", null, "Cảnh báo (không chặn nhập):"),
        h("ul", null, warnings.map(function (w, i) { return h("li", { key: i }, errLine(w)); }))),
      preview && preview.valid && !result && h("section", { className: "import-preview", "aria-labelledby": "imp-prev" },
        h("h3", { id: "imp-prev" }, "3. Xem trước"),
        h("p", null, "Từ vựng: " + c.vocabularies.total + " dòng, " + c.vocabularies.new + " từ mới" +
          (c.vocabularies.existing ? ", " + c.vocabularies.existing + " mã đã có (" + preview.existing_codes.join(", ") + ")" : "") + "."),
        h("div", { className: "metric-grid" },
          metric("Từ mới", c.vocabularies.new),
          metric("Mã đã có", c.vocabularies.existing),
          metric("Ví dụ", c.examples.to_insert),
          metric("Mẫu câu", c.patterns.to_insert),
          metric("Từ liên quan", c.related_words.to_insert),
          metric("Danh mục mới", c.categories.new)),
        h("ul", { className: "small" },
          h("li", null, "Ví dụ: " + c.examples.to_insert + " dòng mới" + (upd ? ", thay " + c.examples.existing_code_rows + " dòng của mã đã có" : ", bỏ qua " + c.examples.existing_code_rows + " dòng của mã đã có")),
          h("li", null, "Mẫu câu: " + c.patterns.to_insert + " dòng mới" + (upd ? ", thay " + c.patterns.existing_code_rows + " dòng của mã đã có" : ", bỏ qua " + c.patterns.existing_code_rows + " dòng của mã đã có")),
          h("li", null, "Từ liên quan: " + c.related_words.to_insert + " dòng mới" + (upd ? ", thay " + c.related_words.existing_code_rows + " dòng của mã đã có" : ", bỏ qua " + c.related_words.existing_code_rows + " dòng của mã đã có")),
          h("li", null, "Danh mục: " + c.categories.new + " mới, " + c.categories.existing + " đã có (không ghi đè).")),
        waitingConfirm && h("p", { className: "small muted" }, "Cần xác nhận cập nhật ở trên trước khi nhập."),
        h("div", { className: "row-gap" },
          h("button", {
            className: "btn primary", disabled: !canImport || busy, "aria-disabled": !canImport || busy,
            onClick: doImport
          }, busy ? "Đang nhập…" : (upd ? "Cập nhật theo tệp" : "Nhập từ mới")))),

      // 4. Result: success summary with the same metrics as the preview.
      result && h("section", { className: "import-result", "aria-labelledby": "imp-res" },
        h("h3", { id: "imp-res" }, "Kết quả nhập"),
        h("div", { className: "notice ok", role: "status" },
          "Hoàn tất (" + (result.mode === "update" ? "cập nhật" : "bỏ qua mã đã có") + "): thêm " + result.vocabularies_inserted +
          " từ, cập nhật " + result.vocabularies_updated + ", bỏ qua " + result.vocabularies_skipped + ". Ví dụ " + result.examples_written +
          ", mẫu câu " + result.patterns_written + ", từ liên quan " + result.related_words_written + ", danh mục mới " + result.categories_inserted +
          ". Từ mới ở trạng thái Draft trừ khi cột is_published = TRUE."),
        h("div", { className: "metric-grid" },
          metric("Thêm mới", result.vocabularies_inserted),
          metric("Cập nhật", result.vocabularies_updated),
          metric("Bỏ qua", result.vocabularies_skipped),
          metric("Ví dụ", result.examples_written),
          metric("Mẫu câu", result.patterns_written),
          metric("Từ liên quan", result.related_words_written)),
        h("p", { className: "small" }, "Danh mục mới: " + result.categories_inserted + "."),
        h("div", { className: "row-gap" },
          h("button", { className: "btn ghost", onClick: resetAll }, "Nhập tệp khác"))),

      // 5. History: responsive table in a keyboard-scrollable region; numbers are right-aligned.
      h("h3", null, "Lịch sử nhập"),
      hist === null ? h("p", { className: "muted small" }, "Đang tải…")
        : hist.length === 0 ? h("p", { className: "muted small" }, "Chưa có lượt nhập nào.")
        : h("div", { className: "table-scroll", role: "region", tabIndex: 0, "aria-label": "Lịch sử nhập từ vựng, cuộn ngang nếu cần" },
          h("table", { className: "import-history" },
            h("thead", null, h("tr", null, h("th", null, "Thời gian"), h("th", null, "Chế độ"), h("th", null, "Tệp"),
              h("th", { className: "num" }, "Thêm"), h("th", { className: "num" }, "Cập nhật"), h("th", { className: "num" }, "Bỏ qua"))),
            h("tbody", null, hist.map(function (r) {
              // data-label repeats each heading on small screens, where the table becomes a stacked list.
              return h("tr", { key: r.id },
                h("td", { "data-label": "Thời gian" }, fmtWhen(r.created_at)),
                h("td", { "data-label": "Chế độ" }, r.mode === "update" ? "Cập nhật" : "Bỏ qua"),
                h("td", { className: "file-cell", "data-label": "Tệp" }, r.file_name),
                h("td", { className: "num", "data-label": "Thêm" }, String((r.inserted_codes || []).length)),
                h("td", { className: "num", "data-label": "Cập nhật" }, String((r.updated_codes || []).length)),
                h("td", { className: "num", "data-label": "Bỏ qua" }, String((r.skipped_codes || []).length)));
            })))));
  }

  function metric(label, value) {
    return h("div", { className: "metric" },
      h("span", { className: "metric-value" }, String(value == null ? 0 : value)),
      h("span", { className: "metric-label" }, label));
  }

  function fmtSize(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function AdminList(props) {
    var qS = useState(""), q = qS[0], setQ = qS[1];
    var pS = useState(1), page = pS[0], setPage = pS[1];
    var stS = useState({ rows: [], total: 0, loading: true, error: null }), st = stS[0], setSt = stS[1];
    var tickS = useState(0), tick = tickS[0], setTick = tickS[1];
    var busyS = useState(null), busyId = busyS[0], setBusyId = busyS[1];
    var msgS = useState(null), msg = msgS[0], setMsg = msgS[1];
    var confS = useState(null), confirmId = confS[0], setConfirmId = confS[1];

    useEffect(function () {
      var alive = true;
      setSt(function (s) { return Object.assign({}, s, { loading: true, error: null }); });
      API.fetchAllWordsForAdmin(q, page, PAGE_SIZE).then(function (r) {
        if (alive) setSt({ rows: r.rows, total: r.total, loading: false, error: null });
      }).catch(function (x) {
        if (alive) setSt({ rows: [], total: 0, loading: false, error: x.code || "UNKNOWN" });
      });
      return function () { alive = false; };
    }, [q, page, tick]);

    function toggle(w) {
      setBusyId(w.dbId); setMsg(null);
      API.setPublished(w.dbId, !w.published).then(function () {
        setBusyId(null); setMsg({ tone: "ok", text: (w.published ? "Đã ẩn " : "Đã công khai ") + w.id + "." });
        setTick(tick + 1);
      }).catch(function (x) { setBusyId(null); setMsg({ tone: "error", text: errText(x) }); });
    }

    function remove(w) {
      setBusyId(w.dbId); setMsg(null); setConfirmId(null);
      API.softDeleteWord(w.dbId).then(function () {
        setBusyId(null); setMsg({ tone: "ok", text: "Đã xóa " + w.id + " (ẩn khỏi trang công khai)." });
        setTick(tick + 1);
      }).catch(function (x) { setBusyId(null); setMsg({ tone: "error", text: errText(x) }); });
    }

    var pages = Math.max(1, Math.ceil(st.total / PAGE_SIZE));
    return h("div", { className: "wrap" },
      h("div", { className: "page-head" },
        h("p", { className: "eyebrow" }, "Quản trị"),
        h("h2", null, "Danh sách từ vựng"),
        h("p", { className: "muted" }, "Hiển thị cả từ vựng đang ẩn. Chỉ quản trị viên thấy trang này.")),
      h("div", { className: "toolbar" },
        h("label", { className: "search" },
          h("span", { className: "sr" }, "Tìm trong danh sách quản trị"),
          h("input", { type: "search", placeholder: "Tìm theo mã, từ, cách đọc, nghĩa…", value: q,
            onChange: function (e) { setQ(e.target.value); setPage(1); } })),
        h("button", { className: "btn ghost", onClick: function () { props.go("admin-import"); } }, "Nhập từ Excel"),
        h("button", { className: "btn primary", onClick: function () { props.go("admin-add"); } }, "+ Thêm từ vựng")),
      msg && h(Notice, { tone: msg.tone }, msg.text),
      st.error ? h(Notice, { tone: "error" }, errText({ code: st.error }, "Không tải được danh sách.")) :
      st.loading ? h("div", { className: "empty" }, "Đang tải…") :
      st.rows.length === 0 ? h("div", { className: "empty" }, "Không có từ vựng phù hợp.") :
      h("div", { className: "table-wrap" },
        h("table", { className: "admin-table" },
          h("thead", null, h("tr", null,
            h("th", null, "Mã"), h("th", null, "Từ vựng"), h("th", null, "Cách đọc"),
            h("th", null, "Danh mục"), h("th", null, "Trạng thái"), h("th", null, "Thao tác"))),
          h("tbody", null, st.rows.map(function (w) {
            return h("tr", { key: w.id },
              h("td", null, w.id),
              h("td", null, h("strong", null, w.kanji)),
              h("td", null, w.kana),
              h("td", null, categoryLabel(props.categories, w.category)),
              h("td", null, h("span", { className: "badge " + (w.published ? "live" : "") }, w.published ? "Công khai" : "Ẩn")),
              h("td", null,
                h("div", { className: "row-actions" },
                  h("button", { className: "btn ghost small", disabled: busyId === w.dbId, onClick: function () { toggle(w); } },
                    w.published ? "Ẩn" : "Công khai"),
                  h("button", { className: "btn ghost small", disabled: busyId === w.dbId, onClick: function () { props.onEdit(w); } }, "Sửa"),
                  confirmId === w.dbId
                    ? h("button", { className: "btn danger small", disabled: busyId === w.dbId, onClick: function () { remove(w); } }, "Xác nhận xóa")
                    : h("button", { className: "btn ghost small", disabled: busyId === w.dbId, onClick: function () { setConfirmId(w.dbId); } }, "Xóa"),
                  confirmId === w.dbId && h("button", { className: "btn ghost small", onClick: function () { setConfirmId(null); } }, "Hủy"))));
          })))),
      h("div", { className: "pager-wrap" }, h(Pager, { page: page, pages: pages, setPage: setPage })));
  }

  /* ---------- Admin editor (create + edit) — V0.3.2: one input per field, no pipe-separated text ---------- */
  var MAX_RELATED_PER_GROUP = 3;
  var BLANK_EXAMPLE = { jp: "", vi: "" };
  var BLANK_REL = { word: "", reading: "", romaji: "", meaning: "", example_jp: "", example_vi: "", nuance: "", target_code: "" };

  function isBlankRow(o) { return Object.keys(o).every(function (k) { return String(o[k] || "").trim() === ""; }); }

  function WordEditor(props) {
    var editing = props.editing || null;      // mapped word from fetchAllWordsForAdmin, or null for create
    var raw = editing ? editing.raw : { examples: [], patterns: [], related: [] };
    var initFields = {
      code: editing ? editing.id : "", word: editing ? editing.kanji : "", reading: editing ? editing.kana : "",
      romaji: editing ? editing.romaji || "" : "", pos: editing ? editing.pos || "" : "",
      meaning: editing ? editing.meaning : "", usage: editing ? editing.usage || "" : "",
      nuance: editing ? editing.nuance || "" : "", note: editing ? editing.note || "" : "",
      category_id: editing ? editing.category || "" : "", jlpt_level: editing ? editing.jlpt || "" : "",
      is_published: editing ? !!editing.published : false
    };
    function relOf(x) {
      return { word: x.word, reading: x.reading, romaji: x.romaji, meaning: x.meaning, example_jp: x.example_jp,
               example_vi: x.example_vi, nuance: x.nuance, target_code: x.target_code };
    }
    var init = {
      fields: initFields,
      examples: raw.examples.length ? raw.examples.map(function (x) { return { jp: x.jp, vi: x.vi }; }) : [{ jp: "", vi: "" }],
      patterns: raw.patterns.map(function (x) { return { jp: x.jp, vi: x.vi }; }),
      syn: raw.related.filter(function (x) { return x.relation_type === "SYNONYM"; }).map(relOf),
      ant: raw.related.filter(function (x) { return x.relation_type !== "SYNONYM"; })
           .map(function (x) { return Object.assign({ type: x.relation_type }, relOf(x)); })
    };
    var fS = useState(init), F = fS[0], setF = fS[1];
    var errS = useState(null), err = errS[0], setErr = errS[1];
    var okS = useState(null), ok = okS[0], setOk = okS[1];
    var busyS = useState(false), busy = busyS[0], setBusy = busyS[1];

    function setField(k) {
      return function (e) {
        var v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
        setF(function (p) { var n = Object.assign({}, p); n.fields = Object.assign({}, p.fields); n.fields[k] = v; return n; });
      };
    }
    // Generic list editing: key is examples | patterns | syn | ant
    function setItem(key, i, field, value) {
      setF(function (p) {
        var list = p[key].slice(); list[i] = Object.assign({}, list[i], (function () { var o = {}; o[field] = value; return o; })());
        var n = Object.assign({}, p); n[key] = list; return n;
      });
    }
    function addItem(key, blank) {
      setF(function (p) { var n = Object.assign({}, p); n[key] = p[key].concat([Object.assign({}, blank)]); return n; });
    }
    function removeItem(key, i) {
      setF(function (p) { var n = Object.assign({}, p); n[key] = p[key].filter(function (_, j) { return j !== i; }); return n; });
    }

    var antCount = F.ant.length;
    var synCount = F.syn.length;

    function build() {
      var errors = [];
      var f = F.fields;
      var code = f.code.trim();
      if (!editing && !/^IT-\d{4,}$/.test(code)) errors.push("Mã từ vựng phải có dạng IT-0011 (IT- và tối thiểu 4 chữ số).");
      if (!f.word.trim() || !f.reading.trim() || !f.meaning.trim()) errors.push("Vui lòng nhập Từ vựng, Cách đọc và Nghĩa tiếng Việt.");

      var examples = F.examples.filter(function (x) { return !isBlankRow(x); });
      examples.forEach(function (x, i) { if (!x.jp.trim()) errors.push("Ví dụ " + (i + 1) + ": thiếu câu tiếng Nhật."); });
      if (examples.length === 0) errors.push("Cần ít nhất 1 câu ví dụ.");

      var patterns = F.patterns.filter(function (x) { return !isBlankRow(x); });
      patterns.forEach(function (x, i) { if (!x.jp.trim()) errors.push("Mẫu câu " + (i + 1) + ": thiếu nội dung tiếng Nhật."); });

      var syn = F.syn.filter(function (x) { return !isBlankRow(x); });
      var ant = F.ant.filter(function (x) { return !isBlankRow(x); });
      if (syn.length > MAX_RELATED_PER_GROUP || ant.length > MAX_RELATED_PER_GROUP) errors.push("Tối đa 3 từ đồng nghĩa và 3 từ trái nghĩa/tương phản.");
      function checkRel(x, label, i) {
        if (!x.word.trim() || !x.reading.trim() || !x.meaning.trim() || !x.example_jp.trim())
          errors.push(label + " " + (i + 1) + ": cần có từ, cách đọc, nghĩa và câu ví dụ tiếng Nhật.");
      }
      syn.forEach(function (x, i) { checkRel(x, "Từ đồng nghĩa", i); });
      ant.forEach(function (x, i) { checkRel(x, "Từ trái nghĩa/tương phản", i); });

      if (errors.length) return { errors: errors };
      var trim = function (o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = typeof o[k] === "string" ? o[k].trim() : o[k]; }); return r; };
      var related = syn.map(function (x) { return Object.assign(trim(x), { relation_type: "SYNONYM" }); })
        .concat(ant.map(function (x) { return Object.assign(trim(x), { relation_type: x.type === "CONTRAST" ? "CONTRAST" : "ANTONYM" }); }));
      return {
        payload: Object.assign(trim(f), {
          code: editing ? editing.id : code,   // code is immutable after creation
          examples: examples.map(trim), patterns: patterns.map(trim), related: related
        })
      };
    }

    function submit(e) {
      e.preventDefault();
      setErr(null); setOk(null);
      var built = build();
      if (built.errors) { setErr(built.errors.join(" ")); return; }
      setBusy(true);
      API.saveWord(built.payload, editing ? editing.dbId : null).then(function () {
        setBusy(false);
        if (editing) setOk("Đã cập nhật " + built.payload.code + ".");
        else { setOk("Đã lưu " + built.payload.code + "."); setF(init); }
        if (props.onSaved) props.onSaved();
      }).catch(function (x) { setBusy(false); setErr(errText(x)); });
    }

    function row(label, control) { return h("label", { className: "span-2" }, h("span", null, label), control); }
    function removeBtn(onClick, label) { return h("button", { className: "btn ghost small", type: "button", onClick: onClick, "aria-label": label }, "Xóa"); }

    function pairList(key, title, blank, labels) {
      return h("fieldset", { className: "span-2 list-block" },
        h("legend", null, title),
        F[key].map(function (x, i) {
          return h("div", { className: "item-row", key: key + i },
            h("input", { value: x.jp, placeholder: labels[0], "aria-label": title + " " + (i + 1) + ": " + labels[0],
              onChange: function (e) { setItem(key, i, "jp", e.target.value); } }),
            h("input", { value: x.vi, placeholder: labels[1], "aria-label": title + " " + (i + 1) + ": " + labels[1],
              onChange: function (e) { setItem(key, i, "vi", e.target.value); } }),
            removeBtn(function () { removeItem(key, i); }, "Xóa " + title + " " + (i + 1)));
        }),
        h("button", { className: "btn ghost small", type: "button", onClick: function () { addItem(key, blank); } }, "+ Thêm"));
    }

    function relCard(key, i, x, label) {
      var set = function (field) { return function (e) { setItem(key, i, field, e.target.value); }; };
      return h("div", { className: "rel-card", key: key + i },
        h("div", { className: "rel-card-head" },
          h("strong", null, label + " " + (i + 1)),
          removeBtn(function () { removeItem(key, i); }, "Xóa " + label + " " + (i + 1))),
        key === "ant" && h("label", null, h("span", null, "Loại"),
          h("select", { value: x.type, onChange: set("type") },
            h("option", { value: "ANTONYM" }, "Trái nghĩa trực tiếp (ANTONYM)"),
            h("option", { value: "CONTRAST" }, "Tương phản theo ngữ cảnh (CONTRAST)"))),
        h("div", { className: "form-grid" },
          h("label", null, h("span", null, "Từ *"), h("input", { value: x.word, onChange: set("word"), maxLength: 60 })),
          h("label", null, h("span", null, "Cách đọc *"), h("input", { value: x.reading, onChange: set("reading"), maxLength: 120 })),
          h("label", null, h("span", null, "Romaji"), h("input", { value: x.romaji, onChange: set("romaji") })),
          h("label", null, h("span", null, "Mã đích (tùy chọn, ví dụ IT-0008)"), h("input", { value: x.target_code, onChange: set("target_code"), maxLength: 20 })),
          h("label", { className: "span-2" }, h("span", null, "Nghĩa tiếng Việt *"), h("input", { value: x.meaning, onChange: set("meaning"), maxLength: 500 })),
          h("label", { className: "span-2" }, h("span", null, "Câu ví dụ (tiếng Nhật) *"), h("input", { value: x.example_jp, onChange: set("example_jp") })),
          h("label", { className: "span-2" }, h("span", null, "Bản dịch câu ví dụ"), h("input", { value: x.example_vi, onChange: set("example_vi") })),
          h("label", { className: "span-2" }, h("span", null, "Sắc thái"), h("input", { value: x.nuance, onChange: set("nuance") }))));
    }

    var f = F.fields;
    return h("div", { className: "wrap" },
      h("div", { className: "page-head" },
        h("p", { className: "eyebrow" }, "Quản trị"),
        h("h2", null, editing ? "Sửa từ vựng " + editing.id : "Thêm từ vựng"),
        h("p", { className: "muted" }, "Từ vựng được lưu ngay vào cơ sở dữ liệu. Chỉ công khai khi bật ô 'Công khai'.")),
      h("form", { className: "auth-card wide", onSubmit: submit },
        h("div", { className: "form-grid" },
          h("label", null, h("span", null, "Mã từ vựng *"),
            h("input", { value: f.code, onChange: setField("code"), placeholder: "IT-0011", required: !editing,
              readOnly: !!editing, "aria-describedby": "code-help", maxLength: 20 }),
            h("small", { id: "code-help", className: "muted" }, editing ? "Mã không thể thay đổi sau khi tạo." : "Không đổi được sau khi tạo.")),
          h("label", null, h("span", null, "Từ vựng (漢字/かな) *"), h("input", { value: f.word, onChange: setField("word"), maxLength: 60 })),
          h("label", null, h("span", null, "Cách đọc (ひらがな) *"), h("input", { value: f.reading, onChange: setField("reading"), maxLength: 120 })),
          h("label", null, h("span", null, "Romaji"), h("input", { value: f.romaji, onChange: setField("romaji") })),
          h("label", null, h("span", null, "Từ loại"), h("input", { value: f.pos, onChange: setField("pos") })),
          h("label", null, h("span", null, "Danh mục"),
            h("select", { value: f.category_id, onChange: setField("category_id") },
              h("option", { value: "" }, "— Chưa chọn —"),
              props.categories.map(function (c) { return h("option", { key: c.id, value: c.id }, c.name); }))),
          h("label", null, h("span", null, "Cấp JLPT (tùy chọn)"),
            h("select", { value: f.jlpt_level, onChange: setField("jlpt_level") },
              h("option", { value: "" }, "— Chưa rõ —"),
              ["N5", "N4", "N3", "N2", "N1"].map(function (l) { return h("option", { key: l, value: l }, l); }))),
          h("label", { className: "span-2" }, h("span", null, "Nghĩa tiếng Việt *"), h("input", { value: f.meaning, onChange: setField("meaning"), maxLength: 500 })),
          h("label", { className: "span-2" }, h("span", null, "Cách dùng (usage)"), h("textarea", { rows: 2, value: f.usage, onChange: setField("usage") })),
          h("label", { className: "span-2" }, h("span", null, "Sắc thái (nuance)"), h("textarea", { rows: 2, value: f.nuance, onChange: setField("nuance") })),
          h("label", { className: "span-2" }, h("span", null, "Ghi chú"), h("textarea", { rows: 2, value: f.note, onChange: setField("note") })),
          pairList("examples", "Câu ví dụ", BLANK_EXAMPLE, ["Câu tiếng Nhật *", "Bản dịch"]),
          pairList("patterns", "Mẫu câu thường dùng", BLANK_EXAMPLE, ["Mẫu tiếng Nhật", "Nghĩa tiếng Việt"]),
          h("fieldset", { className: "span-2 list-block" },
            h("legend", null, "Từ đồng nghĩa (類義語) — " + synCount + "/" + MAX_RELATED_PER_GROUP),
            F.syn.map(function (x, i) { return relCard("syn", i, x, "Đồng nghĩa"); }),
            h("button", { className: "btn ghost small", type: "button", disabled: synCount >= MAX_RELATED_PER_GROUP,
              onClick: function () { addItem("syn", BLANK_REL); } }, "+ Thêm từ đồng nghĩa")),
          h("fieldset", { className: "span-2 list-block" },
            h("legend", null, "Từ trái nghĩa / tương phản (対義語) — " + antCount + "/" + MAX_RELATED_PER_GROUP),
            F.ant.map(function (x, i) { return relCard("ant", i, x, "Trái nghĩa/tương phản"); }),
            h("button", { className: "btn ghost small", type: "button", disabled: antCount >= MAX_RELATED_PER_GROUP,
              onClick: function () { addItem("ant", Object.assign({ type: "ANTONYM" }, BLANK_REL)); } }, "+ Thêm từ trái nghĩa/tương phản"))),
        h("label", { className: "check" }, h("input", { type: "checkbox", checked: f.is_published, onChange: setField("is_published") }), h("span", null, "Công khai")),
        err && h(Notice, { tone: "error" }, err),
        ok && h(Notice, { tone: "ok" }, ok),
        h("div", { className: "hero-actions" },
          h("button", { className: "btn primary", type: "submit", disabled: busy }, busy ? "Đang lưu…" : "Lưu từ vựng"),
          h("button", { className: "btn ghost", type: "button", onClick: function () { props.go("admin"); } }, "Về danh sách"))));
  }

  /* ---------- Password recovery ---------- */
  function ForgotPassword(props) {
    var emS = useState(""), email = emS[0], setEmail = emS[1];
    var busyS = useState(false), busy = busyS[0], setBusy = busyS[1];
    var sentS = useState(false), sent = sentS[0], setSent = sentS[1];
    var errS = useState(null), err = errS[0], setErr = errS[1];
    function submit(e) {
      e.preventDefault(); setErr(null); setBusy(true);
      var redirect = API.appRedirect();
      API.requestPasswordReset(email.trim(), redirect).then(function () {
        setBusy(false); setSent(true);
      }).catch(function (x) { setBusy(false); setErr(errText(x, "Không gửi được email. Thử lại sau.")); });
    }
    return h("div", { className: "wrap" },
      h("form", { className: "auth-card", onSubmit: submit },
        h("h2", null, "Quên mật khẩu"),
        sent
          ? h(Notice, { tone: "ok" }, "Nếu email tồn tại trong hệ thống, bạn sẽ nhận được liên kết đặt lại mật khẩu.")
          : h(React.Fragment, null,
              h("label", null, h("span", null, "Email"),
                h("input", { type: "email", autoComplete: "email", value: email, onChange: function (e) { setEmail(e.target.value); }, required: true })),
              err && h(Notice, { tone: "error" }, err),
              h("button", { className: "btn primary", type: "submit", disabled: busy }, busy ? "Đang gửi…" : "Gửi liên kết")),
        h("p", { className: "muted" },
          h("button", { className: "link", type: "button", onClick: function () { props.go("login"); } }, "Quay lại đăng nhập"))));
  }

  function ResetPassword(props) {
    var pS = useState(""), pass = pS[0], setPass = pS[1];
    var p2S = useState(""), pass2 = p2S[0], setPass2 = p2S[1];
    var busyS = useState(false), busy = busyS[0], setBusy = busyS[1];
    var errS = useState(null), err = errS[0], setErr = errS[1];
    var doneS = useState(false), done = doneS[0], setDone = doneS[1];
    function submit(e) {
      e.preventDefault(); setErr(null);
      if (pass.length < 8) { setErr("Mật khẩu cần ít nhất 8 ký tự."); return; }
      if (pass !== pass2) { setErr("Hai mật khẩu chưa khớp."); return; }
      setBusy(true);
      API.updatePassword(pass).then(function () {
        setBusy(false); setDone(true);
      }).catch(function (x) { setBusy(false); setErr(errText(x)); });
    }
    return h("div", { className: "wrap" },
      h("form", { className: "auth-card", onSubmit: submit },
        h("h2", null, "Đặt lại mật khẩu"),
        done
          ? h(React.Fragment, null,
              h(Notice, { tone: "ok" }, "Đã đổi mật khẩu."),
              h("button", { className: "btn primary", type: "button", onClick: function () { props.go("home"); } }, "Về trang chủ"))
          : h(React.Fragment, null,
              h("label", null, h("span", null, "Mật khẩu mới (tối thiểu 8 ký tự)"),
                h("input", { type: "password", autoComplete: "new-password", value: pass, onChange: function (e) { setPass(e.target.value); }, required: true })),
              h("label", null, h("span", null, "Nhập lại mật khẩu"),
                h("input", { type: "password", autoComplete: "new-password", value: pass2, onChange: function (e) { setPass2(e.target.value); }, required: true })),
              err && h(Notice, { tone: "error" }, err),
              h("button", { className: "btn primary", type: "submit", disabled: busy }, busy ? "Đang lưu…" : "Đổi mật khẩu"))));
  }

  /* ---------- Brand logo (V0.3.3): official static asset, aspect ratio preserved, text fallback ---------- */
  function BrandLogo(props) {
    var S = window.ITB_SITE.brand;
    var fS = useState(false), failed = fS[0], setFailed = fS[1];
    var cls = "brand-img" + (props.className ? " " + props.className : "");
    if (failed) return props.hideFallback ? null : h("span", { className: "logo-fallback" + (props.className ? " " + props.className : "") }, S.name);
    return h("img", {
      className: cls, src: S.logo, alt: props.alt === undefined ? S.logoAlt : props.alt,
      loading: props.eager ? "eager" : "lazy", decoding: "async",
      onError: function () { setFailed(true); }
    });
  }

  /* ---------- Site footer (V0.3.3): reusable, config-driven, rendered by App on every page ---------- */
  function isLinkVisible(c) {
    // Shown only when enabled AND the URL is a valid https address. Empty URLs stay hidden.
    return !!c && c.enabled === true && /^https:\/\/[^\s]+$/.test(c.url || "");
  }
  function SiteFooter(props) {
    var S = window.ITB_SITE;
    var links = S.social.filter(isLinkVisible).concat(isLinkVisible(S.contact) ? [S.contact] : []);
    var year = new Date().getFullYear();
    function item(c) {
      return h("li", { key: c.id },
        h("a", {
          className: "social-link", href: c.url, target: "_blank", rel: "noopener noreferrer",
          "aria-label": c.label + " (mở trang mới)"
        },
          h("svg", { className: "social-ico", viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" },
            h("path", { d: S.icons[c.id] || "", fill: "currentColor" })),
          h("span", null, c.label)));
    }
    return h("footer", { className: "site-footer" },
      h("div", { className: "wrap foot-grid" },
        h("div", { className: "foot-brand" },
          h(BrandLogo, { className: "foot-logo", alt: S.brand.logoAlt }),
          h("p", { className: "foot-slogan" }, S.brand.slogan),
          h("p", { className: "foot-desc" }, S.brand.description),
          h("p", { className: "foot-community" }, S.brand.community),
          h("button", { type: "button", className: "support-cta", onClick: props.onSupport }, "❤️ Support Us")),
        h("div", { className: "foot-links" },
          h("section", { className: "foot-col", "aria-labelledby": "foot-connect" },
            h("h3", { id: "foot-connect" }, "Kết nối"),
            links.length
              ? h("ul", { className: "social-list" }, links.map(item))
              : h("p", { className: "muted small" }, "Các kênh kết nối sẽ được cập nhật sớm.")),
          h("section", { className: "foot-col", "aria-labelledby": "foot-legal" },
            h("h3", { id: "foot-legal" }, "Pháp lý"),
            h("ul", { className: "legal-list" },
              h("li", null, h("button", { type: "button", className: "link", onClick: function () { props.go("terms"); } }, "Điều khoản sử dụng")),
              h("li", null, h("button", { type: "button", className: "link", onClick: function () { props.go("privacy"); } }, "Chính sách bảo mật")))))),
      h("div", { className: "foot-bottom" },
        h("div", { className: "wrap" }, "© " + year + " " + S.brand.name + ". All rights reserved.")));
  }

  /* ---------- Legal pages (V0.3.3): #terms and #privacy ---------- */
  function LegalPage(props) {
    var S = window.ITB_SITE;
    var doc = window.ITB_LEGAL && window.ITB_LEGAL[props.kind];
    if (!doc) return h("div", { className: "wrap" }, h("div", { className: "empty" }, "Không tìm thấy trang."));
    return h("div", { className: "wrap legal" },
      h("div", { className: "page-head" },
        h("p", { className: "eyebrow" }, "Pháp lý"),
        h("h2", null, doc.title),
        h("p", { className: "muted small" }, "Cập nhật lần cuối: " + S.legal.lastUpdated)),
      !S.legal.reviewed && h(Notice, { tone: "warn" }, "Bản nháp: nội dung này chưa được rà soát pháp lý và chưa phải phiên bản chính thức."),
      doc.sections.map(function (sec, i) {
        return h("section", { key: i, className: "legal-sec" },
          h("h3", null, sec.h),
          sec.p.map(function (t, j) { return h("p", { key: j }, t); }));
      }));
  }

  /* ---------- Support Us (FR-012): static info + QR, no auth, no payment, no storage ---------- */
  function SupportModal(props) {
    useEffect(function () {
      function onKey(e) { if (e.key === "Escape") props.onClose(); }
      window.addEventListener("keydown", onKey);
      return function () { window.removeEventListener("keydown", onKey); };
    }, []);
    return h("div", { className: "modal-overlay", onClick: props.onClose },
      h("div", { className: "modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "support-title",
        onClick: function (e) { e.stopPropagation(); } },
        h("button", { className: "modal-close", "aria-label": "Đóng", onClick: props.onClose }, "×"),
        h("h2", { id: "support-title" }, "Support THE IT BRIDGE"),
        h("p", null, "THE IT BRIDGE là dự án chia sẻ kiến thức tiếng Nhật IT miễn phí. Nếu bạn thấy nội dung hữu ích, sự ủng hộ tự nguyện của bạn sẽ giúp dự án tiếp tục phát triển."),
        h("img", { className: "qr", src: "img/qr-placeholder.svg", alt: "Mã QR ủng hộ (placeholder DEV)", width: 240, height: 240 }),
        h("p", { className: "thanks-jp", lang: "ja" }, "ありがとうございます！"),
        h("p", { className: "muted" }, "Cảm ơn bạn đã đồng hành cùng THE IT BRIDGE.")));
  }

  /* ---------- App shell ---------- */
  function App() {
    var viewS = useState(readHash), view = viewS[0], setView = viewS[1];
    // Guest state (LocalStorage). Used only when no completed account is signed in. Never merged into an account.
    var gFavS = useState(function () { return U.loadJSON(U.FAV_KEY, []); }), guestFavs = gFavS[0], setGuestFavs = gFavS[1];
    var gPrS = useState(function () { return U.loadJSON(U.PROGRESS_KEY, {}); }), guestProg = gPrS[0], setGuestProg = gPrS[1];
    // Account state (Supabase). Loaded only for a signed-in user with a completed profile.
    var sFavS = useState([]), serverFavs = sFavS[0], setServerFavs = sFavS[1];
    var sPrS = useState({}), serverProg = sPrS[0], setServerProg = sPrS[1];
    var syncS = useState(null), syncNote = syncS[0], setSyncNote = syncS[1];
    // V0.3.4.1: no startup load of the vocabulary dataset. vocabStats holds the Home counts (one RPC).
    // dbIdsRef maps code -> vocabulary uuid for the rows the user has seen, so writes need no full list.
    var statsS = useState(null), vocabStats = statsS[0], setVocabStats = statsS[1];
    var statsErrS = useState(null), statsErr = statsErrS[0], setStatsErr = statsErrS[1];
    var dbIdsRef = useRef(null);
    if (dbIdsRef.current === null) dbIdsRef.current = {};
    var catS = useState([]), categories = catS[0], setCategories = catS[1];
    var sessS = useState(null), session = sessS[0], setSession = sessS[1];
    var authS = useState(false), authReady = authS[0], setAuthReady = authS[1];
    var profS = useState(null), profile = profS[0], setProfile = profS[1];
    var pStateS = useState("loading"), profileState = pStateS[0], setProfileState = pStateS[1];
    var avS = useState([]), avatars = avS[0], setAvatars = avS[1];
    var configured = API.isConfigured();
    var editS = useState(null), editing = editS[0], setEditing = editS[1];
    var logoutS = useState(null), logoutNote = logoutS[0], setLogoutNote = logoutS[1];
    var supS = useState(false), supportOpen = supS[0], setSupportOpen = supS[1];

    var uid = session && session.user ? session.user.id : null;
    var authed = !!(session && profile && ITB_ACCOUNT.isProfileComplete(profile));
    var favs = authed ? serverFavs : guestFavs;
    var progress = authed ? serverProg : guestProg;

    // Only guest state is written to LocalStorage.
    useEffect(function () { U.saveJSON(U.FAV_KEY, guestFavs); }, [guestFavs]);
    useEffect(function () { U.saveJSON(U.PROGRESS_KEY, guestProg); }, [guestProg]);

    function rememberIds(map) {
      Object.keys(map).forEach(function (id) { dbIdsRef.current[map[id]] = id; });
    }
    function rememberRows(rows) {
      rows.forEach(function (w) { if (w.dbId) dbIdsRef.current[w.id] = w.dbId; });
    }
    function resolveDbId(code) {
      if (dbIdsRef.current[code]) return Promise.resolve(dbIdsRef.current[code]);
      return API.fetchDbIdForCode(code).then(function (id) { if (id) dbIdsRef.current[code] = id; return id; });
    }

    function loadProfile(id) {
      setProfileState("loading");
      API.fetchMyProfile(id).then(function (p) { setProfile(p); setProfileState("ready"); })
        .catch(function () { setProfile(null); setProfileState("error"); });
    }

    useEffect(function () {
      if (!configured) { setAuthReady(true); return undefined; }
      API.fetchCategories().then(setCategories).catch(function () {});
      API.fetchAvatars().then(setAvatars).catch(function () {});
      API.getSession().then(function (s) { setSession(s); setAuthReady(true); })
        .catch(function () { setAuthReady(true); });
      var unsub = API.onAuthChange(function (s, ev) {
        setSession(s); setAuthReady(true);
        if (ev === "PASSWORD_RECOVERY") go("reset");
        if (ev === "SIGNED_OUT") clearAccountState();
      });
      return function () { unsub(); };
    }, []);

    useEffect(function () {
      if (!uid) { setProfile(null); setProfileState("ready"); clearAccountState(); return undefined; }
      loadProfile(uid);
      return undefined;
    }, [uid]);

    // Cross-device sync: when an account is fully set up, its favourites and progress come from Supabase.
    // Only the uuids in the user's own rows are mapped to codes (published rows only, as before).
    useEffect(function () {
      if (!authed) return undefined;
      var alive = true;
      Promise.all([API.fetchMyFavoriteIds(uid), API.fetchMyProgress(uid)]).then(function (r) {
        var ids = r[0].concat(r[1].map(function (x) { return x.vocabulary_id; }));
        return API.fetchCodesByIds(ids).then(function (map) { return { map: map, favIds: r[0], rows: r[1] }; });
      }).then(function (x) {
        if (!alive) return;
        rememberIds(x.map);
        setServerFavs(x.favIds.map(function (d) { return x.map[d]; }).filter(Boolean));
        var prog = {};
        x.rows.forEach(function (row) {
          var code = x.map[row.vocabulary_id];
          if (code) prog[code] = row.status === "LEARNED" ? "mastered" : "learning";
        });
        setServerProg(prog);
        setSyncNote(null);
      }).catch(function () { if (alive) setSyncNote("Không tải được tiến độ và yêu thích. Vui lòng tải lại trang."); });
      return function () { alive = false; };
    }, [authed, uid]);

    function clearAccountState() { setProfile(null); setServerFavs([]); setServerProg({}); setSyncNote(null); }

    // A session without its own profile yet is "loading", never "ready with no profile" (that would send a
    // completed member to Profile Setup for one render).
    var profileForSession = !!(session && profile && profile.id === uid);
    var effectiveProfileState = (session && profileState !== "error" && !profileForSession) ? "loading" : profileState;
    var viewPathDecision = ITB_ACCOUNT.gateDecision({ view: view, session: session, authReady: authReady, profileState: effectiveProfileState, profile: profile });

    // Profile Guard: one place that decides whether the current view may render.
    useEffect(function () {
      if (viewPathDecision.action === "redirect" && viewPathDecision.to && viewPathDecision.to !== view) go(viewPathDecision.to);
    }, [viewPathDecision.action, viewPathDecision.to, view]);

    function onHash() { setView(readHash()); }
    useEffect(function () {
      window.addEventListener("hashchange", onHash);
      return function () { window.removeEventListener("hashchange", onHash); };
    }, []);

    function go(id) {
      setView(id);
      try { window.location.hash = id; } catch (e) {}
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {}
    }

    function toggleFav(code) {
      if (!authed) {
        setGuestFavs(function (p) { return p.indexOf(code) !== -1 ? p.filter(function (x) { return x !== code; }) : p.concat([code]); });
        return;
      }
      var was = serverFavs.indexOf(code) !== -1;
      setServerFavs(function (p) { return was ? p.filter(function (x) { return x !== code; }) : p.concat([code]); });
      resolveDbId(code).then(function (dbId) {
        if (!dbId) throw { code: "NOT_FOUND" };
        return was ? API.removeFavorite(uid, dbId) : API.addFavorite(uid, dbId);
      }).catch(function (e) {
        setServerFavs(function (p) { return was ? p.concat([code]) : p.filter(function (x) { return x !== code; }); });
        setSyncNote(errText(e, "Không lưu được yêu thích. Vui lòng thử lại."));
      });
    }

    var DB_STATUS = { "new": "NOT_STARTED", "learning": "LEARNING", "mastered": "LEARNED" };
    function setStatus(code, s) {
      if (!authed) {
        setGuestProg(function (p) {
          var next = {};
          for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) next[k] = p[k];
          if (s === "new") delete next[code]; else next[code] = s;
          return next;
        });
        return;
      }
      var prev = serverProg[code] || "new";
      function apply(value) {
        setServerProg(function (p) {
          var next = {};
          for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) next[k] = p[k];
          if (value === "new") delete next[code]; else next[code] = value;
          return next;
        });
      }
      apply(s);
      resolveDbId(code).then(function (dbId) {
        if (!dbId) throw { code: "NOT_FOUND" };
        return API.setMyProgress(uid, dbId, DB_STATUS[s]);
      }).catch(function (e) {
        apply(prev);
        setSyncNote(errText(e, "Không lưu được tiến độ. Vui lòng thử lại."));
      });
    }

    // Local session is always cleared. A remote failure is shown as a neutral notice, not a crash.
    function logout() {
      API.signOut().then(function (r) {
        setSession(null); clearAccountState();
        setLogoutNote(r && r.remoteError ? "Đã đăng xuất trên thiết bị này. Có thể phiên trên máy chủ chưa kết thúc; hãy đổi mật khẩu nếu bạn nghi ngờ." : null);
        go("home");
      }).catch(function () {
        setSession(null); clearAccountState();
        setLogoutNote("Đã đăng xuất trên thiết bị này. Vui lòng thử lại nếu vẫn thấy phiên đăng nhập.");
        go("home");
      });
    }

    var isAdmin = !!(profile && profile.role === "ADMIN");
    var roleLoaded = effectiveProfileState === "ready";
    var masteredCodes = Object.keys(progress).filter(function (c) { return progress[c] === "mastered"; });
    var learningCodes = Object.keys(progress).filter(function (c) { return progress[c] === "learning"; });
    var statsKey = masteredCodes.join(",") + "|" + learningCodes.join(",");
    useEffect(function () {
      if (!configured) { setStatsErr("NOT_CONFIGURED"); return undefined; }
      var alive = true;
      API.fetchVocabularyStats(masteredCodes, learningCodes)
        .then(function (sv) { if (alive) { setVocabStats(sv); setStatsErr(null); } })
        .catch(function (e) { if (alive) setStatsErr(e.code || "UNKNOWN"); });
      return function () { alive = false; };
    }, [statsKey, configured]);
    var learnedCount = vocabStats ? vocabStats.mastered : 0;
    var learningCount = vocabStats ? vocabStats.learning : 0;
    var stats = { learned: learnedCount, learning: learningCount, favorites: favs.length };

    var page;
    if (viewPathDecision.action === "wait" || viewPathDecision.action === "redirect") {
      page = h("div", { className: "wrap" }, h("div", { className: "empty" }, "Đang tải…"));
    } else if (viewPathDecision.action === "error") {
      page = h("div", { className: "wrap" },
        h(Notice, { tone: "error" }, "Không tải được hồ sơ tài khoản. Vui lòng kiểm tra kết nối rồi thử lại."),
        h("button", { className: "btn primary", type: "button", onClick: function () { loadProfile(uid); } }, "Thử lại"));
    } else if (view === "home") page = h(Home, { go: go, stats: vocabStats, statsErr: statsErr, configured: configured });
    else if (view === "vocabulary") page = h(Vocabulary, {
      categories: categories, favs: favs, progress: progress, toggleFav: toggleFav, setStatus: setStatus, onRows: rememberRows
    });
    else if (view === "login") page = h(Login, { go: go });
    else if (view === "forgot") page = h(ForgotPassword, { go: go });
    else if (view === "reset") page = h(ResetPassword, { go: go });
    else if (view === "terms" || view === "privacy") page = h(LegalPage, { kind: view });
    else if (view === "signup") page = h(Signup, { go: go });
    else if (view === "profile-setup") page = h(ITB_ACCOUNT.ProfileSetup, {
      profile: profile || {}, avatars: avatars,
      onSaved: function (p) { setProfile(p); setProfileState("ready"); go("home"); }
    });
    else if (view === "my-profile" && session && profile) page = h(ITB_ACCOUNT.MyProfile, {
      profile: profile, session: session, avatars: avatars, stats: stats,
      onSaved: function (p) { setProfile(p); }, onLogout: logout
    });
    else if (view === "my-learning" && session && profile) page = h(ITB_ACCOUNT.MyLearning, {
      progress: progress, favs: favs, go: go
    });
    else if (view === "admin" || view === "admin-add" || view === "admin-edit" || view === "admin-import") {
      if (!configured || !session) page = h(AccessDenied, { go: go, session: session });
      else if (!roleLoaded) page = h("div", { className: "wrap" }, h("div", { className: "empty" }, "Đang kiểm tra quyền…"));
      else if (!isAdmin) page = h(AccessDenied, { go: go, session: session });
      else if (view === "admin-import") page = h(AdminImport, { go: go });
      else if (view === "admin" || (view === "admin-edit" && !editing)) page = h(AdminList, { go: go, categories: categories,
        onEdit: function (w) { setEditing(w); go("admin-edit"); } });
      else page = h(WordEditor, { key: editing && view === "admin-edit" ? editing.dbId : "new", go: go, categories: categories,
        editing: view === "admin-edit" ? editing : null });
    }
    else page = h(ComingSoon, { mod: MODULES.filter(function (m) { return m.id === view; })[0], go: go });

    // Account area: dropdown when a completed profile is signed in; login/register for guests.
    var accountArea = null;
    if (session && profile && authed) {
      accountArea = h(ITB_ACCOUNT.AccountDropdown, { profile: profile, avatars: avatars, isAdmin: isAdmin, go: go, onLogout: logout });
    } else if (!session) {
      accountArea = [
        h("button", { key: "login", className: "navbtn account-btn" + (view === "login" ? " active" : ""), onClick: function () { go("login"); } },
          h(Icon, { name: "user" }), h("span", null, "ログイン")),
        h("button", { key: "signup", className: "navbtn" + (view === "signup" ? " active" : ""), onClick: function () { go("signup"); } }, "Đăng ký")
      ];
    }

    // V0.3.3.2 header: row 1 = brand (logo, name, slogan) and account controls; row 2 = six module items.
    // "Coming Soon" text is no longer shown in the header (UI-004); the module pages keep their own notice.
    return h(React.Fragment, null,
      h("header", { className: "top" },
        h("div", { className: "wrap hdr-row1" },
          h("button", { className: "brand", onClick: function () { go("home"); }, "aria-label": "THE IT BRIDGE — trang chủ" },
            h(BrandLogo, { className: "header-logo", eager: true, alt: "", hideFallback: true }),
            h("span", { className: "brand-text" },
              h("span", { className: "brand-name" }, "THE IT BRIDGE"),
              h("span", { className: "tagline" }, "Speak IT. Work Smart."))),
          h("div", { className: "hdr-actions" },
            h("button", { className: "support-btn", onClick: function () { setSupportOpen(true); } },
              h(Icon, { name: "heart", cls: "ico-heart" }), h("span", null, "Support Us")),
            accountArea)),
        h("div", { className: "wrap hdr-row2" },
          h("nav", { className: "menu", "aria-label": "Điều hướng chính" },
            MODULES.map(function (m) {
              return h("button", {
                key: m.id, className: "navbtn" + (view === m.id ? " active" : ""),
                onClick: function () { go(m.id); }, "aria-current": view === m.id ? "page" : undefined
              }, h(Icon, { name: m.icon, cls: m.icon === "sakura" ? "ico-sakura" : "" }), h("span", { className: "navlabel" }, m.label));
            })))),
      h("main", null,
        logoutNote && h(Notice, { tone: "info" }, logoutNote),
        syncNote && h(Notice, { tone: "error" }, syncNote),
        page),
      h(SiteFooter, { go: go, onSupport: function () { setSupportOpen(true); } }),
      supportOpen && h(SupportModal, { onClose: function () { setSupportOpen(false); } }));
  }

  ReactDOM.createRoot(document.getElementById("root")).render(h(App));
})();
