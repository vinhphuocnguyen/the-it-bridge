# Known Issues và Quyết định còn mở — V0.3.2

Mức độ: **H** cao (ảnh hưởng đến nghiệm thu hoặc dữ liệu), **M** trung bình, **L** thấp.

| ID | Mức | Vấn đề | Tác động và việc cần làm |
|---|---|---|---|
| KI-01 | H | **Keep-alive không đảm bảo** Supabase Free không bị tạm dừng. Workflow chỉ gửi một request mỗi 3 ngày và mặc định TẮT. | Dự án có thể bị pause nếu không hoạt động. Quyết định của Project Owner: bật workflow (cần đặt biến `ITB_KEEP_ALIVE=true` và secret), hoặc chấp nhận rủi ro và có kế hoạch khôi phục. Cần kiểm tra quy định Free Plan hiện hành; số liệu tìm được trước đây từ nguồn thứ cấp. |
| KI-02 | H | **Chưa có integration test trên Supabase thật.** Email xác nhận, email khôi phục, redirect, sự kiện PASSWORD_RECOVERY, default grants của Supabase chưa được kiểm chứng. | Phải làm TC-M-01 đến TC-M-15 trên DEV trước khi lên PROD. |
| KI-03 | M | Flashcard tải tối đa 500 thẻ theo bộ lọc. Danh sách (list) dùng phân trang server nên không bị giới hạn này. | Với hơn 500 từ công khai, flashcard sẽ cắt bớt. Hiện 10 từ nên không ảnh hưởng. |
| KI-04 | M | Yêu thích và tiến độ học chỉ lưu LocalStorage theo từng trình duyệt. Bộ lọc yêu thích/trạng thái gửi danh sách mã trong URL. | Không đồng bộ giữa thiết bị (đã có từ V0.2, Q-009). URL dài khi có nhiều mục (hàng trăm mã). |
| KI-05 | L | Trang chủ và điều hướng từ liên quan vẫn tải toàn bộ từ công khai. | Chấp nhận được ở quy mô hiện tại. Cần đổi khi số từ tăng mạnh. |
| KI-06 | M | Từ đã xóa mềm không khôi phục được từ giao diện. Không có thùng rác. | Khôi phục bằng SQL: `update public.vocabularies set deleted_at = null where code = '...'` (chạy như owner). Quyết định Q-004 cần chốt. |
| KI-07 | M | **Luồng thêm/sửa/xóa từ, form nhiều trường chưa có test tự động** ngoài kiểm tra render. Logic thêm/bớt mục danh sách, giới hạn 3+3 trên UI chưa được tự động kiểm tra. | Cần test thủ công TC-M-06, TC-M-07, TC-M-08. DB vẫn chặn đúng (đã test) nhưng thông báo UI chưa được xác nhận. |
| KI-08 | M | **SRI (integrity) chưa thêm vào thẻ script CDN.** Hash tính từ gói npm (React 18.3.1 min: `DGyLxAyjq0f9SPpVevD6IgztCFlnMF6oW/XQGmfe+IsZ8TqEiDrcHkMLKI6fiB/Z`; supabase-js 2.120.0: `52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV`). CDN không truy cập được từ môi trường này. | Thêm `integrity` khi đã đối chiếu hash với file CDN thật, nếu không sẽ làm trang lỗi. |
| KI-09 | M | **`usage` và `nuance` ở cấp từ**: SRS có hai trường này trong bảng vocabularies, nhưng V0.2 không có dữ liệu cấp từ (V0.2 chỉ có `note` và sắc thái ở từ liên quan). 10 từ hiện có để trống hai trường. | Cần Project Owner xác nhận nội dung cần nhập (và có muốn coi `note` của V0.2 là "cách dùng" không). Không tự bịa nội dung. |
| KI-10 | M | Chống race condition giới hạn 3+3 (khóa dòng cha trong trigger) **chưa được kiểm thử đồng thời thật**. PGlite chỉ có một kết nối. | Cần thử hai luồng ghi song song trên DEV (TC-M-15). |
| KI-11 | L | Tìm kiếm là chuỗi con (không có xếp hạng, không tách từ). Fold chỉ bỏ dấu các chữ cái có thể phân rã NFD; kana giữ nguyên. | Đủ cho 10 từ. Không tìm được theo nghĩa gần đúng. |
| KI-12 | H | **Gói Free không có backup có thể khôi phục theo điểm thời gian** (theo hiểu biết hiện tại; chưa xác minh lại). Content backup do `scripts/backup.mjs` thực hiện, chưa chạy thật. | Phải có lịch content backup, và quyết định cách sao lưu full DB (pg_dump) cho PROD. |
| KI-13 | M | Không có script restore nội dung tự động. Quy trình restore trong BACKUP_RESTORE.md là thủ công và **chưa kiểm thử**. | Cần viết và kiểm thử script restore trong đợt sau, hoặc chấp nhận restore thủ công. |
| KI-14 | L | Quyền ADMIN chỉ đặt bằng SQL. Không có màn hình quản lý người dùng. | Có chủ đích (không thuộc phạm vi V0.3). |
| KI-15 | H | **QR ủng hộ là placeholder** trong DEV. Nội dung ủng hộ và QR thật chưa được cung cấp. Không theo dõi giao dịch (đúng yêu cầu). | Trước PROD: thay `img/qr-placeholder.svg` bằng ảnh QR tĩnh thật (đặt tên khác, ví dụ `img/qr-support.png`), xác nhận nội dung với Project Owner. Không đưa placeholder lên PROD. |
| KI-16 | M | Migration được kiểm thử trên PGlite (Postgres trong WASM), **không** trên Postgres/Supabase thật, kể cả chạy lại trên DB V0.3.1. | Chạy 0001→0002→0003 trên DEV thật và kiểm tra theo DEV_SETUP.md. |
| KI-17 | L | Bố cục modal Support Us trên điện thoại chỉ kiểm tra bằng CSS (TC-SUP-07 chưa chạy). | Xem trên thiết bị thật. |
| KI-18 | M | Gói Free giới hạn số project active (theo thông tin hiện có: 2). DEV và PROD cùng dùng gói Free sẽ dùng hết hạn mức. | Quyết định của Project Owner về gói và về việc tách project. |
| KI-19 | L | Không có nút đăng xuất khỏi mọi thiết bị (chỉ đăng xuất cục bộ). | Có thể đổi mật khẩu để thu hồi phiên, hoặc dùng dashboard. Thêm nút là phạm vi mới. |

