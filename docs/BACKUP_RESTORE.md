# Backup và Restore

Có hai loại backup khác nhau. Không được nhầm lẫn giữa hai loại này.

| Loại | Chứa gì | Công cụ | Ai làm được |
|---|---|---|---|
| **Content backup** (nội dung) | Từ vựng, ví dụ, mẫu câu, từ liên quan, danh mục, hồ sơ (tên hiển thị, role) | `scripts/backup.mjs` (JSON) | ADMIN, chạy trên máy tin cậy |
| **Full DB/Auth backup** (đầy đủ) | Toàn bộ schema, dữ liệu, `auth.users` (gồm mật khẩu đã băm), session, cấu hình | `pg_dump` qua chuỗi kết nối Postgres (cần mật khẩu DB) | Người có quyền owner project |

Content backup không chứa mật khẩu và không chứa `auth.users`. Full backup có dữ liệu nhạy cảm và phải được lưu ngoài repo.

## 1. Content backup (có công cụ)
```bash
ITB_SUPABASE_URL=https://<ref>.supabase.co \
ITB_PUBLISHABLE_KEY=<publishable-key> \
ITB_ADMIN_EMAIL=<admin-email> \
ITB_ADMIN_PASSWORD=<admin-password> \
node scripts/backup.mjs
```
- Đăng nhập bằng tài khoản ADMIN, đọc các bảng qua REST với RLS của ADMIN (bao gồm bản nháp và bản đã xóa mềm).
- Ghi vào `backups/<thời-điểm>/` gồm `categories.json`, `profiles.json`, `vocabularies.json`, `vocabulary_examples.json`, `vocabulary_patterns.json`, `related_words.json`, `manifest.json` (số bản ghi).
- Thư mục `backups/` đã nằm trong `.gitignore`. **Không** commit, không gửi qua kênh công khai.
- Mật khẩu ADMIN chỉ truyền qua biến môi trường trong phiên chạy. Không ghi vào file.

Lịch đề xuất: trước mỗi lần migration, trước mỗi lần deploy PROD, và định kỳ (ví dụ hàng tuần) trong thời gian đang phát triển.

## 2. Full DB backup (thủ công)
- Lấy chuỗi kết nối trong dashboard Supabase (Project Settings → Database). Thay mật khẩu database bằng giá trị thật ở máy an toàn.
- Lệnh (cần PostgreSQL client):
```bash
pg_dump "postgresql://postgres:<DB_PASSWORD>@db.<ref>.supabase.co:5432/postgres" \
  --format=custom --no-owner --file=itbridge-<env>-<date>.dump
```
- File `.dump` chứa `auth.users`. Lưu trong kho mã hóa, không trong repo.
- Gói Free **không có backup tự động có thể khôi phục theo điểm thời gian** trong phạm vi tài liệu này. Kiểm tra lại gói và chính sách hiện tại trước khi dựa vào đó (KI-12).

## 3. Restore nội dung (thủ công, CHƯA kiểm thử trên Supabase thật)
Cách an toàn nhất là khôi phục qua giao diện, không ghi trực tiếp vào bảng:
1. Đảm bảo migration 0001 và 0003 đã chạy trên project đích.
2. Đăng nhập ADMIN, mở **Quản trị**, tạo lại từ bằng form (mã từ được giữ nguyên, không đổi được sau khi tạo).
3. Đối chiếu với `vocabularies.json` và `manifest.json` (số bản ghi, số từ liên quan).

Hoặc, với project mới hoàn toàn: chạy lại 0002 (seed V0.2). Lưu ý: seed chỉ đưa 10 từ V0.2; nội dung ADMIN đã sửa sau đó không nằm trong seed và phải lấy từ content backup.

Không có script restore tự động trong V0.3.2. Thêm script này cần một đợt kiểm thử riêng (KI-13).

## 4. Restore full DB (thủ công)
```bash
pg_restore --clean --if-exists --no-owner --dbname "postgresql://postgres:<DB_PASSWORD>@db.<ref-dich>.supabase.co:5432/postgres" itbridge-<env>-<date>.dump
```
- Chỉ chạy trên project đích đã xác định. Kiểm tra kỹ `<ref-dich>` trước khi bấm Enter.
- Sau khi restore, kiểm tra lại: số bản ghi, RLS (chạy `tests/test_privileges.js` không đủ cho project thật; xem KI-02), đăng nhập ADMIN.

## 5. Kiểm tra backup có dùng được không
- Content backup: mở `manifest.json`, so sánh với `select count(*)` trên DB. Phải khớp.
- Full backup: thử restore vào project DEV tạm, không phải PROD. Chưa thực hiện trong V0.3.2 (KI-13).
