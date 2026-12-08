/* THE IT BRIDGE — legal page content (V0.3.3). DRAFT: must be reviewed before production (see KI-22).
 * Every statement below describes behaviour that is implemented in V0.3.3. Items marked
 * "[CHƯA XÁC ĐỊNH]" need a decision from the Project Owner and must be resolved before review sign-off.
 * No company name, tax code, address or personal phone number is listed because none is verified.
 */
window.ITB_LEGAL = {
  terms: {
    title: "Điều khoản sử dụng",
    sections: [
      { h: "1. Về dịch vụ", p: [
        "THE IT BRIDGE cung cấp nội dung học tiếng Nhật chuyên ngành IT, gồm từ vựng, ví dụ, mẫu câu, từ liên quan và bài luyện thẻ (flashcard).",
        "Hiện tại, nội dung học được cung cấp miễn phí. Việc ủng hộ dự án (mục Support Us) là hoàn toàn tự nguyện và không mở khóa thêm chức năng nào."
      ]},
      { h: "2. Tài khoản", p: [
        "Bạn có thể học mà không cần tài khoản. Hiện tại, tài khoản người dùng thường chưa mở thêm chức năng; tài khoản quản trị (ADMIN) dùng để quản lý nội dung.",
        "Bạn chịu trách nhiệm giữ bí mật mật khẩu và thông báo cho chúng tôi nếu nghi ngờ tài khoản bị truy cập trái phép."
      ]},
      { h: "3. Nội dung", p: [
        "Nội dung trên trang thuộc quyền của THE IT BRIDGE, trừ khi có ghi chú khác. Bạn được sử dụng nội dung cho mục đích học tập cá nhân.",
        "Không sao chép, bán lại hoặc sử dụng nội dung cho mục đích thương mại khi chưa có sự đồng ý bằng văn bản. [CHƯA XÁC ĐỊNH: giấy phép nội dung chính thức]"
      ]},
      { h: "4. Giới hạn trách nhiệm", p: [
        "Nội dung được cung cấp “như hiện có”. Chúng tôi cố gắng bảo đảm độ chính xác, nhưng không cam kết nội dung luôn đầy đủ hoặc không có lỗi.",
        "Dịch vụ có thể tạm gián đoạn để bảo trì hoặc do sự cố kỹ thuật của nhà cung cấp hạ tầng."
      ]},
      { h: "5. Thay đổi điều khoản", p: [
        "Chúng tôi có thể cập nhật điều khoản này. Ngày cập nhật được ghi ở đầu trang. Tiếp tục sử dụng dịch vụ sau khi cập nhật được hiểu là bạn chấp nhận nội dung mới."
      ]},
      { h: "6. Luật áp dụng", p: [
        "[CHƯA XÁC ĐỊNH: luật áp dụng và cơ quan giải quyết tranh chấp, cần rà soát pháp lý]"
      ]}
    ]
  },
  privacy: {
    title: "Chính sách bảo mật",
    sections: [
      { h: "1. Thông tin chúng tôi thu thập", p: [
        "Tài khoản (khi bạn đăng ký): địa chỉ email, tên hiển thị (không bắt buộc) và vai trò tài khoản. Mật khẩu do nhà cung cấp xác thực (Supabase Auth) xử lý và lưu dưới dạng đã mã hóa; ứng dụng không lưu mật khẩu của bạn.",
        "Tiến độ học: danh sách từ yêu thích và trạng thái học (chưa học, đang học, đã thuộc) được lưu trong bộ nhớ cục bộ của trình duyệt (localStorage) trên thiết bị bạn đang dùng. Dữ liệu này không được gửi lên máy chủ của chúng tôi trong phiên bản hiện tại.",
        "Thông tin kỹ thuật: khi tải trang, trình duyệt của bạn gửi địa chỉ IP và thông tin trình duyệt đến máy chủ lưu trữ và các dịch vụ bên thứ ba được nêu ở mục 4."
      ]},
      { h: "2. Cookie và localStorage", p: [
        "Ứng dụng không tự đặt cookie theo dõi. Ứng dụng dùng localStorage để lưu: (a) phiên đăng nhập do Supabase quản lý, (b) danh sách yêu thích và tiến độ học. Bạn có thể xóa các dữ liệu này trong cài đặt trình duyệt; khi xóa, bạn sẽ bị đăng xuất và mất tiến độ cục bộ.",
        "Dịch vụ bên thứ ba (phông chữ, thư viện) có thể đặt cookie theo chính sách của họ. [CHƯA XÁC ĐỊNH: có cần banner đồng ý cookie hay không]"
      ]},
      { h: "3. Mục đích sử dụng", p: [
        "Chúng tôi dùng thông tin tài khoản để: đăng nhập, gửi email xác nhận đăng ký, gửi liên kết đặt lại mật khẩu và quản lý quyền truy cập.",
        "Tiến độ học được dùng để hiển thị thống kê và danh sách học trên thiết bị của bạn. Chúng tôi không bán dữ liệu cá nhân."
      ]},
      { h: "4. Lưu trữ và bên cung cấp dịch vụ", p: [
        "Dữ liệu tài khoản và nội dung được lưu trên Supabase (cơ sở dữ liệu và xác thực). Trang web được lưu trữ trên Cloudflare Pages. Phông chữ được tải từ Google Fonts; thư viện React và Supabase được tải từ cdnjs và jsDelivr.",
        "[CHƯA XÁC ĐỊNH: vị trí đặt máy chủ và thời gian lưu trữ tài khoản sau khi bị xóa]"
      ]},
      { h: "5. Bảng xếp hạng công khai (tương lai)", p: [
        "Hiện tại chưa có bảng xếp hạng công khai. Nếu sau này triển khai, chúng tôi chỉ đưa thông tin của bạn vào bảng xếp hạng khi bạn đồng ý riêng cho việc đó bằng một lựa chọn tách biệt, mặc định là không đồng ý.",
        "Bạn có thể rút đồng ý bất kỳ lúc nào. Việc không tham gia không ảnh hưởng đến việc học và các chức năng khác."
      ]},
      { h: "6. Ủng hộ dự án", p: [
        "Chức năng Support Us chỉ hiển thị một mã QR tĩnh. Chúng tôi không thu thập thông tin tài chính, không lưu giao dịch và không yêu cầu bạn cung cấp thông tin ngân hàng."
      ]},
      { h: "7. Quyền của bạn", p: [
        "Bạn có quyền yêu cầu truy cập, chỉnh sửa hoặc xóa tài khoản. Hiện tại, ứng dụng chưa có chức năng tự chỉnh sửa hồ sơ; bạn có thể xóa dữ liệu cục bộ trong trình duyệt bất kỳ lúc nào. [CHƯA XÁC ĐỊNH: kênh gửi yêu cầu chỉnh sửa hoặc xóa tài khoản]"
      ]},
      { h: "8. Thay đổi chính sách", p: [
        "Chúng tôi sẽ cập nhật trang này khi chức năng thay đổi. Ngày cập nhật được ghi ở đầu trang."
      ]}
    ]
  }
};