## Quyết định còn mở (từ V0.3, chưa có câu trả lời)
- **Q-001** Khách được xem từ công khai (đang áp dụng).
- **Q-002** Đăng ký cần xác nhận email (đang bật theo cấu hình, cần xác nhận lại).
- **Q-004** Phạm vi sửa/xóa: đã có sửa và xóa mềm; khôi phục chưa có (KI-06).
- **Q-009** Yêu thích và tiến độ chỉ ở LocalStorage (KI-04).
- **Q-003** Quên mật khẩu đã được làm trong V0.3.2 (xem AUTH_SETUP.md).
- Các mục Q-005, Q-008 đã áp dụng theo giả định (xem README cũ). Cần xác nhận khi nghiệm thu.

## V0.3.3 — Footer, thương hiệu, pháp lý

| ID | Mức | Vấn đề | Việc cần làm |
|---|---|---|---|
| KI-20 | H | **Logo chính thức `logo_culture_v3.webp` chưa có** trong môi trường làm việc. Không tạo hoặc vẽ lại logo. Hiện hiển thị chữ "THE IT BRIDGE" thay logo. | Người dùng tải file lên `public/assets/brand/logo.webp`. Favicon trả 404 cho đến khi có file. |
| KI-21 | L | Ảnh tham chiếu thiết kế không được cung cấp. Thiết kế bám theo mô tả bằng chữ. | Gửi ảnh tham chiếu nếu cần đối chiếu. |
| KI-22 | H | Nội dung Điều khoản và Chính sách **chưa được rà soát pháp lý**. Còn mục `[CHƯA XÁC ĐỊNH]` (giấy phép nội dung, luật áp dụng, nơi lưu trữ, thời gian lưu, cơ quan/kênh yêu cầu, banner cookie cho font và thư viện bên thứ ba). | Rà soát, điền các mục còn lại, rồi đặt `legal.reviewed = true` trong `site-config.js` để bỏ banner Bản nháp. |
| KI-23 | L | Màu cyan #00BFF3 trên nền trắng có độ tương phản thấp. | Chỉ dùng cyan cho viền focus và điểm nhấn trên nền navy. |
| KI-24 | M | ~~Ứng dụng chưa có màn hình thiết lập hồ sơ và màn hình tải. Logo chưa được gắn ở hai nơi này.~~ **Đã xử lý trong V0.3.3.1:** có Profile Setup và My Profile (`account.js`). Logo trên màn hình Profile Setup vẫn chưa thêm, vì phụ thuộc file logo (KI-20). | Thêm logo khi có file. |
| KI-25 | L | Biểu tượng Facebook và TikTok lấy từ Simple Icons (CC0 v16.40.0), không phải bộ nhận diện chính thức của nền tảng. | Thay bằng bộ chính thức nếu có yêu cầu. |
| KI-26 | L | Logo chưa khai báo width/height, có nguy cơ dịch chuyển bố cục (CLS). | Khai báo kích thước thật sau khi có file logo. |
| KI-27 | L | Favicon trả 404 cho đến khi tải logo lên (xem KI-20). | Tự hết khi có file. |
| KI-28 | L | YouTube và Contact Us đã cấu hình nhưng ẩn. Không hiển thị email, SĐT hay thông tin công ty khi chưa xác minh. | Điền URL https hợp lệ và bật `enabled` trong `site-config.js` khi có thông tin. |

