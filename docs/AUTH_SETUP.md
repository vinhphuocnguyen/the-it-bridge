# Auth Setup (Supabase Auth) — DEV và PROD

Áp dụng cho từng project riêng (DEV rồi PROD). Các mục đánh dấu **[DASHBOARD]** là thao tác trên giao diện Supabase; chưa có cách tự động hóa trong repo.

## 1. Provider email và xác nhận email  [DASHBOARD]
- Authentication → Providers → **Email**: bật.
- **Confirm email**: bật. Khi bật, `signUp` không trả session ngay; UI hiện thông báo kiểm tra email (đã xử lý trong `api.js`, trả `needsConfirmation`).
- **Minimum password length**: 8 (khớp với validation của UI).
- Email xác nhận và email khôi phục dùng template mặc định có `{{ .ConfirmationURL }}`. Không sửa template để tránh lỗi link.

## 2. Site URL và Redirect URL  [DASHBOARD]
- Authentication → URL Configuration:
  - **Site URL**: URL chính của môi trường (DEV: URL preview hoặc `http://localhost:8080`; PROD: domain production).
  - **Redirect URLs** (allowlist, phải khớp chính xác):
    - DEV local: `http://localhost:8080/`
    - DEV preview: `https://<branch>.<project>.pages.dev/`
    - PROD: `https://<domain-production>/`
- Khi `resetPasswordForEmail` gửi link, app đặt `redirectTo = origin + pathname`. Nếu URL này không nằm trong allowlist, Supabase sẽ không chuyển hướng về app và link sẽ không hoạt động.

## 3. Luồng khôi phục mật khẩu (đã thiết kế, CHƯA kiểm thử trên Supabase thật)
1. Người dùng mở **Đăng nhập → Quên mật khẩu?** (`#forgot`), nhập email.
2. UI luôn hiện cùng một thông báo ("Nếu email tồn tại trong hệ thống, bạn sẽ nhận được liên kết…"). Không tiết lộ email có tài khoản hay không. Chỉ lỗi giới hạn tần suất (429) được báo riêng.
3. Người dùng mở link trong email. Supabase đưa token vào URL và tạo phiên tạm.
4. `supabase-js` phát sự kiện `PASSWORD_RECOVERY`; `app.js` chuyển sang màn hình **Đặt lại mật khẩu** (`#reset`).
5. Người dùng nhập mật khẩu mới (tối thiểu 8 ký tự, nhập hai lần). `updateUser` cập nhật mật khẩu.
6. Lỗi (link hết hạn, token sai) được hiện bằng một thông báo chung.

Cần kiểm tra thủ công trên DEV: link trong email mở đúng trang, màn hình đặt lại xuất hiện, đổi mật khẩu thành công, đăng nhập lại bằng mật khẩu mới, link cũ không dùng lại được.

## 4. Thông báo lỗi và chống liệt kê tài khoản
| Tình huống | Thông báo hiển thị |
|---|---|
| Đăng nhập sai | "Email hoặc mật khẩu không đúng." (cùng một thông báo cho mọi lỗi xác thực) |
| Đăng ký | "Không thể đăng ký với thông tin này. Nếu đã có tài khoản, hãy đăng nhập hoặc dùng Quên mật khẩu." |
| Quên mật khẩu | Thông báo trung tính như mục 3 |
| Đặt lại mật khẩu lỗi | "Liên kết không hợp lệ hoặc đã hết hạn…" |
| Giới hạn tần suất (429) | "Bạn thao tác quá nhanh…" (không cho biết email có tồn tại hay không) |
| Đăng xuất từ xa lỗi | Vẫn xóa phiên trên thiết bị này và hiện thông báo trung tính |

Các lỗi chi tiết của Supabase chỉ ghi `console.warn` mã trạng thái, không hiện nội dung thô cho người dùng.

## 5. Đăng xuất
- `signOut({ scope: "local" })`: luôn xóa phiên trên thiết bị này. Lỗi từ máy chủ không làm treo app; người dùng nhận thông báo.
- Để thu hồi phiên trên mọi thiết bị, dùng scope `global` trong dashboard hoặc đổi mật khẩu. (Chưa có nút này trong UI; xem KI-19.)

## 6. Tạo ADMIN
Không có đăng ký ADMIN từ giao diện. Đặt quyền bằng SQL (DEV_SETUP.md mục 4, PROD_DEPLOY.md mục 4). Trigger tạo hồ sơ luôn gán `USER`, bất kể metadata.

## 7. Giới hạn và việc còn lại
- Email mặc định của Supabase có giới hạn tần suất và không dùng cho production lâu dài. Cân nhắc SMTP riêng (chi phí có thể phát sinh; cần quyết định của Project Owner).
- Chưa kiểm thử: email thật, redirect thật, PASSWORD_RECOVERY trong trình duyệt thật.
