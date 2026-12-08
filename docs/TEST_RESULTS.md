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
