# Test Results — THE IT BRIDGE V0.3.2 (DEV build)

## 1. Môi trường chạy
| Thành phần | Phiên bản / ghi chú |
|---|---|
| Node.js | v22.23.5 |
| npm | 10.9.9 |
| PGlite (PostgreSQL trong WASM) | 0.6.2 (khóa trong `tests/package-lock.json`) |
| jsdom | 24.1.3 |
| React / ReactDOM | 18.3.1 (test chạy bản UMD trong jsdom) |
| Supabase SDK | 2.120.0 (chỉ dùng cho index.html; test dùng mock client, không gọi mạng) |
| Supabase thật | **Không có.** Không có URL/key DEV nên không kết nối được. |

Lệnh chạy: `cd tests && npm ci && npm test`. Exit code: **0**. Log đầy đủ: `tests/` (chạy lại để tạo log).

## 2. Kết quả tổng hợp (đã chạy)

| Bộ test | Môi trường | Kết quả |
|---|---|---|
| test_db.js | PGlite | **36 PASS, 0 FAIL** |
| test_privileges.js | PGlite (catalog) | **28 PASS, 0 FAIL** |
| test_rpc.js | PGlite | **11 PASS, 0 FAIL** |
| test_admin_write.js | PGlite | **23 PASS, 0 FAIL** |
| test_seed_idempotent.js | PGlite | **11 PASS, 0 FAIL** |
| test_roundtrip.js | PGlite | **PASS** (62 mục từ liên quan khớp V0.2 từng trường) |
| test_search_parity.js | PGlite + Node vm | **28 PASS, 0 FAIL** |
| test_api_paging.js | Node vm + mock client | **17 PASS, 0 FAIL** |
| smoke.js | jsdom + mock client | **20 PASS, 0 FAIL** (ALL SMOKE PASS) |

Tổng: **174 check riêng lẻ PASS, 0 FAIL**, cộng một so sánh round-trip 62 mục.

Lưu ý quan trọng: **tất cả kết quả trên là kiểm thử trên PGlite / jsdom / mock. Không có kết quả nào là integration test trên Supabase thật.**

## 3. Những gì ĐÃ thực hiện
- Chạy 3 migration theo thứ tự, và chạy lại lần hai (idempotency) trên PGlite.
- Kiểm tra RLS, grant cột, grant hàm, SECURITY DEFINER, search_path bằng catalog PostgreSQL.
- Kiểm tra giới hạn 3+3 khi INSERT và UPDATE; kiểm tra code bất biến.
- Kiểm tra seed không ghi đè chỉnh sửa của ADMIN (sau sửa, ẩn, xóa mềm, xóa mẫu câu).
- Kiểm tra fold tìm kiếm giữa trình duyệt và SQL trên bộ mẫu, và tìm kiếm thực tế trên dữ liệu 10 từ + 1 từ thử.
- Kiểm tra truy vấn phân trang được gửi đúng (bộ lọc, range, sắp xếp, xử lý ký tự đặc biệt, không gửi request khi danh sách rỗng).
- Kiểm tra UI render: trang chủ, từ vựng, Support Us (mở, đóng bằng ×, Esc, nền; không tự bật), khách vào được Support Us, trạng thái chưa cấu hình.
- Kiểm tra `npm ci` cài đúng phiên bản đã khóa (69 gói).
- Kiểm tra `scripts/build-config.mjs`: tạo config từ biến môi trường; từ chối URL sai và key có chữ `secret`/`service_role`; sinh placeholder khi thiếu biến. Đã chạy thủ công.
- Kiểm tra cú pháp: `node --check` cho `js/*.js`, `scripts/*.mjs`; YAML của workflow keep-alive được parse.
- Kiểm tra không có secret trong repo bằng grep (chỉ thấy văn bản hướng dẫn).

## 4. Những gì CHƯA thực hiện
| Hạng mục | Lý do | Rủi ro |
|---|---|---|
| Kết nối Supabase thật (DEV) | Không có project DEV và key trong môi trường này | Mọi hành vi phụ thuộc Supabase (PostgREST, Auth, email, PASSWORD_RECOVERY, default grants) chưa được xác nhận |
| Email xác nhận, email khôi phục, redirect URL | Cần inbox thật và cấu hình dashboard | Luồng quên/đặt lại mật khẩu có thể không hoạt động |
| Trình duyệt thật: Admin sửa/thêm/xóa qua form | jsdom không kiểm tra đủ tương tác | Lỗi UI của form nhiều trường chưa biết (KI-07) |
| Kiểm tra trên điện thoại thật (Support Us, AC-022) | Chỉ có CSS media query | Bố cục có thể lệch trên màn hình nhỏ |
| Race condition thật (hai kết nối ghi đồng thời) | PGlite chỉ có một kết nối | Giới hạn 3+3 dưới tải đồng thời chưa được chứng minh (KI-10) |
| Backup/restore thật bằng pg_dump và scripts/backup.mjs | Không có DB và tài khoản ADMIN thật | Quy trình trong BACKUP_RESTORE.md chưa được kiểm chứng |
| Chạy migration trên Postgres/Supabase thật (kể cả chạy lại trên DB V0.3.1) | Chỉ có PGlite | Khác biệt phiên bản Postgres có thể làm lỗi (KI-16) |
| Kiểm tra CDN và SRI | CDN không truy cập được từ môi trường này | Chưa có integrity attribute (KI-08) |

