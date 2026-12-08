# Security Review — RLS, column privileges, SECURITY DEFINER, quyền RPC (V0.3.2)

Phạm vi: schema `public` trong `supabase/migrations/0001..0003`. Kiểm chứng bằng `tests/test_privileges.js` (đọc catalog PostgreSQL) và `tests/test_db.js`, `tests/test_rpc.js`, `tests/test_admin_write.js` trên PGlite.
**Lưu ý:** PGlite không phải Supabase. Các vai trò `anon`/`authenticated` và schema `auth` là stub. Xem mục 6.

## 1. Ma trận quyền (sau V0.3.2)

| Đối tượng | anon | authenticated | Ghi chú |
|---|---|---|---|
| `vocabularies` | SELECT (RLS: đã công khai, chưa xóa; hoặc ADMIN) | SELECT (cùng RLS) | Không INSERT/UPDATE/DELETE. Ghi qua RPC. |
| `vocabulary_examples`, `vocabulary_patterns`, `related_words` | SELECT (RLS theo bảng cha) | SELECT (cùng RLS) | Không INSERT/UPDATE/DELETE. |
| `categories` | SELECT | SELECT | |
| `profiles` | Không có quyền | SELECT (RLS: của chính mình hoặc ADMIN); UPDATE chỉ cột `display_name` | Cột `role` không có quyền UPDATE. |
| `admin_save_vocabulary(jsonb, uuid)` | Không EXECUTE | EXECUTE | SECURITY DEFINER, `search_path = public`, tự kiểm tra `is_admin()`. |
| `admin_set_published(uuid, boolean)` | Không EXECUTE | EXECUTE | Như trên. |
| `admin_soft_delete_vocabulary(uuid)` | Không EXECUTE | EXECUTE | Như trên. |
| `is_admin()` | EXECUTE | EXECUTE | Cần cho RLS chạy dưới vai trò anon/authenticated. Trả false nếu không đăng nhập. Không lộ dữ liệu. |
| `fold_vi(text)` | EXECUTE | EXECUTE | Hàm thuần, không đọc bảng. |
| `handle_new_user()`, `enforce_related_limit()`, `vocabularies_guard_code()`, `vocabularies_search_text()`, `touch_updated_at()` | Không EXECUTE | Không EXECUTE | Chỉ dùng làm trigger. PostgreSQL chạy trigger không cần quyền EXECUTE của người gây ra sự kiện (đã xác nhận bằng test RPC dưới vai trò authenticated). |

## 2. Các vấn đề đã tìm thấy và đã sửa trong V0.3.2

