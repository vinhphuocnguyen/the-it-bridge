/* THE IT BRIDGE — data access layer (V0.3). UI components never talk to Supabase directly. */
(function () {
  var C = window.ITB_CONFIG || {};
  var client = null;

  function isConfigured() {
    return !!(C.SUPABASE_URL && C.SUPABASE_URL.indexOf("YOUR-") === -1 &&
              C.SUPABASE_PUBLISHABLE_KEY && C.SUPABASE_PUBLISHABLE_KEY.indexOf("YOUR_") === -1);
  }

  function sb() {
    if (client) return client;
    if (!isConfigured()) throw apiError("NOT_CONFIGURED", "Chưa cấu hình Supabase (js/config.js).");
    if (!window.supabase || !window.supabase.createClient) throw apiError("SDK_MISSING", "Không tải được Supabase SDK.");
    client = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
    return client;
  }

  function apiError(code, message) { var e = new Error(message); e.code = code; return e; }

  // Postgres error codes -> app error codes (shown in Vietnamese by the UI)
  function mapDbError(err) {
    var code = err && err.code;
    if (code === "23505") return apiError("DUPLICATE_CODE", "Mã từ vựng đã tồn tại.");
    if (code === "42501") return apiError("FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.");
    if (code === "23514" || code === "23502" || code === "22001") return apiError("INVALID_DATA", "Dữ liệu không hợp lệ. Kiểm tra lại các trường bắt buộc và độ dài.");
    if (err && err.code === "P0001") return apiError("LIMIT", "Mỗi từ tối đa 3 từ đồng nghĩa và 3 từ trái nghĩa/tương phản.");
    if (err && err.code === "P0002") return apiError("NOT_FOUND", "Không tìm thấy từ vựng (có thể đã bị xóa).");
    if (err && /code_immutable/.test(err.message || "")) return apiError("CODE_IMMUTABLE", "Không thể đổi mã từ vựng sau khi đã tạo.");
    return apiError("UNKNOWN", (err && err.message) || "Lỗi không xác định.");
  }

  /* ---------- Mapping: database rows <-> V0.2 word shape ---------- */
  function bySort(a, b) { return (a.sort_order || 0) - (b.sort_order || 0); }

  // Input: one vocabularies row with nested children (PostgREST embedding shape).
  function mapWord(r) {
    var ex = (r.vocabulary_examples || []).slice().sort(bySort)[0];
    var rel = (r.related_words || []).slice().sort(bySort);
    function related(types) {
      return rel.filter(function (x) { return types.indexOf(x.relation_type) !== -1; }).map(function (x) {
        var o = { ja: x.word, kana: x.reading, romaji: x.romaji, vi: x.meaning,
                  example: { ja: x.example_jp, vi: x.example_vi }, nuance: x.nuance };
        if (x.relation_type !== "SYNONYM") o.kind = x.relation_type === "ANTONYM" ? "direct" : "contextual";
        if (x.target && x.target.code) o.link = x.target.code;
        return o;
      });
    }
    return {
      id: r.code,
      dbId: r.id,
      kanji: r.word,
      kana: r.reading,
      romaji: r.romaji,
      pos: r.pos,
      meaning: r.meaning,
      usage: r.usage || "",
      nuance: r.nuance || "",
      category: r.category_id,
      note: r.note,
      jlpt: r.jlpt_level || null,
      published: !!r.is_published,
      patterns: (r.vocabulary_patterns || []).slice().sort(bySort).map(function (p) { return { ja: p.pattern_jp, vi: p.meaning_vi }; }),
      example: ex ? { ja: ex.sentence_jp, vi: ex.sentence_vi } : { ja: "", vi: "" },
      // V0.3.4.0: all examples, in sort order (the card used to show only the first).
      examples: (r.vocabulary_examples || []).slice().sort(bySort).map(function (x) { return { ja: x.sentence_jp, vi: x.sentence_vi }; }),
      related: { syn: related(["SYNONYM"]), ant: related(["ANTONYM", "CONTRAST"]) },
      raw: {
        examples: (r.vocabulary_examples || []).slice().sort(bySort).map(function (x) { return { jp: x.sentence_jp, vi: x.sentence_vi }; }),
        patterns: (r.vocabulary_patterns || []).slice().sort(bySort).map(function (x) { return { jp: x.pattern_jp, vi: x.meaning_vi }; }),
        related: rel.map(function (x) { return { relation_type: x.relation_type, word: x.word, reading: x.reading, romaji: x.romaji,
          meaning: x.meaning, example_jp: x.example_jp, example_vi: x.example_vi, nuance: x.nuance, target_code: x.target && x.target.code || "" }; })
      }
    };
  }

  var WORD_SELECT = "id,code,word,reading,romaji,pos,meaning,usage,nuance,note,category_id,is_published,jlpt_level,deleted_at," +
    "vocabulary_examples(sentence_jp,sentence_vi,sort_order)," +
    "vocabulary_patterns(pattern_jp,meaning_vi,sort_order)," +
    // V0.3.3.3 (PGRST201): related_words has two FKs to vocabularies. Outgoing related words (rows whose
    // vocabulary_id is this word) must name the vocabulary_id FK explicitly; target_vocabulary_id is the other one.
    "related_words!related_words_vocabulary_id_fkey(word,reading,romaji,meaning,relation_type,example_jp,example_vi,nuance,sort_order," +
    "target:vocabularies!related_words_target_vocabulary_id_fkey(code))";

  /* ---------- Public reads ---------- */
  // V0.3.4.1: there is no full-dataset fetch. Pages come from runVocabularyPage; the helpers below
  // fetch only what one screen needs (counts, the codes of the signed-in user, a single id lookup).
  var CHUNK = 100; // codes or ids per request, keeps URLs well below server limits

  function inChunks(items, fn) {
    var parts = [];
    for (var i = 0; i < items.length; i += CHUNK) parts.push(items.slice(i, i + CHUNK));
    return Promise.all(parts.map(fn)).then(function (rs) { return [].concat.apply([], rs); });
  }

  // Home and header counts. One RPC: totals plus the mastered/learning counts for the codes sent.
  function fetchVocabularyStats(mastered, learning) {
    return Promise.resolve().then(function () {
      return sb().rpc("vocabulary_stats", { p_mastered: mastered || null, p_learning: learning || null })
        .then(function (res) {
          if (res.error) throw mapDbError(res.error);
          var d = res.data || {};
          return { total: d.total || 0, related: d.related || 0, mastered: d.mastered || 0, learning: d.learning || 0 };
        });
    });
  }

  // My Learning: kanji and meaning for the given codes only (published, not deleted).
  function fetchWordSummaries(codes) {
    if (!codes.length) return Promise.resolve({});
    return inChunks(codes, function (part) {
      return sb().from("vocabularies").select("code,word,meaning").in("code", part)
        .eq("is_published", true).is("deleted_at", null)
        .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data; });
    }).then(function (rows) {
      var out = {};
      rows.forEach(function (r) { out[r.code] = { id: r.code, kanji: r.word, meaning: r.meaning }; });
      return out;
    });
  }

  // Sync: vocabulary uuid -> code for the given uuids (published only, as before).
  function fetchCodesByIds(ids) {
    if (!ids.length) return Promise.resolve({});
    return inChunks(ids, function (part) {
      return sb().from("vocabularies").select("id,code").in("id", part)
        .eq("is_published", true).is("deleted_at", null)
        .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data; });
    }).then(function (rows) {
      var out = {};
      rows.forEach(function (r) { out[r.id] = r.code; });
      return out;
    });
  }

  // Writes need the uuid of a code that is not on screen yet (for example, favourited on another device).
  function fetchDbIdForCode(code) {
    return sb().from("vocabularies").select("id").eq("code", code)
      .eq("is_published", true).is("deleted_at", null).limit(1)
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data[0] ? res.data[0].id : null; });
  }

  // Server-side paging (V0.3.2, V0.3.4.1). Everything runs inside a promise, so a missing config becomes a rejected promise.
  function fetchVocabularyPage(opts) {
    return Promise.resolve().then(function () { return runVocabularyPage(opts); });
  }

  // V0.3.4.1: paging, folding, search and filters run in the vocabulary_page RPC (migration 0006).
  // It returns the codes of one page plus the total; children are fetched only for those codes.
  // Out-of-range pages are clamped server-side; the returned page is the page actually shown.
  function runVocabularyPage(opts) {
    var pageSize = opts.pageSize || 20, page = opts.page || 1;
    var args = {
      p_search: (opts.search || "").trim() || null,
      p_category: opts.category && opts.category !== "all" ? opts.category : null,
      p_jlpt: opts.jlpt && opts.jlpt !== "all" ? opts.jlpt : null,
      p_include: opts.include || null,
      p_exclude: opts.exclude && opts.exclude.length ? opts.exclude : null,
      p_page: page,
      p_page_size: pageSize
    };
    return sb().rpc("vocabulary_page", args).then(function (meta) {
      if (meta.error) throw mapDbError(meta.error);
      var info = meta.data || {}, codes = info.codes || [];
      var head = { total: info.total || 0, totalPages: info.total_pages || 1, page: info.page || 1 };
      if (!codes.length) return Object.assign({ rows: [] }, head);
      return sb().from("vocabularies").select(WORD_SELECT)
        .in("code", codes).eq("is_published", true).is("deleted_at", null)
        .order("code", { ascending: true })
        .then(function (res) {
          if (res.error) throw mapDbError(res.error);
          return Object.assign({ rows: res.data.map(mapWord) }, head);
        });
    });
  }

  function fetchCategories() {
    return sb().from("categories").select("id,name,sort_order").order("sort_order", { ascending: true })
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data; });
  }

  /* ---------- Auth ---------- */
  // V0.3.4.0 (KI-59): one redirect source for sign-up confirmation, resend and password reset.
  // It must match an entry under Authentication > URL Configuration in the Supabase dashboard.
  function appRedirect() { return window.location.origin + window.location.pathname; }

  // Signup never reveals whether an email already has an account.
  // V0.3.4.0 (KI-56): emailRedirectTo is passed explicitly, so the confirmation link returns to this app.
  function signUp(email, password, displayName) {
    return sb().auth.signUp({ email: email, password: password,
        options: { data: { display_name: displayName }, emailRedirectTo: appRedirect() } })
      .then(function (res) {
        if (res.error) {
          if (res.error.status === 429) throw apiError("RATE_LIMIT", "Bạn thao tác quá nhanh. Vui lòng đợi vài phút rồi thử lại.");
          throw apiError("AUTH", "Không thể đăng ký với thông tin này. Nếu đã có tài khoản, hãy đăng nhập hoặc dùng Quên mật khẩu.");
        }
        // session is null when email confirmation is required
        return { needsConfirmation: !res.data.session };
      });
  }

  // One generic message for every credential failure (no account enumeration).
  function signIn(email, password) {
    return sb().auth.signInWithPassword({ email: email, password: password })
      .then(function (res) {
        if (res.error) {
          if (res.error.status === 429) throw apiError("RATE_LIMIT", "Bạn thử đăng nhập quá nhiều lần. Vui lòng đợi vài phút.");
          if (res.error.code === "email_not_confirmed") throw apiError("EMAIL_NOT_CONFIRMED", "Tài khoản chưa xác nhận email. Kiểm tra hộp thư (kể cả thư rác) hoặc gửi lại email xác nhận.");
          throw apiError("AUTH", "Email hoặc mật khẩu không đúng.");
        }
        return res.data.session;
      });
  }

  // Local sign-out always clears this device's session. A remote failure is reported, not thrown.
  function signOut() {
    return sb().auth.signOut({ scope: "local" }).then(function (res) {
      if (res && res.error) console.warn("[itb] signOut:", res.error.status || "error");
      return { remoteError: !!(res && res.error) };
    });
  }

  function getSession() {
    return sb().auth.getSession().then(function (res) { return res.data.session; });
  }

  function onAuthChange(cb) {
    var sub = sb().auth.onAuthStateChange(function (event, session) { cb(session, event); });
    return function () { sub.data.subscription.unsubscribe(); };
  }

  // Role is read from the profiles table (RLS: own row only). Never from user metadata.
  function fetchMyRole(userId) {
    return sb().from("profiles").select("role").eq("id", userId).maybeSingle()
      .then(function (res) {
        if (res.error) throw mapDbError(res.error);
        return res.data ? res.data.role : "USER";
      });
  }

  /* ---------- Admin ---------- */
  function fetchAllWordsForAdmin(search, page, pageSize) {
    var q = sb().from("vocabularies").select(WORD_SELECT, { count: "exact" }).is("deleted_at", null);
    var s = window.ITB_UTILS && search ? window.ITB_UTILS.fold(search).replace(/[%_*,()\\]/g, " ").trim() : "";
    if (s) q = q.ilike("search_text", "%" + s + "%");
    var from = (page - 1) * pageSize;
    return q.order("code", { ascending: true }).range(from, from + pageSize - 1)
      .then(function (res) {
        if (res.error) throw mapDbError(res.error);
        return { rows: res.data.map(mapWord), total: res.count || 0 };
      });
  }

  // Publish toggle goes through the RPC (V0.3.2): direct UPDATE is no longer granted.
  function setPublished(dbId, published) {
    return sb().rpc("admin_set_published", { p_id: dbId, p_published: published })
      .then(function (res) { if (res.error) throw mapDbError(res.error); return true; });
  }

  // Create (dbId null) or update one word with children, atomically, through the RPC.
  function saveWord(input, dbId) {
    return sb().rpc("admin_save_vocabulary", { p: input, p_id: dbId || null })
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data; });
  }

  function softDeleteWord(dbId) {
    return sb().rpc("admin_soft_delete_vocabulary", { p_id: dbId })
      .then(function (res) { if (res.error) throw mapDbError(res.error); return true; });
  }

  // V0.3.4.0 workbook import (migration 0005). The database validates all five sheets and writes in one transaction.
  // mode: "skip" (default; existing codes and their child rows are left alone) or "update" (needs confirm = true).
  function previewWorkbook(payload, mode) {
    return sb().rpc("admin_preview_workbook", { p: payload, p_mode: mode || "skip" })
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data; });
  }
  function importWorkbook(payload, mode, confirm, fileName) {
    return sb().rpc("admin_import_workbook", { p: payload, p_mode: mode || "skip", p_confirm: !!confirm, p_file_name: fileName || "" })
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data; });
  }
  // Admin-only (RLS). Newest first.
  function fetchImportHistory(limit) {
    return sb().from("import_history")
      .select("id,created_at,mode,file_name,status,counts,inserted_codes,updated_codes,skipped_codes")
      .order("created_at", { ascending: false })
      .limit(limit || 20)
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data || []; });
  }

  // V0.3.4.0 (KI-57): resend the signup confirmation. Same response whether or not the account exists.
  function resendConfirmation(email) {
    return sb().auth.resend({ type: "signup", email: email, options: { emailRedirectTo: appRedirect() } })
      .then(function (res) {
        if (res.error && res.error.status === 429) throw apiError("RATE_LIMIT", "Bạn vừa yêu cầu gửi lại. Vui lòng đợi vài phút rồi thử lại.");
        if (res.error) console.warn("[itb] resend failed:", res.error.status || "error");
        return true;
      });
  }

  // Redirect target must be listed under Authentication > URL Configuration in the Supabase dashboard.
  // Returns the same result whether or not the account exists. Only rate limiting is reported.
  function requestPasswordReset(email, redirectTo) {
    return sb().auth.resetPasswordForEmail(email, { redirectTo: redirectTo || appRedirect() })
      .then(function (res) {
        if (res.error && res.error.status === 429) throw apiError("RATE_LIMIT", "Bạn vừa gửi yêu cầu. Vui lòng đợi vài phút rồi thử lại.");
        if (res.error) console.warn("[itb] reset request failed:", res.error.status || "error");
        return true;
      });
  }

  function updatePassword(newPassword) {
    return sb().auth.updateUser({ password: newPassword })
      .then(function (res) {
        if (res.error) throw apiError("AUTH", "Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.");
        return true;
      });
  }


  /* ---------- Membership (V0.3.3.1): profile, avatars, favorites, learning progress ---------- */
  // Profile row for the signed-in user only (RLS). Role is read here, never from user metadata.
  function fetchMyProfile(userId) {
    return sb().from("profiles")
      .select("id,role,nickname,avatar_id,profile_completed_at,created_at")
      .eq("id", userId).maybeSingle()
      .then(function (res) {
        if (res.error) throw mapDbError(res.error);
        if (!res.data) throw apiError("PROFILE_MISSING", "Không tìm thấy hồ sơ tài khoản. Vui lòng thử lại sau.");
        return res.data;
      });
  }

  // Only the RPC writes nickname and avatar. The server re-validates everything.
  function saveProfile(nickname, avatarId) {
    return sb().rpc("save_profile", { p_nickname: nickname, p_avatar_id: avatarId })
      .then(function (res) {
        if (res.error) {
          var m = res.error.message || "";
          if (/invalid_nickname/.test(m)) throw apiError("INVALID_NICKNAME", "Biệt danh phải từ 2 đến 30 ký tự.");
          if (/invalid_avatar/.test(m)) throw apiError("INVALID_AVATAR", "Vui lòng chọn một avatar hợp lệ.");
          if (/not_authenticated/.test(m) || res.error.code === "42501") throw apiError("FORBIDDEN", "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.");
          throw mapDbError(res.error);
        }
        return res.data;
      });
  }

  function fetchAvatars() {
    return sb().from("avatars").select("id,category,label,asset_path,sort_order")
      .eq("is_active", true).order("sort_order", { ascending: true })
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data; });
  }

  function fetchMyFavoriteIds(userId) {
    return sb().from("user_favorites").select("vocabulary_id").eq("user_id", userId)
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data.map(function (r) { return r.vocabulary_id; }); });
  }

  // Duplicate insert (23505) means the favourite already exists: treated as success.
  function addFavorite(userId, dbId) {
    return sb().from("user_favorites").insert({ user_id: userId, vocabulary_id: dbId })
      .then(function (res) { if (res.error && res.error.code !== "23505") throw mapDbError(res.error); return true; });
  }

  function removeFavorite(userId, dbId) {
    return sb().from("user_favorites").delete().eq("user_id", userId).eq("vocabulary_id", dbId)
      .then(function (res) { if (res.error) throw mapDbError(res.error); return true; });
  }

  function fetchMyProgress(userId) {
    return sb().from("user_learning_progress").select("vocabulary_id,status").eq("user_id", userId)
      .then(function (res) { if (res.error) throw mapDbError(res.error); return res.data; });
  }

  // status: "LEARNING" | "LEARNED" | "NOT_STARTED". NOT_STARTED removes the row.
  // Update first, insert if nothing matched: the update grant covers status only (no upsert on keys).
  function setMyProgress(userId, dbId, status) {
    var q = sb().from("user_learning_progress");
    if (status === "NOT_STARTED") {
      return q.delete().eq("user_id", userId).eq("vocabulary_id", dbId)
        .then(function (res) { if (res.error) throw mapDbError(res.error); return true; });
    }
    return q.update({ status: status }).eq("user_id", userId).eq("vocabulary_id", dbId).select("vocabulary_id")
      .then(function (res) {
        if (res.error) throw mapDbError(res.error);
        if (res.data && res.data.length) return true;
        return q.insert({ user_id: userId, vocabulary_id: dbId, status: status })
          .then(function (ins) { if (ins.error) throw mapDbError(ins.error); return true; });
      });
  }

  // Password change from My Profile: the same reset email flow as Forgot Password.
  function sendPasswordChangeEmail(email) {
    return requestPasswordReset(email, appRedirect());
  }

  window.ITB_API = {
    isConfigured: isConfigured,
    mapWord: mapWord,            // exported for tests
    mapDbError: mapDbError,
    fetchVocabularyStats: fetchVocabularyStats, fetchWordSummaries: fetchWordSummaries,
    fetchCodesByIds: fetchCodesByIds, fetchDbIdForCode: fetchDbIdForCode,
    fetchVocabularyPage: fetchVocabularyPage,
    fetchCategories: fetchCategories,
    signUp: signUp, signIn: signIn, signOut: signOut, resendConfirmation: resendConfirmation, appRedirect: appRedirect,
    previewWorkbook: previewWorkbook, importWorkbook: importWorkbook, fetchImportHistory: fetchImportHistory,
    getSession: getSession, onAuthChange: onAuthChange, fetchMyRole: fetchMyRole,
    fetchAllWordsForAdmin: fetchAllWordsForAdmin, setPublished: setPublished,
    saveWord: saveWord, softDeleteWord: softDeleteWord,
    requestPasswordReset: requestPasswordReset, updatePassword: updatePassword,
    fetchMyProfile: fetchMyProfile, saveProfile: saveProfile, fetchAvatars: fetchAvatars,
    fetchMyFavoriteIds: fetchMyFavoriteIds, addFavorite: addFavorite, removeFavorite: removeFavorite,
    fetchMyProgress: fetchMyProgress, setMyProgress: setMyProgress, sendPasswordChangeEmail: sendPasswordChangeEmail
  };
})();