## 5. Còn lại trước khi lên PROD
Xem [PROD_DEPLOY.md](PROD_DEPLOY.md) mục 0. Tối thiểu cần:
1. Chạy `npm test` và đối chiếu lại kết quả trên máy có Node.
2. Thực hiện các mục TC-M-01 đến TC-M-15 trong [TEST_CASES.md](TEST_CASES.md) trên DEV thật, ghi kết quả thật vào file này.
3. Kiểm tra grant thật (TC-M-14) và so với SECURITY_REVIEW.md.
4. Chốt các quyết định mở trong KNOWN_ISSUES.md.

---

## V0.3.3 — kết quả chạy trong môi trường làm việc

Lệnh: `npm test` trong `tests/` (Node, PGlite 0.6.2, jsdom 24.1.3, React 18.3.1).

| Suite | Kết quả | Ghi chú |
|---|---|---|
| test:db | 36 đạt / 0 lỗi | PGlite, không phải Postgres thật (KI-16) |
| test:privileges | 28 / 0 | |
| test:rpc | 11 / 0 | |
| test:admin-write | 23 / 0 | |
| test:seed | 11 / 0 | |
| test:roundtrip | Đạt, 10 từ và 62 mục liên quan khớp V0.2 | |
| test:search | 28 / 0 | |
| test:paging | 17 / 0 | |
| test:footer (mới) | 63 / 0 | jsdom, mock Supabase |
| test:ui (smoke) | ALL SMOKE PASS | Đã tải `site-config.js`, `legal.js` |

**Chưa chạy trong V0.3.3 (cần thiết bị và DEV thật):** TC-FT-M01 đến M03, TC-LG-M01 đến M02, TC-M-01 đến TC-M-15 (xem TEST_CASES.md). Jsdom không kiểm tra được bố cục thật, liên kết mạng xã hội có mở được hay không, và logo thật vì file chưa có.

---

## V0.3.3.1 DEV — actual results

Command: `cd tests && npm test` (exit code 0). Environment: Node, PGlite 0.6.2, jsdom 24.1.3, React 18.3.1. **Scratch PGlite and jsdom only. No Supabase DEV or PROD was used.**

| Suite | Result | Notes |
|---|---|---|
| test_db | 36 passed, 0 failed | existing |
| test_privileges | 28 passed, 0 failed | existing |
| test_rpc | 11 passed, 0 failed | existing |
| test_admin_write | 23 passed, 0 failed | existing |
| test_seed_idempotent | 11 passed, 0 failed | existing |
| test_roundtrip | PASS: 10 words, 62 related items match V0.2 | existing |
| test_search_parity | 28 passed, 0 failed | existing |
| test_api_paging | 17 passed, 0 failed | existing |
| test_membership (new) | 59 passed, 0 failed | PGlite, migrations 0001→0004 |
| test_future_drafts (new) | 20 passed, 0 failed | drafts on scratch PGlite only |
| test_rollback (new) | 9 passed, 0 failed | PGlite |
| test_docs_sync (new) | 4 passed, 0 failed | generated docs match catalog |
| test_assets (new) | 10 passed, 0 failed, **1 BLOCKED** | logo file missing (BUG-005) |
| test_footer | 63 passed, 0 failed | jsdom |
| test_account_ui (new) | 66 passed, 0 failed | jsdom, mock Supabase (no RLS in mock) |
| smoke | 20 checks, ALL SMOKE PASS | jsdom |

**Totals:** 406 automated checks passed (385 in suites listed with counts, 20 smoke, 1 round-trip line), 0 failed, 1 blocked.

### Executed vs not executed
- **Executed (automated, local):** everything above.
- **Not executed:** all TC-M-* and TC-*-M* manual cases in TEST_CASES.md; any run against Supabase DEV or PROD; logo checks (blocked); responsive layouts on real devices; live email delivery; cross-device sync between two real browsers.
- **Requiring Supabase DEV:** TC-MIG-M01, TC-ONB-M01/M02, TC-SYNC-M01, TC-AUTH-M01, TC-ROLL-M01, and the RLS behaviour checks listed in KI-30.

### Defects found during this work
- Profile race on first load (completed member sent to Profile Setup for one render). Fixed. Covered by test B-03.
- Smoke and footer harnesses did not load `account.js`; fixed.
- Smoke expected the old label "IT Vocabulary"; updated to "IT Goi".
- Test-only: shared fixtures mutated between cases; fixed by cloning in the mock.
- Test-only: a leaderboard column regex matched `avatar_id`; corrected.

