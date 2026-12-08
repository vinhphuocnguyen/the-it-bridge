/* THE IT BRIDGE — membership UI (V0.3.3.1): profile onboarding, guard, account menu, My Profile, My Learning.
   Pure rules (validation, gate decision) are exposed for tests. Data goes through window.ITB_API only. */
(function () {
  var h = React.createElement;
  var useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  var API = window.ITB_API;

  var NICK_MIN = 2, NICK_MAX = 30;

  /* ---------- Pure rules (no DOM, no network) ---------- */

  // Collapse internal whitespace and trim. Length counts code points (Unicode/Japanese/Vietnamese safe).
  function normalizeNickname(raw) {
    return String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  }

  function validateNickname(raw) {
    var value = normalizeNickname(raw);
    if (!value) return { ok: false, value: value, error: "Vui lòng nhập biệt danh." };
    var len = Array.from(value).length;
    if (len < NICK_MIN || len > NICK_MAX) return { ok: false, value: value, error: "Biệt danh phải từ " + NICK_MIN + " đến " + NICK_MAX + " ký tự." };
    return { ok: true, value: value, error: null };
  }

  function isProfileComplete(profile) {
    return !!(profile && profile.profile_completed_at && profile.nickname && profile.avatar_id);
  }

  // Views a signed-in user may open before finishing the profile.
  var PROFILE_EXEMPT = ["profile-setup", "terms", "privacy", "reset"];
  // Views that need a signed-in user at all.
  var SIGNED_IN_ONLY = ["profile-setup", "my-profile", "my-learning"];

  // Decides what the app does for the current view. Pure function so it can be tested.
  // state: { view, session, authReady, profileState: "loading"|"ready"|"error", profile }
  // result: { action: "allow" | "wait" | "error" | "redirect", to?: routeId }
  function gateDecision(state) {
    var view = state.view;
    var isAdminView = view === "admin" || view === "admin-add" || view === "admin-edit";
    if (state.authReady === false) return { action: "wait" };   // session not restored yet: never guess "signed out"
    if (!state.session) {
      if (SIGNED_IN_ONLY.indexOf(view) !== -1) return { action: "redirect", to: "login" };
      return { action: "allow" };
    }
    if (state.profileState === "loading") return { action: "wait" };
    if (state.profileState === "error") {
      return PROFILE_EXEMPT.indexOf(view) !== -1 ? { action: "allow" } : { action: "error" };
    }
    var complete = isProfileComplete(state.profile);
    if (!complete) {
      return PROFILE_EXEMPT.indexOf(view) !== -1 ? { action: "allow" } : { action: "redirect", to: "profile-setup" };
    }
    if (view === "profile-setup") return { action: "redirect", to: "home" };
    if (isAdminView) return { action: "allow" };
    return { action: "allow" };
  }

  /* ---------- Small shared pieces ---------- */

  function avatarFor(avatars, id) {
    if (!avatars || !id) return null;
    for (var i = 0; i < avatars.length; i++) if (avatars[i].id === id) return avatars[i];
    return null;
  }

  function AvatarImg(props) {
    var a = props.avatar;
    var st = useState(false), broken = st[0], setBroken = st[1];
    if (!a || broken) {
      return h("span", { className: "avatar-fallback " + (props.className || ""), "aria-hidden": "true" },
        (props.label || "?").charAt(0).toUpperCase());
    }
    return h("img", {
      className: "avatar-img " + (props.className || ""), src: a.asset_path, alt: props.alt || a.label,
      width: props.size || 56, height: props.size || 56, loading: "lazy", decoding: "async",
      onError: function () { setBroken(true); }
    });
  }

  // Responsive grid of avatars. Keyboard reachable buttons with aria-pressed and a visible tick.
  function AvatarPicker(props) {
    var list = props.avatars || [];
    if (!list.length) return h("p", { className: "muted small" }, "Chưa tải được danh sách avatar.");
    return h("div", { className: "avatar-grid", role: "group", "aria-label": "Chọn avatar" },
      list.map(function (a) {
        var selected = props.value === a.id;
        return h("button", {
          key: a.id, type: "button", className: "avatar-choice" + (selected ? " selected" : ""),
          "aria-pressed": selected, "aria-label": a.label, title: a.label,
          onClick: function () { props.onChange(a.id); }
        },
          h("img", { src: a.asset_path, alt: "", width: 64, height: 64, loading: "lazy", decoding: "async" }),
          selected && h("span", { className: "tick", "aria-hidden": "true" }, "✓"));
      }));
  }

  function Msg(props) {
    if (!props.text) return null;
    return h("div", { className: "notice " + (props.tone || "error"), role: "alert" }, props.text);
  }

  /* ---------- Profile Setup (mandatory after first login) ---------- */
  function ProfileSetup(props) {
    var profile = props.profile || {};
    var nS = useState(profile.nickname || ""), nick = nS[0], setNick = nS[1];
    var aS = useState(profile.avatar_id || null), avatar = aS[0], setAvatar = aS[1];
    var eS = useState(null), err = eS[0], setErr = eS[1];
    var bS = useState(false), busy = bS[0], setBusy = bS[1];

    function submit(e) {
      e.preventDefault();
      var v = validateNickname(nick);
      if (!v.ok) { setErr(v.error); return; }
      if (!avatar) { setErr("Vui lòng chọn một avatar."); return; }
      setBusy(true); setErr(null);
      API.saveProfile(v.value, avatar).then(function (saved) {
        setBusy(false);
        props.onSaved(saved);
      }).catch(function (x) {
        setBusy(false);
        setErr(x && x.message ? x.message : "Không lưu được hồ sơ. Vui lòng thử lại.");
      });
    }

    return h("div", { className: "wrap account-page" },
      h("form", { className: "account-card", onSubmit: submit, noValidate: true },
        h("p", { className: "eyebrow" }, "Bước cuối trước khi học"),
        h("h2", null, "Thiết lập hồ sơ"),
        h("p", { className: "muted small" }, "Hãy chọn biệt danh và avatar để tiếp tục. Biệt danh không lấy từ email."),
        h("label", null,
          h("span", null, "Biệt danh (2–30 ký tự)"),
          h("input", { type: "text", value: nick, maxLength: 60, autoComplete: "nickname",
            onChange: function (e) { setNick(e.target.value); }, "aria-describedby": "nick-help" })),
        h("p", { id: "nick-help", className: "muted small" }, "Có thể dùng tiếng Việt, tiếng Nhật, chữ và số. Biệt danh có thể trùng với người khác."),
        h("h3", { className: "section-title" }, "Chọn avatar"),
        h(AvatarPicker, { avatars: props.avatars, value: avatar, onChange: setAvatar }),
        h(Msg, { text: err }),
        h("button", { className: "btn primary", type: "submit", disabled: busy || !props.avatars || !props.avatars.length },
          busy ? "Đang lưu…" : "Lưu và tiếp tục")));
  }

  /* ---------- Account dropdown (header) ---------- */
  function AccountDropdown(props) {
    var oS = useState(false), open = oS[0], setOpen = oS[1];
    var box = useRef(null);
    useEffect(function () {
      if (!open) return undefined;
      function onDoc(e) { if (box.current && !box.current.contains(e.target)) setOpen(false); }
      function onKey(e) { if (e.key === "Escape") setOpen(false); }
      document.addEventListener("mousedown", onDoc);
      document.addEventListener("keydown", onKey);
      return function () { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
    }, [open]);

    function pick(to) { setOpen(false); props.go(to); }
    var a = avatarFor(props.avatars, props.profile && props.profile.avatar_id);
    var label = (props.profile && props.profile.nickname) || "Tài khoản";

    return h("div", { className: "account-menu", ref: box },
      h("button", { type: "button", className: "avatar-btn", "aria-haspopup": "menu", "aria-expanded": open,
        "aria-label": "Menu tài khoản: " + label, onClick: function () { setOpen(!open); } },
        h(AvatarImg, { avatar: a, label: label, size: 32, className: "avatar-sm" })),
      open && h("div", { className: "account-dropdown", role: "menu" },
        h("div", { className: "account-who" }, label),
        h("button", { type: "button", role: "menuitem", className: "menu-item", onClick: function () { pick("my-profile"); } }, "Hồ sơ của tôi"),
        h("button", { type: "button", role: "menuitem", className: "menu-item", onClick: function () { pick("my-learning"); } }, "Học tập của tôi"),
        props.isAdmin && h("button", { type: "button", role: "menuitem", className: "menu-item", onClick: function () { pick("admin"); } }, "Cổng quản trị"),
        h("button", { type: "button", role: "menuitem", className: "menu-item danger", onClick: function () { setOpen(false); props.onLogout(); } }, "Đăng xuất")));
  }

  /* ---------- My Profile ---------- */
  function MyProfile(props) {
    var profile = props.profile, session = props.session;
    var email = session && session.user ? session.user.email : "";
    var nS = useState(profile.nickname || ""), nick = nS[0], setNick = nS[1];
    var aS = useState(profile.avatar_id || null), avatar = aS[0], setAvatar = aS[1];
    var mS = useState(null), msg = mS[0], setMsg = mS[1];
    var tS = useState("error"), tone = tS[0], setTone = tS[1];
    var bS = useState(false), busy = bS[0], setBusy = bS[1];

    function saveNick(e) {
      e.preventDefault();
      var v = validateNickname(nick);
      if (!v.ok) { setTone("error"); setMsg(v.error); return; }
      setBusy(true); setMsg(null);
      API.saveProfile(v.value, profile.avatar_id).then(function (saved) {
        setBusy(false); setTone("info"); setMsg("Đã cập nhật biệt danh."); props.onSaved(saved);
      }).catch(function (x) { setBusy(false); setTone("error"); setMsg(x.message); });
    }
    function saveAvatar() {
      if (!avatar) { setTone("error"); setMsg("Vui lòng chọn avatar."); return; }
      setBusy(true); setMsg(null);
      API.saveProfile(profile.nickname, avatar).then(function (saved) {
        setBusy(false); setTone("info"); setMsg("Đã đổi avatar."); props.onSaved(saved);
      }).catch(function (x) { setBusy(false); setTone("error"); setMsg(x.message); });
    }
    function sendReset() {
      if (!email) return;
      setBusy(true); setMsg(null);
      API.sendPasswordChangeEmail(email)
        .then(function () { setBusy(false); setTone("info"); setMsg("Đã gửi email đặt lại mật khẩu tới địa chỉ của bạn."); })
        .catch(function (x) { setBusy(false); setTone("error"); setMsg(x.message); });
    }

    var stats = props.stats;
    var a = avatarFor(props.avatars, profile.avatar_id);
    return h("div", { className: "wrap account-page" },
      h("h2", null, "Hồ sơ của tôi"),
      h(Msg, { text: msg, tone: tone }),
      h("section", { className: "account-card" },
        h("div", { className: "profile-head" },
          h(AvatarImg, { avatar: a, label: profile.nickname, size: 96, className: "avatar-lg" }),
          h("div", null,
            h("p", { className: "profile-nick" }, profile.nickname),
            h("p", { className: "muted small" }, "Email (riêng tư): ", h("span", null, email || "—")),
            h("p", { className: "muted small" }, "Mã thành viên: ", h("code", null, profile.id)),
            h("p", { className: "muted small" }, "Ngày tham gia: ",
              profile.created_at ? new Date(profile.created_at).toLocaleDateString("vi-VN") : "—"))),
        h("h3", { className: "section-title" }, "Thống kê học tập"),
        stats ? h("ul", { className: "stat-list" },
          h("li", null, h("strong", null, stats.learned), " từ đã thuộc"),
          h("li", null, h("strong", null, stats.learning), " từ đang học"),
          h("li", null, h("strong", null, stats.favorites), " từ yêu thích"))
          : h("p", { className: "muted small" }, "Chưa có dữ liệu thống kê."),
        h("p", { className: "muted small" }, "Xếp hạng và điểm xếp hạng: sẽ được mở ở phiên bản sau. Chưa có dữ liệu để hiển thị.")),
      h("form", { className: "account-card", onSubmit: saveNick, noValidate: true },
        h("h3", { className: "section-title" }, "Chỉnh sửa biệt danh"),
        h("label", null, h("span", null, "Biệt danh (2–30 ký tự)"),
          h("input", { type: "text", value: nick, maxLength: 60, onChange: function (e) { setNick(e.target.value); } })),
        h("button", { className: "btn primary", type: "submit", disabled: busy }, "Lưu biệt danh")),
      h("section", { className: "account-card" },
        h("h3", { className: "section-title" }, "Đổi avatar"),
        h(AvatarPicker, { avatars: props.avatars, value: avatar, onChange: setAvatar }),
        h("button", { className: "btn primary", type: "button", disabled: busy || avatar === profile.avatar_id, onClick: saveAvatar }, "Lưu avatar")),
      h("section", { className: "account-card" },
        h("h3", { className: "section-title" }, "Mật khẩu"),
        h("p", { className: "muted small" }, "Chúng tôi sẽ gửi email có liên kết để đặt mật khẩu mới."),
        h("button", { className: "btn ghost", type: "button", disabled: busy || !email, onClick: sendReset }, "Gửi email đổi mật khẩu")),
      h("div", { className: "account-card" },
        h("button", { className: "btn ghost danger", type: "button", onClick: props.onLogout }, "Đăng xuất")));
  }

  /* ---------- My Learning (read-only view of the signed-in user's own progress) ---------- */
  function MyLearning(props) {
    var progress = props.progress || {}, favs = props.favs || [];
    // V0.3.4.1: only the codes this user has are fetched (kanji and meaning), never the whole dataset.
    var learningCodes = Object.keys(progress).filter(function (c) { return progress[c] === "learning"; }).sort();
    var learnedCodes = Object.keys(progress).filter(function (c) { return progress[c] === "mastered"; }).sort();
    var favCodes = favs.slice().sort();
    var key = learningCodes.join(",") + "|" + learnedCodes.join(",") + "|" + favCodes.join(",");
    var st = useState({ loading: true, error: null, byCode: {} }), view = st[0], setView = st[1];
    useEffect(function () {
      var alive = true;
      var all = [].concat(learningCodes, learnedCodes, favCodes).filter(function (c, i, arr) { return arr.indexOf(c) === i; });
      setView(function (s) { return Object.assign({}, s, { loading: true, error: null }); });
      API.fetchWordSummaries(all)
        .then(function (byCode) { if (alive) setView({ loading: false, error: null, byCode: byCode }); })
        .catch(function (e) { if (alive) setView({ loading: false, error: (e && e.code) || "UNKNOWN", byCode: {} }); });
      return function () { alive = false; };
    }, [key]);
    function pick(codes) {
      return codes.map(function (c) { return view.byCode[c]; }).filter(Boolean);
    }
    function list(title, arr) {
      return h("section", { className: "account-card" },
        h("h3", { className: "section-title" }, title + " (" + arr.length + ")"),
        view.loading ? h("p", { className: "muted small" }, "Đang tải…") :
        arr.length ? h("ul", { className: "word-list" }, arr.map(function (w) {
          return h("li", { key: w.id }, h("strong", null, w.kanji), " — ", w.meaning);
        })) : h("p", { className: "muted small" }, "Chưa có từ nào."));
    }
    return h("div", { className: "wrap account-page" },
      h("h2", null, "Học tập của tôi"),
      h("p", { className: "muted small" }, "Trạng thái do bạn tự ghi nhận. Không tạo điểm xếp hạng."),
      view.error && h("div", { className: "notice error", role: "alert" }, "Không tải được danh sách từ. Vui lòng thử lại."),
      list("Đang học", pick(learningCodes)), list("Đã thuộc", pick(learnedCodes)), list("Yêu thích", pick(favCodes)),
      h("button", { className: "btn primary", type: "button", onClick: function () { props.go("vocabulary"); } }, "Mở IT語彙"));
  }

  window.ITB_ACCOUNT = {
    NICK_MIN: NICK_MIN, NICK_MAX: NICK_MAX,
    normalizeNickname: normalizeNickname, validateNickname: validateNickname,
    isProfileComplete: isProfileComplete, gateDecision: gateDecision,
    PROFILE_EXEMPT: PROFILE_EXEMPT, SIGNED_IN_ONLY: SIGNED_IN_ONLY,
    avatarFor: avatarFor,
    AvatarImg: AvatarImg, AvatarPicker: AvatarPicker, ProfileSetup: ProfileSetup,
    AccountDropdown: AccountDropdown, MyProfile: MyProfile, MyLearning: MyLearning
  };
})();
