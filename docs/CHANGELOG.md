# Change Log

## V0.3.2 (DEV) — so với V0.3.1

### Cơ sở dữ liệu (3 migration)
- **0001**: thêm `search_text` (tìm kiếm đã bỏ dấu, backfill cho dữ liệu cũ, không đổi `updated_at`); hàm `fold_vi`; trigger giữ `search_text`; trigger giới hạn 3+3 chạy cả UPDATE và khóa dòng cha (chống race); trigger `code` bất biến; bỏ toàn bộ quyền ghi trực tiếp cho `anon`/`authenticated` trên bảng nội dung; bỏ policy ghi; thu hồi EXECUTE không cần thiết; xóa RPC `admin_create_vocabulary` cũ.
- **0002**: seed viết lại. Chỉ chèn từ chưa tồn tại (`on conflict do nothing`); child rows chỉ ghi cho từ vừa được chèn. Không ghi đè, không công khai lại, không khôi phục dữ liệu ADMIN đã sửa/ẩn/xóa. Sinh bởi `tests/gen_seed.js`.
- **0003**: `admin_save_vocabulary` (ghi `usage` và `nuance`; code bất biến khi sửa; kiểm tra trường bắt buộc); thêm `admin_set_published`; `admin_soft_delete_vocabulary` giữ nguyên. Mọi hàm kiểm tra `is_admin()`.

### API (`public/js/api.js`)
- `fetchVocabularyPage`: phân trang phía server (20/trang), tìm kiếm trên `search_text`, lọc danh mục, lọc yêu thích và trạng thái bằng danh sách mã từ LocalStorage. Lỗi thành promise bị reject, không crash render.
- Publish dùng RPC `admin_set_published` (không còn UPDATE trực tiếp).
- Map `usage` và `nuance`.
- Lỗi `CODE_IMMUTABLE`, `NOT_FOUND`; thông báo đăng nhập/đăng ký/đặt lại mật khẩu chung, không tiết lộ tài khoản tồn tại.
- `signOut` dùng scope `local`, lỗi từ xa không làm treo app.
- `requestPasswordReset` trả kết quả trung tính; chỉ báo giới hạn tần suất.

### Giao diện (`public/js/app.js`)
- **IT Vocabulary**: phân trang phía server thay cho lọc toàn bộ trên client. Giữ tìm kiếm, lọc lĩnh vực, lọc trạng thái, Yêu thích, flashcard, xáo trộn, liên kết từ liên quan. Flashcard tải tối đa 500 thẻ (KI-03).
- Thẻ từ hiện thêm **Cách dùng** và **Sắc thái** khi có nội dung.
- **Form ADMIN** viết lại: mỗi trường một ô nhập riêng; câu ví dụ, mẫu câu, đồng nghĩa, trái nghĩa/tương phản là danh sách có nút thêm/xóa từng mục; loại ANTONYM/CONTRAST chọn bằng select; giới hạn 3+3 hiển thị và chặn trên UI; mã từ chỉ đọc khi sửa; có cách dùng (usage) và sắc thái (nuance). Không dùng ký tự `|` để phân cách.
- Sửa từ (Sửa), xóa mềm có hai bước xác nhận (Xóa → Xác nhận xóa / Hủy).
- Thông báo khi đăng xuất từ xa lỗi.
- **FR-012 Support Us** (mới): mục "❤️ Support Us" ở Header và Footer; modal có tiêu đề, mô tả, QR placeholder tĩnh (`img/qr-placeholder.svg`), lời cảm ơn; đóng bằng ×, Esc, hoặc bấm nền. Không cần đăng nhập, không popup tự động, không lưu dữ liệu, không bảng mới, không payment/banking API.

