# Ma trận truy vết yêu cầu — V0.3.3

Cột "Kiểm chứng": **Tự động** = đã chạy trong môi trường này (jsdom/PGlite); **Thủ công** = cần thiết bị hoặc Supabase thật, chưa chạy.

| Mục | Yêu cầu | Hiện thực | Test (tự động) | Kiểm chứng thủ công |
|---|---|---|---|---|
| 19.1 | Footer có logo, slogan, mô tả, thông điệp cộng đồng | `SiteFooter`, `ITB_SITE.brand` | F-23 | TC-FT-M01 |
| 19.2 | Liên kết Facebook, TikTok; mở tab mới, rel an toàn | `ITB_SITE.social`, `SiteFooter` | F-01, F-02, F-18, F-19, F-20, F-21, F-12 | TC-FT-M02 |
| 19.2 | YouTube và Contact Us: cấu hình sẵn, ẩn đến khi có thông tin | `enabled:false`, `isLinkVisible` | F-03, F-04, F-22, F-34, F-35 | — |
| 19.3 | Support Us dùng lại modal FR-012 | `onSupport` → `SupportModal` | F-27, F-28 | TC-SUP-07 |
| 19.4 | Điều khoản và Chính sách là trang riêng | `#terms`, `#privacy`, `LegalPage` | F-29, F-30, F-32, F-33 | — |
| 19.4 | Nội dung pháp lý phản ánh chức năng thực tế | `legal.js` | F-08, F-09, F-10, F-31 | Rà soát pháp lý (KI-22) |
| 19.5 | Bản quyền có năm tự động | `new Date().getFullYear()` | F-11, F-24 | — |
| 19.6 | Bố cục hai cột PC, một cột mobile | CSS `.foot-grid`, `.foot-links`, media 768px | F-15 | TC-FT-M03 |
| 19.6 | Footer trên mọi trang, khách và đã đăng nhập giống nhau | `App` render footer ngoài switch trang | F-16 (27 tổ hợp), F-17 | — |
| 19.7 | Kiểm thử: footer mọi trang, FB/TikTok, Support Us, điều hướng pháp lý, link ẩn | Xem cột test | F-16 đến F-33 | TC-FT-M01 đến M03 |
| 19 (kỹ thuật) | Cấu hình URL tập trung, không hard-code | `site-config.js` | F-06 | — |
| 19 (kỹ thuật) | Không bảng DB mới, không dịch vụ trả phí | Không có migration mới | Xem migrations 0001–0003 không đổi | — |
| 20 | Logo chính thức dùng ở header, footer, đăng nhập, đăng ký, favicon | `BrandLogo`, `index.html` | F-13, F-25, F-26 | TC-LG-M01 (cần file logo) |
| 20 | Không méo logo, giữ tỉ lệ | `.brand-img` chỉ có `height` | F-37 | TC-LG-M02 |
| 20 | Màn hình thiết lập hồ sơ, màn hình tải | Không có trong ứng dụng | — | KI-24 (chưa hiện thực) |
| 20 | Bảng màu thương hiệu | Biến CSS `--navy`, `--sky`, `--yellow` | F-14 | — |
| 20 | Tối ưu tải ảnh | `loading="lazy"` (footer, auth), `eager` (header), `decoding="async"` | F-25 | — |
| Ràng buộc | Không lộ dữ liệu công ty, MST, địa chỉ, SĐT chưa xác minh | Không có trong config, legal | F-07 | Rà soát pháp lý |
| Ràng buộc | Ranking công khai cần đồng ý riêng | `legal.publicRankingEnabled=false`, nội dung privacy | F-09 | — |
| Ràng buộc | Không secret trong frontend | Chỉ publishable key | Kiểm tra `config.js` qua build-config | — |
