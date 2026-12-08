# Test Cases — THE IT BRIDGE V0.3.2

Ký hiệu trạng thái:
- **[AUTO-PASS]**: đã chạy trong sandbox bằng PGlite / jsdom / mock client, kết quả PASS.
- **[AUTO-NOT-RUN]**: có test nhưng chưa chạy trên Supabase thật (thường là cùng kiểm tra với cấu hình thật).
- **[MANUAL-NOT-RUN]**: cần thao tác thủ công trên DEV thật. **Chưa thực hiện.**

**Không có test nào trong bảng này đã chạy trên Supabase thật.**

## A. Cơ sở dữ liệu và RLS (tests/test_db.js — 36 check)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-DB-01 | Chạy lại migration 0001 + 0002 hai lần: 10 từ, 10 ví dụ, 30 mẫu câu, 52 từ liên quan, 2 liên kết chéo | AUTO-PASS |
| TC-DB-02 | Trigger tạo hồ sơ luôn gán USER; metadata role=ADMIN bị bỏ qua (SEC-003) | AUTO-PASS |
| TC-DB-03 | USER không tự nâng quyền (cột role khóa), giá trị role không hợp lệ bị từ chối | AUTO-PASS |
| TC-DB-04 | anon thấy 10 từ công khai, không thấy từ chưa công khai và từ liên quan của từ đó | AUTO-PASS |
| TC-DB-05 | anon / USER không INSERT được từ vựng | AUTO-PASS |
| TC-DB-06 | ADMIN INSERT trực tiếp bị từ chối (chỉ qua RPC) — thay đổi V0.3.2 | AUTO-PASS |
| TC-DB-07 | Trùng code và sai định dạng code bị từ chối | AUTO-PASS |
| TC-DB-08 | Giới hạn 3 đồng nghĩa; 3 trái nghĩa/tương phản gộp; 4 bị từ chối (INSERT) | AUTO-PASS |
| TC-DB-09 | UPDATE làm nhóm trái nghĩa vượt 3 bị từ chối; UPDATE hợp lệ được phép — mới V0.3.2 | AUTO-PASS |
| TC-DB-10 | Đổi `code` bằng UPDATE bị trigger từ chối (`code_immutable`) — mới V0.3.2 | AUTO-PASS |
| TC-DB-11 | Xóa từ đích: liên kết về NULL, hàng từ liên quan vẫn còn | AUTO-PASS |

## B. Đặc quyền và RPC (tests/test_privileges.js — 28 check)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-PR-01 | anon và authenticated không có INSERT/UPDATE/DELETE trên 4 bảng nội dung | AUTO-PASS |
| TC-PR-02 | anon/authenticated không sửa được `code`, `created_by`, `updated_by`, `profiles.role` | AUTO-PASS |
| TC-PR-03 | Mọi RPC `admin_*`: anon không EXECUTE; authenticated EXECUTE; SECURITY DEFINER; search_path; có `is_admin()` | AUTO-PASS |
| TC-PR-04 | Hàm trigger không có EXECUTE cho anon/authenticated | AUTO-PASS |

## C. RPC ghi dữ liệu (tests/test_rpc.js — 11 check; tests/test_admin_write.js — 23 check)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-RPC-01 | USER / anon không gọi được `admin_save_vocabulary` | AUTO-PASS |
| TC-RPC-02 | ADMIN tạo từ + ví dụ trong một transaction; lỗi giữa chừng không để lại từ dở dang | AUTO-PASS |
| TC-RPC-03 | Trùng mã; JLPT sai; từ/cách đọc/nghĩa rỗng; 4 đồng nghĩa trong một lần lưu bị từ chối và rollback | AUTO-PASS |
| TC-RPC-04 | usage và nuance được lưu; 10 từ V0.2 giữ usage/nuance rỗng (không tự bịa nội dung) | AUTO-PASS |
| TC-AW-01..23 | Sửa, xóa mềm, publish/unpublish qua RPC; từ đã xóa không sửa được; anon không thấy từ đã xóa; code không đổi được | AUTO-PASS |