### Triển khai và cấu hình
- Cấu trúc lại: toàn bộ web nằm trong `public/` (Cloudflare Pages output directory). SQL, scripts, tests, docs, backups nằm ngoài.
- `scripts/build-config.mjs`: sinh `public/js/config.js` từ biến môi trường `ITB_SUPABASE_URL`, `ITB_PUBLISHABLE_KEY`, `ITB_REQUIRE_CONFIG`. Từ chối key có chữ `secret`/`service_role`.
- SDK Supabase cố định `@2.120.0` (trước đây `@2`). React vẫn 18.3.1.
- `tests/package.json` khóa phiên bản chính xác; có `package-lock.json`.
- Keep-alive workflow: mặc định tắt, chỉ chạy khi biến repo `ITB_KEEP_ALIVE=true`; không đảm bảo chống pause (KI-01).
- `scripts/backup.mjs`: giữ nguyên chức năng V0.3.1 (content backup).
- `.gitignore`: thêm `backups/`, `.env`, `node_modules/`.

### Kiểm thử
- Test mới: `test_privileges.js` (28), `test_seed_idempotent.js` (11), `test_search_parity.js` (28), `test_api_paging.js` (17).
- Test cập nhật: `test_db.js` (36, thêm kiểm tra UPDATE, code bất biến, quyền ghi trực tiếp), `test_rpc.js` (11), `test_admin_write.js` (23), `smoke.js` (20, thêm Support Us).

### Không thay đổi
- 10 từ vựng hiện có: mã, nội dung tiếng Nhật và tiếng Việt, ví dụ, mẫu câu, từ liên quan giữ nguyên (đã kiểm tra bằng round-trip 62 mục).
- Nhận diện thương hiệu, React + CSS hiện tại, kiến trúc Supabase/PostgreSQL, Cloudflare Pages.
- Production V0.2 không bị ảnh hưởng (không có thay đổi nào được deploy vào production).

---

## V0.3.3 — Footer, nhận diện thương hiệu, trang pháp lý

