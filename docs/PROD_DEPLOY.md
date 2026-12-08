# PROD Deployment Guide (THE IT BRIDGE V0.3.3.1)

Nguyên tắc: **DEV và PROD là hai project Supabase độc lập**, hai bộ khóa độc lập, hai bộ biến môi trường độc lập trên Cloudflare Pages. Không dùng chung dữ liệu, tài khoản ADMIN, hay key.

## 0. Điều kiện trước khi lên PROD
- [ ] Đã nghiệm thu trên DEV (checklist trong [TEST_RESULTS.md](TEST_RESULTS.md) phần "Còn lại trước PROD").
- [ ] Đã thực hiện các test thủ công trên DEV thật: đăng ký, xác nhận email, đăng nhập, quên và đặt lại mật khẩu, thêm/sửa/xóa ADMIN.
- [ ] Đã có backup nội dung DEV (xem BACKUP_RESTORE.md) để tham chiếu.
- [ ] Đã chốt QR ủng hộ thật (xem KI-15). Nếu chưa, PROD sẽ hiện QR placeholder. Không được đưa placeholder lên PROD với nội dung "thật".
- [ ] Đã chốt các quyết định mở liên quan đến dữ liệu (Q-001..Q-012 trong README cũ, xem KNOWN_ISSUES.md).

## 1. Tạo project PROD
1. Tạo project Supabase mới, tên không trùng DEV, ví dụ `itbridge-prod`. Gói Free: 2 project active là giới hạn của tài khoản Free, xem KI-18.
2. Ghi lại Project URL và publishable key của PROD. Đây là hai giá trị duy nhất được đưa vào Cloudflare.
3. Không copy dữ liệu DEV sang PROD. Nội dung 10 từ được đưa vào PROD bằng chính migration 0002.

## 2. Chạy migration trên PROD
Cùng 3 file, cùng thứ tự, trong SQL Editor của project PROD:
1. `0001_v03_schema.sql`
2. `0002_seed_v02.sql`
3. `0003_admin_write.sql`
4. `0004_v0331_membership.sql` (xem `docs/MIGRATION_GUIDE.md`; chỉ sau khi đã nghiệm thu trên DEV)

Kiểm tra: `select count(*) from public.vocabularies;` = 10, `related_words` = 52, `search_text` không có dòng trống.

## 3. Cấu hình Auth (PROD)
Làm theo [AUTH_SETUP.md](AUTH_SETUP.md) với **URL của production** (Site URL và Redirect URL riêng, không có localhost). Bật xác nhận email.

## 4. Tạo ADMIN (PROD)
Đăng ký tài khoản ADMIN thật bằng email thật, xác nhận email, rồi chạy trong SQL Editor của PROD:
```sql
update public.profiles set role = 'ADMIN'
where id = (select id from auth.users where email = '<admin-email-that>');
```
Mật khẩu ADMIN không ghi vào bất kỳ file nào. Dùng trình quản lý mật khẩu.

## 5. Cloudflare Pages
Pages project dùng cùng repo, nhưng **build và output được cấu hình như sau**:

| Mục | Giá trị |
|---|---|
| Framework preset | None |
| Build command | `node scripts/build-config.mjs` |
| Build output directory | `public` |
| Root directory | (để trống) |
| Node version | 18 hoặc cao hơn (build script không có dependency npm) |

Biến môi trường, đặt **riêng cho từng môi trường**:

| Môi trường | Biến | Giá trị |
|---|---|---|
| Preview (DEV) | `ITB_SUPABASE_URL` | URL project DEV |
| Preview (DEV) | `ITB_PUBLISHABLE_KEY` | Publishable key DEV |
| Production (PROD) | `ITB_SUPABASE_URL` | URL project PROD |
| Production (PROD) | `ITB_PUBLISHABLE_KEY` | Publishable key PROD |
| Production (PROD) | `ITB_REQUIRE_CONFIG` | `true` (build sẽ lỗi nếu thiếu cấu hình, tránh deploy trang "chưa cấu hình") |

Lưu ý:
- Không đặt `service_role` hoặc secret key vào bất kỳ biến nào. Build script từ chối key có chữ `secret`/`service_role`.
- Publishable key là khóa công khai theo thiết kế, nhưng vẫn không hardcode trong repo; giá trị đi qua biến môi trường.
- Nếu Cloudflare Pages không cho đặt biến riêng cho Preview và Production, dùng hai project Pages riêng (DEV và PROD).

## 6. Giữ V0.2 Production an toàn
- Lần đầu, deploy V0.3.3.1 lên **branch preview** (không phải production branch) để kiểm tra.
- Chỉ đổi production branch sang V0.3.3.1 sau khi nghiệm thu. Nếu cần quay lại, deploy lại commit V0.2 (hoặc rollback trong Cloudflare Pages).
- Không merge vào `main` trước khi có quyết định của Project Owner.

## 7. Sau khi lên PROD
- Thử ngay: trang chủ, IT Vocabulary, Support Us, đăng nhập ADMIN, một thao tác sửa rồi hoàn tác.
- Ghi lại thời điểm và phiên bản đã deploy.
- Lên lịch backup nội dung định kỳ (BACKUP_RESTORE.md).

## 8. Rollback
| Tình huống | Cách xử lý |
|---|---|
| Lỗi giao diện sau deploy | Rollback deployment trong Cloudflare Pages về bản trước. Dữ liệu không đổi. |
| Migration lỗi giữa chừng | Các file migration chạy trong transaction hoặc idempotent. Sửa lỗi rồi chạy lại đúng file đó. Không xóa bảng thủ công. |
| Dữ liệu sai do admin | Sửa lại qua UI (Sửa) hoặc khôi phục từ backup nội dung. Xóa mềm có thể khôi phục bằng SQL (KI-06). |
| Lộ key | Rotate publishable key trong Supabase, cập nhật biến Cloudflare, build lại. |
