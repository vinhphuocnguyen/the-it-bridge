# DEV Setup Guide (THE IT BRIDGE V0.3.3.1)

Mục tiêu: có một project Supabase **DEV** riêng, chạy 3 migration, tạo tài khoản ADMIN, và chạy site local.
Không dùng project PROD để thử nghiệm. Xem [PROD_DEPLOY.md](PROD_DEPLOY.md) cho môi trường PROD.

## 1. Tạo project DEV
1. Vào supabase.com, tạo project mới (gói Free), đặt tên có chữ `dev`, ví dụ `itbridge-dev`.
2. Ghi lại **Project URL** (`https://<ref>.supabase.co`) và **publishable key** (Project Settings → API Keys).
   - Chỉ dùng publishable key. **Không** copy service_role / secret key vào bất kỳ file nào trong repo.

## 2. Chạy 3 migration theo thứ tự
Mở **SQL Editor → New query**, dán nội dung từng file rồi bấm Run. Thứ tự bắt buộc:

| Bước | File | Ghi chú |
|---|---|---|
| 1 | `supabase/migrations/0001_v03_schema.sql` | Bảng, trigger, RLS, grant, RLS helper `is_admin()`. |
| 2 | `supabase/migrations/0002_seed_v02.sql` | Đưa 10 từ V0.2. Chạy lại không ghi đè dữ liệu đã sửa. |
| 3 | `supabase/migrations/0003_admin_write.sql` | RPC ghi dữ liệu cho ADMIN. |
| 4 | `supabase/migrations/0004_v0331_membership.sql` | Avatar, hồ sơ (nickname, avatar), tiến độ học, yêu thích. Không xóa dữ liệu. Xem `docs/MIGRATION_GUIDE.md`. |

Kiểm tra sau khi chạy (SQL Editor):

```sql
select count(*) from public.vocabularies;                       -- 10
select count(*) from public.vocabularies where is_published;    -- 10
select count(*) from public.related_words;                      -- 52
select count(*) from public.vocabularies where search_text = ''; -- 0
```

Nếu DB đã chạy V0.3.1: vẫn chạy đủ 3 file theo thứ tự trên. Không cần xóa dữ liệu.

## 3. Cấu hình Auth (DEV)
Làm theo [AUTH_SETUP.md](AUTH_SETUP.md): bật Email, bật xác nhận email, đặt Site URL và Redirect URL cho localhost và preview.

## 4. Tạo tài khoản ADMIN (DEV)
1. Đăng ký một tài khoản bằng form của site (hoặc Authentication → Users → Add user).
2. Xác nhận email nếu bật xác nhận.
3. Trong SQL Editor, đặt quyền ADMIN (thay email):

```sql
update public.profiles set role = 'ADMIN'
where id = (select id from auth.users where email = 'admin-dev@example.com');
```

Quyền ADMIN chỉ đặt bằng SQL như trên. Không có chức năng tự nâng quyền. Không lưu mật khẩu ADMIN trong repo.

## 5. Chạy site local
```bash
cd /path/to/it-bridge-v03
ITB_SUPABASE_URL=https://<dev-ref>.supabase.co \
ITB_PUBLISHABLE_KEY=<dev-publishable-key> \
node scripts/build-config.mjs
python3 -m http.server 8080 --directory public
```
Mở `http://localhost:8080`. Lệnh `build-config.mjs` ghi `public/js/config.js` (file này là file sinh ra; đừng sửa tay). Không đưa `public/js/config.js` đã điền key vào commit nếu không cần thiết.

Kiểm tra nhanh:
- Trang chủ hiện số liệu (10 từ, 52 từ liên quan).
- IT Vocabulary hiện 10 từ, tìm được `tac nghen` và `tắc nghẽn` (IT-0003).
- Nhấn **❤️ Support Us** ở Header hoặc Footer: modal mở, đóng được bằng nút × hoặc phím Esc.
- Đăng nhập ADMIN → **Quản trị** → thêm, sửa, ẩn/hiện, xóa mềm từ vựng.

## 6. Chạy test
```bash
cd tests
npm ci
npm test
```
Test chạy bằng PGlite và jsdom. **Không kết nối Supabase thật.** Danh sách test và trạng thái: [TEST_RESULTS.md](TEST_RESULTS.md).

## 7. Việc phải làm thủ công sau khi cài DEV (chưa tự động hóa)
- Thêm Redirect URL cho khôi phục mật khẩu (xem AUTH_SETUP.md). Thiếu bước này thì link trong email sẽ không mở đúng trang.
- Thử đăng ký, xác nhận email, quên mật khẩu, đặt lại mật khẩu trên DEV thật. Đây là các bước **chưa được kiểm thử tự động** (xem KNOWN_ISSUES.md KI-02).
- Tùy chọn: bật keep-alive (xem KI-01). Mặc định tắt.