### Footer (mục 19, `public/js/app.js` → `SiteFooter`)
- Footer dùng chung, hiển thị trên mọi trang (Khách, USER, ADMIN; #home, #vocabulary, #login, #signup, #forgot, #reset, #terms, #privacy, #admin).
- Nội dung: logo, slogan "Speak IT. Work Smart.", mô tả "Nền tảng học tiếng Nhật chuyên ngành IT.", thông điệp "Học tập – Chia sẻ – Kết nối cộng đồng.", nút "❤️ Support Us" (dùng lại modal FR-012).
- Liên kết mạng xã hội: Facebook và TikTok (URL xác nhận trong `site-config.js`), mở tab mới với `target="_blank" rel="noopener noreferrer"`, có biểu tượng và nhãn truy cập.
- YouTube và Contact Us: đã có cấu hình nhưng **ẩn** cho đến khi có thông tin hợp lệ. Hiển thị chỉ khi `enabled === true` và URL bắt đầu bằng `https://`.
- Liên kết Điều khoản sử dụng và Chính sách bảo mật mở hai trang riêng (`#terms`, `#privacy`).
- Dòng bản quyền: "© [năm hiện tại] THE IT BRIDGE. All rights reserved." (năm lấy tự động).
- Bố cục: hai cột từ 768px, một cột trên điện thoại.
- Không có bảng DB mới cho thông tin tĩnh của footer. Không có dịch vụ trả phí, không thêm thư viện.

### Cấu hình tập trung (`public/js/site-config.js`, mới)
- `window.ITB_SITE`: brand, social[], contact, legal (`reviewed`, `lastUpdated`, `publicRankingEnabled`), icons.
- URL không còn được gõ cứng ở nhiều nơi; mọi URL mạng xã hội nằm ở đây.
- Không chứa khóa bí mật.

### Trang pháp lý (`public/js/legal.js`, mới; `LegalPage` trong `app.js`)
- Điều khoản sử dụng và Chính sách bảo mật, nội dung khớp với chức năng thực tế (tiến độ học và yêu thích lưu trong localStorage, không gửi lên máy chủ; ranking công khai chưa triển khai và cần đồng ý riêng).
- Khi `legal.reviewed = false` hiển thị banner "Bản nháp" (KI-22).
- Các điểm chưa xác định ghi rõ `[CHƯA XÁC ĐỊNH]`, không tự bịa.

### Nhận diện thương hiệu (mục 20)
- Component `BrandLogo`: `<img>` với chiều cao cố định bằng CSS, chiều rộng `auto` (giữ tỉ lệ, không kéo giãn). Nếu file lỗi, hiển thị chữ "THE IT BRIDGE" thay thế.
- Logo dùng ở: header (eager), footer (lazy), màn hình đăng nhập và đăng ký (`auth-logo`).
- Favicon: `assets/brand/logo.webp` (trong `index.html`).
- Bảng màu: Navy #0B1736, Cyan #00BFF3, White #FFFFFF, Yellow #FFD700 (biến CSS).
- Xóa ô "IB" và dòng chữ thương hiệu/tagline cũ ở header.
- **Logo gốc `logo_culture_v3.webp` chưa có trong môi trường làm việc. Không tạo hoặc vẽ lại logo.** Cần đặt file vào `public/assets/brand/logo.webp` (xem KI-20).
- Chưa có màn hình thiết lập hồ sơ và màn hình tải (loading) trong ứng dụng, nên chưa gắn logo ở đó (KI-24).

### Kiểm thử
- Test mới: `tests/test_footer.js` (63 kiểm tra), chạy trong `npm test` (`test:footer`).
- `smoke.js` tải thêm `site-config.js` và `legal.js`.

### Không thay đổi
- Dữ liệu từ vựng, schema, RPC, RLS, Support Us (AC-019 đến AC-024).
- Production V0.2 không bị ảnh hưởng.

---

## V0.3.3.1 DEV — membership, navigation, database foundation

Branch `feature/v0.3.3.1`. Based on the V0.3.3 source. `main` is not changed. Not deployed. Migration 0004 not run on any remote database.

### Database (BUG-003, BUG-004)
- `0004_v0331_membership.sql` (additive): `avatars` (24 rows), `profiles.nickname`, `profiles.avatar_id`, `profiles.profile_completed_at` with constraints, `user_learning_progress`, `user_favorites`, RPC `save_profile`, helper `is_profile_complete()`, RLS and column grants.
- `supabase/rollback/0004_down.sql` (manual, destructive for membership data).
- `tests/test_membership.js` (59), `tests/test_rollback.js` (9).

### Membership UI (BUG-001, BUG-002)
- `public/js/account.js` (new): nickname rules, Profile Guard decision, Profile Setup, avatar picker, account dropdown, My Profile, My Learning.
- `public/js/app.js`: header shows exactly six items (IT Goi active); Admin Portal moved into the account dropdown; guard routes; guest and member state kept separate; member favourites and progress synced through Supabase.
- `public/js/api.js`: profile, avatar, favourite and progress functions.
- `public/css/styles.css`: membership styles.
- `public/index.html`: loads `account.js`.
- `tests/test_account_ui.js` (66).

### Assets (BUG-005)
- `scripts/generate-avatars.mjs` and 24 SVG files in `public/assets/avatars/` (AV001–AV024).
- Logo `public/assets/brand/logo.webp` **still missing**. Not generated. BLOCKED.

### Future architecture (BUG-006)
- `supabase/future/0101`–`0104` drafts and `README.md`. Not in `migrations/`. Validated on a scratch database only.
- `tests/gen_docs.js` (with `tests/lib/schema_docs.js`) generates `docs/RLS_MATRIX.md` and `docs/DATA_DICTIONARY.md` from the catalog. `tests/test_docs_sync.js` keeps them current.
- `tests/test_future_drafts.js` (20).

### Documentation (BUG-007)
- New: CLAUDE.md, REQUIREMENTS.md, REVIEW_FEEDBACK.md, DATABASE_DESIGN.md, RLS_MATRIX.md, DATA_DICTIONARY.md, ROADMAP.md, MIGRATION_GUIDE.md, ROLLBACK_GUIDE.md.
- Updated: REQUIREMENT_TRACEABILITY.md (sections 1–20 and BUG-001 to 007), TEST_CASES.md, TEST_RESULTS.md, KNOWN_ISSUES.md (KI-24 resolved; KI-29 to KI-47 added), README.md, DEV_SETUP.md, PROD_DEPLOY.md.
- `CHANGE_LOG.md` renamed to `CHANGELOG.md`.

### Tests
- `npm test` runs all suites. `test_assets` reports the logo as BLOCKED, not PASS.
- `smoke.js`: header label updated from "IT Vocabulary" to "IT Goi".
- `test_footer.js`: now loads `account.js`.

### Defects found and fixed during this work
- Profile race: a signed-in user's profile was briefly "ready with no profile", so a completed member could be sent to Profile Setup. Fixed: session without its own profile is "loading" (test B-03).
- Mock fixtures were shared between tests and mutated (test-only, fixed).

### Not changed
- Migrations 0001–0003. Vocabulary rows. Production V0.2 on `main`.

## V0.3.3.2 – Header redesign and Japanese Light UI (UI refinement only)

### Changed
- Header is now two rows: row 1 holds the brand (logo, name, slogan) and account controls; row 2 holds the six module items.
- Header navigation uses the Japanese labels IT語彙, ITポッドキャスト, IT資料, 日本のIT文化, ITゲーム, ランキング, each with an outline SVG icon. The Japanese Culture icon has a Sakura Pink accent.
- Active navigation item uses a light-blue background. Coming Soon badges are removed from the header; the module pages keep their notice.
- Support Us uses a heart icon in a light Sakura pill and is never clipped.
- Guest account control shows the user icon and ログイン (Đăng ký kept beside it).
- Light theme tokens (`--primary #0284C7`, `--light-blue #E0F2FE`, `--sakura #F4A6B7`, `--sakura-bg #FFF1F4`, `--washi #FAF9F6`, `--surface #FFFFFF`, `--text #172B4D`, `--text-2 #64748B`, `--border #E2E8F0`, `--gold #D4AF37`) replace the navy palette. Legacy variable names map onto them.
- Footer, hero, primary buttons, active chips and tags use the light palette. Footer social links are dark text on white.
- Home page and the account module use the Japanese label IT語彙 in place of IT Goi / IT Vocabulary.
- Header logo is 64px on desktop and 44px on phones. If the logo file is missing the header shows the text name only (no duplicate).

### Tests
- `smoke.js`: label checks updated to Japanese; 12 new V0.3.3.2 header and theme checks.
- `test_account_ui.js`: module labels updated; H-03 now asserts no Coming Soon in the header; H-04 uses `.support-btn`.
- `test_footer.js`: F-14 now checks the V0.3.3.2 token values.

### Not changed
- No migrations, RLS, Supabase auth logic, vocabulary data, learning progress or favourite logic. Production not deployed. `main` not modified.

### Modified files
- public/css/styles.css
- public/js/app.js
- public/js/account.js (label only)
- tests/smoke.js, tests/test_account_ui.js, tests/test_footer.js
- docs/CHANGELOG.md, docs/TEST_RESULTS.md, docs/REQUIREMENT_TRACEABILITY.md, docs/KNOWN_ISSUES.md

## V0.3.3.3 – Supabase Integration Hotfix

### Fixed
- BUG-001 (PGRST201): the vocabulary select embedded `related_words` without naming a foreign key. The table has two foreign keys to `vocabularies`, so PostgREST refused the query and the IT語彙 module showed "Không tải được từ vựng.". The outgoing embed now uses `related_words!related_words_vocabulary_id_fkey`. The target embed was already explicit. The response shape is unchanged.
- Affects the public list, paged search, category filter, flashcards, homepage statistics and the admin list, which all share the same select string.

### Tests
- New `tests/test_embed_hints.js` (in `npm test` as `test:embeds`): checks the query text, the foreign-key catalog, and, when `ITB_REST_URL` is set, the live PostgREST response. Without that variable the live checks are reported as NOT TESTED.
- Verified: the original query returns PGRST201 and the fixed query returns 10 rows. The test fails on the original code and passes on the fix.

### Not changed
- Database migrations, RLS, grants, foreign keys, vocabulary data, Supabase Auth, learning progress, favourites and the Japanese Light UI. No Production deployment.

### Modified files
- public/js/api.js
- tests/test_embed_hints.js (new), tests/package.json
- docs/HOTFIX_V0.3.3.3.md (new), docs/CHANGELOG.md, docs/TEST_RESULTS.md, docs/REQUIREMENT_TRACEABILITY.md, docs/KNOWN_ISSUES.md

## V0.3.4.0 — Admin workbook import (five sheets, ExcelJS) and auth hardening

### Added
- Migration 0005 (consolidated, not deployed): `import_history` (admin-only RLS), `admin_preview_workbook` and `admin_import_workbook`, with DB-level admin check, validation of all five sheets before any write, batch limits, and an atomic parent/child import. Legacy single-sheet functions are dropped.
- Admin screen "Nhập từ Excel" reads the V1.1 workbook's five sheets (`05_Categories`, `01_Vocabulary`, `02_Examples`, `03_Patterns`, `04_RelatedWords`) in the browser with ExcelJS 4.4.0 (self-hosted, lazy-loaded on that screen only). Preview, skip-existing (default), explicit update mode with confirmation, import history, and Excel template download.
- Japanese TTS buttons on pattern items and related-word examples.
- `supabase/rollback/0005_down.sql` removes the import functions and `import_history` only.

### Changed
- Import accepts .xlsx only. CSV support from the earlier draft is removed.
- Workbooks written with an `x:` SpreadsheetML prefix are read after an in-memory namespace rewrite (JSZip 3.10.1, self-hosted).

### Removed
- SheetJS (`xlsx`) from the frontend and test tree.
- `tests/test_import_db.js`, `tests/integration/import_live_check.js`, migration 0006 and its rollback (consolidated into 0005).

### Fixed (BUG-UI-001 and content, final review)
- Text contrast in the vocabulary information boxes: `--navy-2` was a background colour used as text (1.09:1). It is now the text colour `#2B4A6F`.
- `--primary` (text and buttons) changed to `#0369A1` for WCAG AA (white on the old blue measured 4.1:1; now 5.93:1). The V0.3.3.2 blue stays as `--brand` for decorative use.
- Muted counter and chevron on coloured tints use `#4E5F75` (was 4.47:1, now 6.13:1). The global `--text-2` token is unchanged.
- Every imported example is shown on the card and flashcard, each with a speak button. The duplicate speak button in related items is removed.
- ZIP limits before decompression: at most 100 parts, 8 MB per part, 24 MB in total, compression ratio at most 100:1.
- LibreOffice booleans (`TRUE()` / `FALSE()` formulas with no cached value) are read correctly.
- `smoke.js` exits non-zero when a check fails.
- Local serve of fixture sub-paths (`/__fixtures/limits/...`), with a path-escape guard.

### Fixed (auth, KI-56..KI-59)
- Sign-up now passes `emailRedirectTo` (KI-56).
- Resend confirmation email on sign-up and sign-in screens, using `auth.resend` (KI-57).
- Unconfirmed accounts get a clear message instead of "wrong password" (KI-58).
- One redirect source, `API.appRedirect()`, for sign-up, resend and password reset. Removed the `#reset` variant (KI-59).

### Tests (current)
- `tests/test_workbook_import.js` (PGlite, migrations 0001–0005, real workbook, batch and payload limits): 80 PASS.
- `tests/test_import_module.js` (import logic): 19 PASS.
- `tests/e2e/test_workbook_browser.js` (headless Chrome, ZIP limits, LibreOffice copy): 25 PASS.
- `tests/e2e/test_workbook_live.js` (Postgres, PostgREST, app in Chrome, contrast audit, content, layouts): 66 PASS, 1 NOT TESTED (audible TTS).
- `tests/test_auth_flow.js`: 9 PASS.
- Full `npm test` in `tests/`: exit 0. Details in `docs/RELEASE_V0.3.4.0.md`.
- Earlier draft counts (61 / 18 / 47 / 15) are historical and are in `docs/TEST_RESULTS.md`.

### Not included / NOT TESTED
- Audible Japanese speech (no `ja-JP` voice in headless Chrome).
- Microsoft Excel and Google Sheets output (LibreOffice copy PASS).
- Supabase Cloud DEV and Production: sign-up email, resend, redirect links, SMTP, Site URL, and the admin import.
- Physical phones and Safari or Firefox (emulated 390 px viewport only).