## D. Seed và idempotency (tests/test_seed_idempotent.js — 11 check)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-SEED-01 | Chạy lại 0002 không ghi đè chỉnh sửa của ADMIN (nghĩa, usage, nuance, ví dụ) | AUTO-PASS |
| TC-SEED-02 | Chạy lại 0002 không khôi phục việc ADMIN ẩn từ, xóa mềm từ, xóa mẫu câu, xóa từ liên quan | AUTO-PASS |
| TC-SEED-03 | Số bản ghi không tăng sau khi chạy lại nhiều lần | AUTO-PASS |

## E. Round-trip nội dung V0.2 ↔ DB (tests/test_roundtrip.js — 62 mục)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-RT-01 | 10 từ, 62 mục từ liên quan khớp V0.2 từng trường sau khi map ngược | AUTO-PASS |

## F. Tìm kiếm và fold (tests/test_search_parity.js — 28 check)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-SR-01 | fold trong trình duyệt và `fold_vi` trong SQL cho ra cùng kết quả trên bộ mẫu (có dấu tiếng Việt, Đ, kana, dakuten, Latin-1) | AUTO-PASS |
| TC-SR-02 | Tìm `tac nghen`, `tắc nghẽn`, `ふくそう`, `hibiku`, `響く`, `bao quat` (ghi chú), `がく` (dakuten), `DE AN` | AUTO-PASS |
| TC-SR-03 | Backfill search_text cho dữ liệu cũ; không đổi updated_at | AUTO-PASS |

## G. Truy vấn phân trang và luồng client (tests/test_api_paging.js — 17 check)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-PG-01 | Truy vấn: chỉ từ công khai, không xóa mềm, tìm theo search_text đã fold, lọc danh mục, lọc yêu thích/trạng thái bằng danh sách code, range đúng trang, sắp theo code | AUTO-PASS (mock builder) |
| TC-PG-02 | Ký tự đặc biệt trong tìm kiếm bị loại bỏ; danh sách include rỗng không gửi request | AUTO-PASS |
| TC-PG-03 | Thiếu cấu hình: promise bị reject (không crash render) | AUTO-PASS |
| TC-PG-04 | Admin tìm kiếm dùng cùng cột fold; publish dùng RPC `admin_set_published` | AUTO-PASS |

## H. UI (tests/smoke.js — 20 check, jsdom + mock client)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-UI-01 | Trang chủ hiện thống kê từ DB (10 từ, 52 từ liên quan), không có thông báo cấu hình khi đã cấu hình | AUTO-PASS |
| TC-UI-02 | IT Vocabulary hiện 10 thẻ; mở danh sách từ liên quan | AUTO-PASS |
| TC-UI-03 | Khách không vào được `#admin` (màn hình từ chối) | AUTO-PASS |
| TC-UI-04 | Form đăng nhập, đăng ký hiện đúng | AUTO-PASS |
| TC-UI-05 | Chưa cấu hình: thông báo và nút thử lại, không crash | AUTO-PASS |
| TC-SUP-01 | **FR-012 / AC-019**: Support Us có ở Header và Footer | AUTO-PASS |
| TC-SUP-02 | **AC-020**: modal mở đúng tiêu đề, có ảnh QR placeholder | AUTO-PASS |
| TC-SUP-03 | Modal đóng bằng nút ×, phím Esc, và bấm nền ngoài | AUTO-PASS |
| TC-SUP-04 | **AC-021**: khách không đăng nhập vẫn mở được modal | AUTO-PASS |
| TC-SUP-05 | Không tự hiện popup khi tải trang | AUTO-PASS |
| TC-SUP-06 | **AC-023**: khi không ủng hộ, danh sách học vẫn đầy đủ | AUTO-PASS |
| TC-SUP-07 | **AC-022 (PC và Mobile)**: kích thước modal trên màn hình hẹp | **MANUAL-NOT-RUN** (chỉ kiểm tra bằng CSS media query, chưa xem trên thiết bị) |