| ID | Mức | Vấn đề (V0.3.1) | Sửa trong V0.3.2 | Kiểm chứng |
|---|---|---|---|---|
| SEC-R01 | High | `authenticated` có quyền INSERT/UPDATE trực tiếp trên `vocabularies` và các bảng con. Cột `code`, `created_by`, `updated_by` có thể bị sửa trực tiếp dù RLS giới hạn hàng. | Bỏ mọi quyền ghi trực tiếp. Ghi qua RPC duy nhất. Thu hồi quyền cột `code`, `created_by`, `updated_by`. | test_privileges.js (cột + bảng), test_db.js (INSERT trực tiếp bị từ chối) |
| SEC-R02 | High | `setPublished` dùng UPDATE trực tiếp. Sau khi bỏ quyền ghi, chức năng này sẽ lỗi. | Thêm RPC `admin_set_published`, client gọi RPC. | test_api_paging.js (publish dùng RPC) |
| SEC-R03 | Medium | RPC `admin_create_vocabulary` cũ còn tồn tại song song với `admin_save_vocabulary`. | Xóa hàm cũ trong 0001. | test_privileges.js |
| SEC-R04 | Medium | Trigger giới hạn từ liên quan chỉ chạy khi INSERT. Có thể đổi `relation_type` bằng UPDATE để vượt giới hạn 3+3. | Trigger chạy cả UPDATE (`before insert or update of relation_type, vocabulary_id`). | test_db.js ("UPDATE cannot push antonym group over 3") |
| SEC-R05 | Medium | Race condition: hai luồng ghi đồng thời có thể cùng qua bước đếm và vượt giới hạn. | Trigger khóa dòng cha (`select ... for update`) trước khi đếm. | Có trong code. **Chưa kiểm thử đồng thời thật** (PGlite một kết nối). Xem KI-10. |
| SEC-R06 | Medium | `code` có thể đổi sau khi tạo. | Trigger `vocabularies_guard_code` và kiểm tra trong RPC. | test_db.js, test_admin_write.js |
| SEC-R07 | Medium | Hàm trigger và `is_admin()` có EXECUTE cho PUBLIC mặc định. | Thu hồi EXECUTE không cần thiết. Giữ EXECUTE cho `is_admin()` và `fold_vi()` (cần cho RLS/tìm kiếm). | test_privileges.js |
| SEC-R08 | Low | Seed 0002 (V0.3.1) dùng `on conflict do update` và `is_published = true`: chạy lại sẽ ghi đè chỉnh sửa và công khai lại từ đã ẩn. | Seed chỉ chèn từ chưa tồn tại; children chỉ ghi cho từ vừa được chèn. | test_seed_idempotent.js (11 check) |
| SEC-R09 | Low | Chuỗi đăng nhập/đăng ký/đặt lại mật khẩu có thể tiết lộ email có tài khoản hay không. | Thông báo chung. Chỉ giới hạn tần suất được báo riêng. | Xem AUTH_SETUP.md mục 4. Chưa kiểm thử trên Supabase thật. |

## 3. SECURITY DEFINER
- Mọi hàm `admin_*` là SECURITY DEFINER, có `set search_path = public`, và gọi `public.is_admin()` ngay đầu thân hàm. Test kiểm tra cả ba điều kiện này.
- `is_admin()` là SECURITY DEFINER để đọc `profiles` mà không đệ quy RLS. Có `set search_path = public`. Đọc `auth.uid()` (schema `auth`, tham chiếu đầy đủ).
- `handle_new_user()` là SECURITY DEFINER để ghi `profiles` khi có người dùng mới. Luôn gán role `USER`; không đọc role từ `raw_user_meta_data` (SEC-003).

## 4. Các điểm chưa kiểm chứng và rủi ro còn lại
- **Supabase thật:** cấu hình mặc định của Supabase có thể cấp thêm quyền cho `anon`/`authenticated` qua default privileges trên schema `public`. Phải chạy `select grantee, privilege_type from information_schema.role_table_grants where table_schema='public'` trên DEV thật và so với bảng ma trận mục 1. **Chưa thực hiện.**
- **RLS thật:** policy trên Supabase chạy với JWT thật. Chỉ kiểm tra bằng `set role` + `request.jwt.claim.sub` trên PGlite.
- **Khóa công khai:** `vocabulary_*` đọc được bởi anon với đúng các hàng công khai. Đây là chủ đích (Q-001).
- **Rate limit và brute force đăng nhập:** do Supabase Auth xử lý. Chưa cấu hình thêm.
- **Lộ dữ liệu qua tìm kiếm:** `search_text` chứa `code`, `word`, `reading`, `romaji`, `meaning`, `note`, chỉ của hàng công khai (RLS). Không chứa dữ liệu nhạy cảm.
- **Secret trong repo:** không có. Quét bằng grep `service_role|secret` chỉ thấy văn bản hướng dẫn.

## 5. Quy trình giữ quyền đúng
- Mọi thay đổi quyền (GRANT/REVOKE/policy/SECURITY DEFINER) phải kèm cập nhật `test_privileges.js` và bảng mục 1.
- Không thêm quyền ghi trực tiếp cho `authenticated`. Nếu cần ghi mới, viết RPC mới có `is_admin()`.

## 6. Giới hạn của việc review này
Review được thực hiện bằng đọc mã và kiểm thử catalog trên PGlite. Đây **không** phải penetration test và **không** thay thế việc kiểm tra quyền trên project Supabase thật.
