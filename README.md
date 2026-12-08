# THE IT BRIDGE — V0.3.3.1 (DEV)

Speak IT. Work Smart.

Nhánh phát triển `feature/v0.3.3.1`. **Chưa merge vào `main`.** Production V0.2 không bị ảnh hưởng cho đến khi nghiệm thu xong trên môi trường Preview.

## 1. Cấu trúc thư mục

```
public/                         ← THƯ MỤC DEPLOY (Cloudflare Pages output directory). Chỉ chứa file web.
  index.html                    Shell: React + Supabase SDK (phiên bản cố định), không build step
  css/styles.css                Giao diện
  img/qr-placeholder.svg        QR placeholder cho Support Us (DEV)
  js/config.js                  Cấu hình runtime (được ghi đè bởi scripts/build-config.mjs khi deploy)
  js/utils.js                   Tiện ích dùng chung (fold tìm kiếm, phát âm, LocalStorage)
  js/api.js                     Lớp truy cập dữ liệu. UI không gọi Supabase trực tiếp.
  js/app.js                     Giao diện: Home, IT Vocabulary, Đăng nhập/Đăng ký, Quên/Đặt lại mật khẩu, Quản trị, Support Us
supabase/                       ← KHÔNG deploy. SQL và dữ liệu nguồn.
  migrations/0001_v03_schema.sql     Bước 1: bảng, ràng buộc, trigger, RLS, grant
  migrations/0002_seed_v02.sql       Bước 2: đưa 10 từ V0.2 vào DB (không ghi đè dữ liệu đã có)
  migrations/0003_admin_write.sql    Bước 3: RPC ghi dữ liệu cho ADMIN
  migrations/0004_v0331_membership.sql  Bước 4: hồ sơ, avatar, tiến độ, yêu thích (V0.3.3.1)
  source_vocabulary.v02.js           Nguồn dữ liệu V0.2 (chỉ dùng để sinh seed, không được tải trên web)
scripts/                        ← KHÔNG deploy. Công cụ vận hành.
  build-config.mjs              Ghi public/js/config.js từ biến môi trường (Cloudflare Pages build command)
  backup.mjs                    Xuất nội dung (content backup) ra JSON bằng tài khoản ADMIN
.github/workflows/keep-alive.yml  Tùy chọn, mặc định TẮT (xem docs/KNOWN_ISSUES.md KI-01)
tests/                          ← KHÔNG deploy. Bộ kiểm thử (package-lock.json đã khóa phiên bản).
docs/                           ← KHÔNG deploy. Tài liệu: setup, deploy, backup, bảo mật, test, change log.
```

## 2. Chạy đầy đủ 3 migration (đúng thứ tự)

Chạy trong **SQL Editor** của project Supabase (DEV trước; PROD sau khi nghiệm thu). Mỗi file có thể chạy lại an toàn.

1. `supabase/migrations/0001_v03_schema.sql`
2. `supabase/migrations/0002_seed_v02.sql`
3. `supabase/migrations/0003_admin_write.sql`
4. `supabase/migrations/0004_v0331_membership.sql`

Chi tiết và các kiểm tra sau khi chạy: xem [docs/DEV_SETUP.md](docs/DEV_SETUP.md). Lưu ý: nếu DB đã chạy V0.3.1, cứ chạy lại đủ 3 file theo thứ tự trên (0001 sẽ bổ sung cột tìm kiếm và backfill, 0002 không ghi đè dữ liệu đã có).

## 3. Chạy local

```bash
# DEV: điền URL và publishable key của project DEV
ITB_SUPABASE_URL=https://<dev-ref>.supabase.co ITB_PUBLISHABLE_KEY=<publishable-key> node scripts/build-config.mjs
python3 -m http.server 8080 --directory public
# mở http://localhost:8080
```

Không có biến môi trường thì site chạy ở chế độ "chưa cấu hình" (có thông báo, không lỗi).

## 4. Kiểm thử

```bash
cd tests
npm ci          # cài đúng phiên bản đã khóa trong package-lock.json
npm test        # chạy tất cả bộ test
```

Kết quả và phạm vi từng bộ test: [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md), [docs/TEST_CASES.md](docs/TEST_CASES.md).
**Tất cả test hiện tại chạy bằng PGlite (PostgreSQL trong WASM) và jsdom với mock client. Chưa có integration test nào chạy trên Supabase thật.**

## 5. Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [docs/DEV_SETUP.md](docs/DEV_SETUP.md) | Cấu hình project DEV từ đầu |
| [docs/PROD_DEPLOY.md](docs/PROD_DEPLOY.md) | Cấu hình PROD độc lập và deploy Cloudflare Pages |
| [docs/AUTH_SETUP.md](docs/AUTH_SETUP.md) | Auth: email xác nhận, redirect URL, khôi phục mật khẩu |
| [docs/BACKUP_RESTORE.md](docs/BACKUP_RESTORE.md) | Backup nội dung và backup đầy đủ DB/Auth, cách restore |
| [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) | Review RLS, column privilege, SECURITY DEFINER, quyền RPC |
| [docs/TEST_CASES.md](docs/TEST_CASES.md) | Danh sách test case và trạng thái |
| [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) | Kết quả chạy thực tế và phần chưa chạy |
| [docs/CHANGE_LOG.md](docs/CHANGE_LOG.md) | Thay đổi so với V0.3.1 |
| [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) | Vấn đề đã biết và quyết định còn mở |

## 6. Bảo mật (tóm tắt)

- Frontend chỉ dùng **publishable key**. Không đưa `service_role`, secret key, mật khẩu, hay `.env` vào repo. `scripts/build-config.mjs` từ chối key có chữ `secret`/`service_role`.
- Ghi dữ liệu: client không có quyền INSERT/UPDATE/DELETE trên bảng nội dung. Mọi thao tác ghi đi qua RPC `SECURITY DEFINER` và tự kiểm tra `is_admin()`.
- Quyền ADMIN chỉ đặt bằng SQL thủ công. Không có chức năng tự nâng quyền.
- Chi tiết: [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md).