## I. Kiểm thử thủ công trên DEV thật (CHƯA THỰC HIỆN)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-M-01 | Đăng ký, nhận email xác nhận, xác nhận, đăng nhập | MANUAL-NOT-RUN |
| TC-M-02 | Đăng nhập sai: thông báo chung | MANUAL-NOT-RUN |
| TC-M-03 | Quên mật khẩu → email → link → màn hình đặt lại → đổi mật khẩu → đăng nhập lại | MANUAL-NOT-RUN |
| TC-M-04 | Link khôi phục đã dùng hoặc hết hạn: thông báo chung | MANUAL-NOT-RUN |
| TC-M-05 | Đăng xuất (bình thường và khi mất mạng) | MANUAL-NOT-RUN |
| TC-M-06 | ADMIN: thêm từ có đầy đủ ví dụ, mẫu câu, 3 đồng nghĩa, 3 trái nghĩa; thử vượt giới hạn trên UI | MANUAL-NOT-RUN |
| TC-M-07 | ADMIN: sửa từ, mã hiển thị read-only, lưu, tải lại trang kiểm tra dữ liệu | MANUAL-NOT-RUN |
| TC-M-08 | ADMIN: ẩn/hiện, xóa mềm (hai bước xác nhận), từ đã xóa biến khỏi trang công khai | MANUAL-NOT-RUN |
| TC-M-09 | Người dùng thường: không vào được Quản trị, không gọi được RPC bằng console | MANUAL-NOT-RUN |
| TC-M-10 | Tìm kiếm và phân trang trên DEV thật với dữ liệu thật; lọc yêu thích, trạng thái | MANUAL-NOT-RUN |
| TC-M-11 | Support Us trên điện thoại thật và PC thật (AC-022) | MANUAL-NOT-RUN |
| TC-M-12 | Backup nội dung bằng scripts/backup.mjs trên DEV thật | MANUAL-NOT-RUN |
| TC-M-13 | Chạy 3 migration trên DEV thật và kiểm tra số liệu theo DEV_SETUP.md | MANUAL-NOT-RUN |
| TC-M-14 | Kiểm tra grants thật bằng information_schema trên DEV (SECURITY_REVIEW.md mục 4) | MANUAL-NOT-RUN |
| TC-M-15 | Chạy đồng thời hai luồng ghi từ liên quan (race) trên DB thật | MANUAL-NOT-RUN |

---

## V0.3.3 — Footer, pháp lý, thương hiệu

### Tự động (`tests/test_footer.js`)
| ID | Nội dung |
|---|---|
| F-01 đến F-02 | URL Facebook, TikTok đúng xác nhận và đã bật |
| F-03 đến F-04 | YouTube và Contact Us ẩn (`enabled:false`, URL rỗng) |
| F-05 | Mọi URL đang bật là https |
| F-06 | URL mạng xã hội không hard-code ngoài `site-config.js` |
| F-07 | Không có dữ liệu công ty, MST, địa chỉ trụ sở, SĐT, email chưa xác minh |
| F-08 đến F-10 | Nội dung pháp lý: localStorage, tiến độ, đồng ý riêng cho ranking; cờ `reviewed=false` |
| F-11, F-24 | Năm bản quyền tự động |
| F-12 | Liên kết ngoài có `target="_blank" rel="noopener noreferrer"` |
| F-13, F-25, F-26 | Logo: đường dẫn tĩnh, `lazy`, fallback chữ khi lỗi |
| F-14 | Bảng màu có trong CSS |
| F-15 | Media query 768px: một cột / hai cột |
| F-16 (27 kiểm tra) | Footer có mặt trên 9 route × Khách, USER, ADMIN |
| F-17 | HTML footer giống nhau cho Khách, USER, ADMIN |
| F-18 đến F-21 | Đúng hai liên kết mạng xã hội, thuộc tính, nhãn truy cập |
| F-22 | YouTube và Contact Us không hiển thị khi chưa cấu hình |
| F-23 | Slogan, mô tả, thông điệp cộng đồng |
| F-27 đến F-28 | Support Us mở modal; Esc đóng |
| F-29 đến F-33 | Điều hướng Điều khoản và Chính sách; banner bản nháp; đủ mục |
| F-34 đến F-35 | Bật YouTube trong cấu hình thì hiển thị; URL không https thì ẩn |
| F-36 | Footer hiển thị khi chưa cấu hình Supabase |
| F-37 | Logo giữ tỉ lệ (chỉ đặt chiều cao) |