### Syntax and compatibility
- `node --check` passes for all browser and tooling scripts (checked in `test_assets`).
- Migrations 0001–0003 are unchanged, and `test_membership` runs them before 0004 without error.

## V0.3.3.2 – Actual results (local, branch feature/v0.3.3.2)

Automated (`npm test` in tests/, exit 0):

| Suite | Result |
|---|---|
| test_db | 36 PASS, 0 FAIL |
| test_privileges | 28 PASS, 0 FAIL |
| test_rpc | 11 PASS, 0 FAIL |
| test_admin_write | 23 PASS, 0 FAIL |
| test_seed_idempotent | 11 PASS, 0 FAIL |
| test_roundtrip | PASS |
| test_search_parity | 28 PASS, 0 FAIL |
| test_api_paging | 17 PASS, 0 FAIL |
| test_membership | 59 PASS, 0 FAIL |
| test_future_drafts | 20 PASS, 0 FAIL |
| test_rollback | 9 PASS, 0 FAIL |
| test_docs_sync | 4 PASS, 0 FAIL |
| test_assets | 10 PASS, 0 FAIL, 1 BLOCKED (logo missing, BUG-005) |
| test_footer | 63 PASS, 0 FAIL |
| test_account_ui | 66 PASS, 0 FAIL |
| smoke | ALL SMOKE PASS (includes 12 new V0.3.3.2 checks) |

Layout (headless Google Chrome, local React copy, CDN unreachable from the test environment):

| Width | Horizontal overflow | Support Us visible |
|---|---|---|
| 320px | No (page 305px) | Yes |
| 375px | No | Yes |
| 390px | No | Yes |
| 768px | No | Yes |
| 1024px | No | Yes |
| 1280px | No | Yes |
| 1440px | No | Yes |

Header height on phones is about 250px (KI-50).

NOT RUN: visual review of each screen, Safari and Firefox, real devices, Supabase DEV, manual cases TC-RESP-M01..M03, TC-NAV-M01. Do not treat these as PASS.

## V0.3.3.3 – Actual results (branch feature/v0.3.3.3, based on origin/main 4906ac4)

Automated (`npm test`, exit 0, with `ITB_REST_URL=http://localhost:3000`):

| Suite | Result |
|---|---|
| test_db / privileges / rpc / admin_write / seed / roundtrip / search / paging | 36 / 28 / 11 / 23 / 11 / PASS / 28 / 17 PASS, 0 FAIL |
| test_membership / future_drafts / rollback / docs | 59 / 20 / 9 / 4 PASS, 0 FAIL |
| test_assets | 11 PASS, 0 FAIL, 0 BLOCKED (logo present on origin/main) |
| test_footer / test_account_ui | 63 / 66 PASS, 0 FAIL |
| test_embed_hints (new) | 14 PASS, 0 FAIL, 0 NOT TESTED (live PostgREST run) |
| smoke | ALL SMOKE PASS |

Regression proof for PGRST201 (test_embed_hints run against the original `origin/main` api.js): 8 PASS, 5 FAIL. The failures are the bare embed and HTTP 300 with PGRST201.

Integration (local, real software, not Supabase cloud):
- PostgreSQL 16.4 with migrations 0001–0004 and seed 0002. PostgREST 12.2.3, anon role.
- Original query: HTTP 300, PGRST201, both relationships listed.
- Fixed query: HTTP 200, 10 rows, `Content-Range: 0-4/10` for a page of 5. Outgoing related counts equal the `vocabulary_id` foreign key counts (IT-0001:6, IT-0002:5, IT-0003:5, IT-0004:6, IT-0005..IT-0010: 5 each; total 52). Target-FK counts differ, which confirms the hint matters. Nested `target` resolves (IT-0008→IT-0009, IT-0009→IT-0008). Admin-style query returns 10 rows. Search by term returns IT-0001.
- Headless Chrome, served with the local REST proxy: original code shows "Không tải được từ vựng." and 0 words. Fixed code shows 10 words, related sections (for example 乖離, 齟齬), and homepage statistics (10 IT vocabulary words, 52 related words; 0 of 10 learned because this is a guest session).

NOT TESTED:
- Supabase DEV and Production (cloud PostgREST, GoTrue, real JWT claims, real RLS as an authenticated member or admin).
- Member and admin flows with a real session (progress, favourites, admin edit lists).
- Cloudflare Pages deployment of V0.3.3.3.
- Safari, Firefox, real phones.
- Manual cases from earlier releases that depend on Supabase DEV (TC-MIG-M01, TC-ONB-M01/M02, TC-SYNC-M01, TC-AUTH-M01, TC-ROLL-M01, TC-RESP-M01..M03, TC-NAV-M01).