Kiểm thử bố cục trên điện thoại và PC, mở liên kết mạng xã hội thật, và hiển thị logo thật đều **chưa chạy** (xem TEST_CASES.md, TC-FT-M01 đến M03, TC-LG-M01 đến M02).

---

## V0.3.3.1 — membership, navigation, database foundation

| ID | Mức | Vấn đề | Việc cần làm |
|---|---|---|---|
| KI-29 | M | Rollback `0004_down.sql` xóa dữ liệu tiến độ, yêu thích, avatar và các cột hồ sơ. Đã kiểm tra trên PGlite, chưa diễn tập trên DEV. | Xuất dữ liệu (ROLLBACK_GUIDE bước 2), diễn tập trên DEV trước khi dùng. |
| KI-30 | H | **Toàn bộ kiểm chứng DB là trên PGlite (Postgres WASM), không phải Supabase.** Auth, PostgREST, JWT, RLS thật, quyền cột thật và email chưa được kiểm chứng. UI được kiểm thử bằng jsdom với mock không thực thi RLS. | Chạy 0004 trên DEV và thực hiện TC-MIG-M01, TC-ONB-M01, TC-SYNC-M01. Ghi kết quả thật vào TEST_RESULTS. |
| KI-31 | M | Không có môi trường STG. Chưa có lần chạy nào trên DEV hay PROD trong phiên này. | Tạo STG hoặc quyết định bỏ qua; ghi quyết định vào đây. |
| KI-32 | H | **Push lên GitHub bị chặn**: GitHub chưa được liên kết với tài khoản Claude, proxy từ chối ghi vào repo. `gh` báo `GH_TOKEN` không hợp lệ trong môi trường này. Commit đã có cục bộ trên `feature/v0.3.3.1`. | Liên kết GitHub trong claude.ai Settings → Connectors (hoặc cung cấp token hợp lệ cho `gh` trên máy có VS Code), rồi chạy `git push -u origin feature/v0.3.3.1`. |
| KI-33 | M | 24 avatar là hình SVG sinh bằng `scripts/generate-avatars.mjs`, vẽ từ hình học cơ bản. Tính gốc và chất lượng nghệ thuật chưa được người duyệt. | Nghệ sĩ hoặc người phụ trách thương hiệu xem lại; thay file cùng tên nếu cần. |
| KI-34 | M | Tiến độ và yêu thích được tải khi đăng nhập và khi tải lại trang. Không có đồng bộ thời gian thực giữa các thiết bị. | Chấp nhận cho V0.3.3.1, hoặc thêm làm mới khi lấy lại focus trong phiên sau. |
| KI-35 | M | Ghi tiến độ từ UI không có test tự động (chỉ kiểm tra tải và các ràng buộc DB). Nhãn UI "Chưa học / Đang học / Đã thuộc" khác tên trạng thái DB (NOT_STARTED / LEARNING / LEARNED). | Thêm test ghi tiến độ; quyết định có đổi nhãn UI hay không. |
| KI-36 | L | [Đã xử lý trong V0.3.3.2] Bảng header có tên tiếng Nhật (IT語彙, ITポッドキャスト…) nhưng giao diện chỉ hiển thị tên tiếng Anh. | Quyết định có hiển thị tên Nhật bên cạnh không. |
| KI-37 | L | [Đã xử lý trong V0.3.3.2] Slogan "Speak IT. Work Smart." chỉ có trong footer, chưa có ở header. | Bổ sung vào header nếu yêu cầu bắt buộc. |
| KI-38 | M | Bố cục điện thoại, máy tính bảng và máy tính chưa được kiểm tra trên thiết bị hoặc trình duyệt thật. | TC-RESP-M01 đến M03 (thủ công). |
| KI-39 | M | Email xác nhận, email đặt lại mật khẩu và email đổi mật khẩu phụ thuộc cấu hình Supabase Auth và redirect URL. | Cấu hình theo AUTH_SETUP.md; TC-AUTH-M01. |
| KI-40 | L | Thiết kế: người đã đăng nhập nhưng chưa hoàn thiện hồ sơ bị chuyển đến Profile Setup cả khi mở trang từ vựng công khai. Khách không bị ảnh hưởng. | Xác nhận với Project Owner. |
| KI-41 | L | Khi không tải được hồ sơ, các trang cần đăng nhập hiển thị lỗi và nút thử lại. Không có chế độ ngoại tuyến. | Chấp nhận. |
| KI-42 | M | Bản nháp tương lai (`supabase/future/`) chưa được rà soát và chưa áp dụng. Chưa có RPC ADMIN để quản lý nội dung podcast, tài liệu, văn hóa. | Rà soát trước V0.4. |
| KI-43 | M | Chưa có: điểm xếp hạng, giao diện đồng ý xếp hạng công khai, giao diện thành tích, hàm server tính điểm. Chỉ có bản nháp bảng và view. | Thuộc V0.5; không làm trong V0.3.3.1 theo yêu cầu. |
| KI-44 | L | Định nghĩa "lượt truy cập duy nhất" (unique visitors) chưa được chốt cho analytics. | Quyết định phương pháp trước khi làm analytics. |
| KI-45 | L | "Mã thành viên" hiển thị toàn bộ UUID của người dùng (chỉ họ thấy). | Cân nhắc mã hiển thị ngắn; không đảm bảo duy nhất nếu chỉ cắt UUID. |
| KI-46 | M | Màn hình ADMIN (danh sách, sửa, thêm) được kiểm thử bằng jsdom với mock và các RPC đã có test PGlite. Chưa thao tác thật trên DEV. | TC-M-06 đến TC-M-08 trên DEV. |
| KI-47 | L | Một số thành phần trong yêu cầu mục 13 (VocabularyDetail, FavoriteButton, LoadingState, ErrorState) chưa được tách thành file riêng; chúng nằm trong các component hiện có. | Tách khi cần tái sử dụng. |
| KI-48 | M | Logo chính thức `public/assets/brand/logo.webp` vẫn thiếu (logo_culture_v3.webp chưa được cung cấp). Header và footer dùng tên chữ "THE IT BRIDGE" thay logo. Không tạo logo thay thế. | Đặt file logo đúng đường dẫn, chạy lại `npm test` để `test_assets` kiểm tra BUG-005. |
| KI-49 | M | Độ tương phản của Primary Blue #0284C7 trên nền trắng khoảng 4.1:1, chưa đạt 4.5:1 của WCAG AA cho chữ thường (đạt cho chữ đậm, chữ lớn). Nút chính dùng màu này. | Chủ dự án quyết định: giữ màu theo bảng token, hoặc dùng #0369A1 (`--primary-dark`) cho chữ nhỏ. |
| KI-50 | L | Header trên điện thoại (≤720px) cao khoảng 250px vì hai hàng và slogan. Chưa tối ưu. | Xem lại sau khi có logo thật; có thể thu gọn slogan trên màn hình nhỏ. |
| KI-51 | M | Kiểm tra bố cục trong V0.3.3.2 dùng Google Chrome headless với React cục bộ (CDN không truy cập được từ môi trường). Chưa kiểm tra trên thiết bị thật, chưa kiểm tra Safari/Firefox. Font Noto Sans JP chưa được tải từ web, nên chữ Nhật dùng font hệ thống. | Kiểm tra thủ công trên thiết bị thật theo TC-RESP-M01..M03; quyết định có tải Noto Sans JP hay không. |
| KI-52 | L | Các màn hình khác (Login, Profile, Admin, Support Us modal, Coming Soon) chỉ được kế thừa bảng màu qua biến CSS, chưa được rà soát từng màn hình bằng mắt. | Rà soát thủ công và ghi kết quả vào TEST_RESULTS.md. |
| KI-53 | H | PGRST201 (embedding ambiguity) đã sửa trong V0.3.3.3. Đã kiểm chứng trên PostgREST 12.2.3 + PostgreSQL 16.4 cục bộ và trên trình duyệt với PostgREST cục bộ. Chưa kiểm chứng trên Supabase DEV hoặc Production (GoTrue, JWT thật, cấu hình dự án). | Chạy `ITB_REST_URL=<DEV> npm test` trong tests/ với anon key trên DEV trước khi deploy Production. |
| KI-54 | M | Test embed trước đây không so sánh query với FK thật. `smoke.js` mock dữ liệu lồng nhau nên không phát hiện PGRST201. | Đã thêm `test_embed_hints.js`. Bổ sung kiểm tra live trên DEV khi có cấu hình. |