### Thủ công (chưa chạy)
| ID | Nội dung | Trạng thái |
|---|---|---|
| TC-FT-M01 | Footer trên mọi trang khi đăng nhập và chưa đăng nhập, PC và điện thoại thật | MANUAL-NOT-RUN |
| TC-FT-M02 | Bấm Facebook và TikTok: mở đúng trang, tab mới | MANUAL-NOT-RUN |
| TC-FT-M03 | Bố cục footer: PC hai cột, tablet, điện thoại một cột, không tràn ngang | MANUAL-NOT-RUN |
| TC-LG-M01 | Logo chính thức hiển thị ở header, footer, đăng nhập, đăng ký, favicon (cần file logo) | MANUAL-NOT-RUN |
| TC-LG-M02 | Logo không méo ở mọi kích thước màn hình | MANUAL-NOT-RUN |

---

## V0.3.3.1 — test cases

Automated checks are in `tests/`. Their IDs are the check labels printed by each suite (for example `V-01`, `G-09`, `P-05`, `M-08`, `MP-04`, `B-03`, `F-16`). Results are in TEST_RESULTS.md.

### Automated (executed in this workspace)
| Suite | Scope | Checks |
|---|---|---|
| `test_membership.js` | 0004 on PGlite: avatars, profile constraints, `save_profile`, cross-user, progress and favourites RLS, cascades, no rank tables | 59 |
| `test_rollback.js` | Rollback 0004 keeps vocabulary, categories, profiles, admin RPCs; idempotent | 9 |
| `test_future_drafts.js` | Drafts 0101–0104 apply to a scratch DB; RLS on; no client writes to points or answers; leaderboard columns | 20 |
| `test_docs_sync.js` | RLS_MATRIX.md and DATA_DICTIONARY.md match the live catalog | 4 |
| `test_assets.js` | 24 avatars; catalogue match; XML; JavaScript syntax; script order; credential scan; logo (BLOCKED) | 10 + 1 BLOCKED |
| `test_account_ui.js` | Header six items; guest; onboarding; Profile Guard; dropdown; My Profile; My Learning; favourites and progress sync; guest storage separation; direct URL bypass; profile load error | 66 |
| `test_footer.js` | Footer on all routes and roles; links; Support Us; legal pages; logo fallback | 63 |
| `smoke.js` | Vocabulary cards, related words, nav login/signup, admin guard, Support Us modal, not-configured state | 20 |
| Existing suites | `test_db`, `test_privileges`, `test_rpc`, `test_admin_write`, `test_seed_idempotent`, `test_roundtrip`, `test_search_parity`, `test_api_paging` | 36 + 28 + 11 + 23 + 11 + 1 + 28 + 17 |

### Manual (not executed)
| ID | Case | Status |
|---|---|---|
| TC-MIG-M01 | Run `0004_v0331_membership.sql` on DEV Supabase; run the checks in MIGRATION_GUIDE.md step 3 | NOT RUN |
| TC-ONB-M01 | On DEV: existing account without nickname lands on Profile Setup; save; reload lands on Home | NOT RUN |
| TC-ONB-M02 | On DEV: new account registers, confirms email (if enabled), then completes Profile Setup | NOT RUN |
| TC-PROF-M01 | My Profile on phone and desktop: all fields shown, no email shown to other users | NOT RUN |
| TC-PROF-M02 | Change avatar from My Profile: saved, shown in header after reload | NOT RUN |
| TC-PROF-M03 | Change password: reset email received and link works | NOT RUN |
| TC-SYNC-M01 | Favourite and mark a word on device A; sign in on device B; same state appears | NOT RUN |
| TC-NAV-M01 | Header: six items, IT Goi active, Coming Soon pages open; logo returns Home (on a real browser) | NOT RUN |
| TC-AUTH-M01 | Email confirmation and password reset emails arrive and links work on DEV | NOT RUN |
| TC-RESP-M01 | Layout on a phone (360–430 px): header menu, avatar grid, profile pages | NOT RUN |
| TC-RESP-M02 | Layout on a tablet (768–1024 px) | NOT RUN |
| TC-RESP-M03 | Layout on a desktop (1280 px+) | NOT RUN |
| TC-ROLL-M01 | Rollback on DEV after exporting learner data (ROLLBACK_GUIDE.md) | NOT RUN |
| TC-LG-M01 | Logo shown in header, footer, login, register and favicon (needs logo file) | BLOCKED |
| TC-LG-M02 | Logo not distorted at any width (needs logo file) | BLOCKED |
| TC-FT-M01–M03 | Footer on real devices (from V0.3.3) | NOT RUN |
| TC-M-01–M15 | DEV checks from V0.3.2 (see above) | NOT RUN |
