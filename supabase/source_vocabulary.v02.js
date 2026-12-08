/* THE IT BRIDGE — Vocabulary data (V0.2)
 * Pure data. No UI code here.
 * Word IDs (IT-0001 … IT-0010) are kept from V0.1.
 */
window.ITB_DATA = {
  categories: [
    { key: "dev",   label: "Thiết kế & Phát triển" },
    { key: "test",  label: "Kiểm thử & Chất lượng" },
    { key: "infra", label: "Mạng & Hạ tầng" },
    { key: "pm",    label: "Quản lý dự án" },
    { key: "req",   label: "Yêu cầu & Đặc tả" },
    { key: "ops",   label: "Vận hành & Hỗ trợ" }
  ],

  words: [
    {
      id: "IT-0001", kanji: "響く", kana: "ひびく", romaji: "hibiku", pos: "Động từ (godan)",
      meaning: "vang lên, vọng lại; gây ảnh hưởng, tác động", category: "dev",
      note: "Mẫu thường dùng: 〜に響く (ảnh hưởng đến …).",
      patterns: [
        { ja: "〜に響く", vi: "ảnh hưởng đến …" },
        { ja: "〜に響かない", vi: "không ảnh hưởng đến …" },
        { ja: "〜が響いて〜", vi: "do … mà bị ảnh hưởng, kéo theo …" }
      ],
      example: { ja: "このバグは全体のパフォーマンスに響きます。", vi: "Lỗi này ảnh hưởng đến hiệu năng tổng thể." },
      related: {
        syn: [
          { ja: "影響する", kana: "えいきょうする", romaji: "eikyō suru", vi: "ảnh hưởng",
            example: { ja: "新機能の追加が、全体の処理速度に影響しています。", vi: "Việc thêm tính năng mới đang ảnh hưởng đến tốc độ xử lý toàn hệ thống." },
            nuance: "Từ trung tính, dùng được cho mọi tác động, cả tích cực lẫn tiêu cực. 響く thường ngụ ý tác động âm thầm hoặc được cảm nhận dần, và thân mật hơn." },
          { ja: "及ぼす", kana: "およぼす", romaji: "oyobosu", vi: "gây ra (tác động)",
            example: { ja: "この不具合は決済機能にも悪影響を及ぼす可能性があります。", vi: "Lỗi này có thể gây ảnh hưởng xấu đến cả chức năng thanh toán." },
            nuance: "Văn viết, trang trọng; hay đi với 影響を及ぼす / 悪影響を及ぼす. Dùng trong báo cáo và tài liệu chính thức, trong khi 響く thân mật hơn." },
          { ja: "波及する", kana: "はきゅうする", romaji: "hakyū suru", vi: "lan rộng, lan truyền",
            example: { ja: "一部モジュールの障害が、他のシステムへ波及しました。", vi: "Sự cố ở một module đã lan sang các hệ thống khác." },
            nuance: "Nhấn mạnh tác động lan theo chuỗi từ chỗ này sang chỗ khác. 響く không nhất thiết hàm ý lan rộng." }
        ],
        ant: [
          { ja: "影響がない", kana: "えいきょうがない", romaji: "eikyō ga nai", vi: "không ảnh hưởng", kind: "direct",
            example: { ja: "この修正は、他の機能に影響がありません。", vi: "Bản sửa này không ảnh hưởng đến các chức năng khác." },
            nuance: "Phủ định trực tiếp của nghĩa 'có tác động'." },
          { ja: "支障がない", kana: "ししょうがない", romaji: "shishō ga nai", vi: "không trở ngại", kind: "contextual",
            example: { ja: "この修正はリリースに支障がありません。", vi: "Bản sửa này không gây trở ngại cho việc phát hành." },
            nuance: "Tương phản theo ngữ cảnh: 支障 là trở ngại cụ thể đối với công việc, không dùng để nói về hiệu năng nói chung." },
          { ja: "無視できる", kana: "むしできる", romaji: "mushi dekiru", vi: "có thể bỏ qua", kind: "contextual",
            example: { ja: "警告の件数は少なく、無視できる範囲です。", vi: "Số lượng cảnh báo ít, nằm trong mức có thể bỏ qua." },
            nuance: "Nhấn mạnh mức độ nhỏ đến mức không cần xử lý; đối lập với 響く khi tác động đáng kể." }
        ]
      }
    },
    {
      id: "IT-0002", kanji: "網羅", kana: "もうら", romaji: "mōra", pos: "Danh từ + する",
      meaning: "bao quát, toàn diện (đủ mọi trường hợp)", category: "test",
      note: "Hay gặp dưới dạng 網羅的 (mang tính bao quát).",
      patterns: [
        { ja: "〜を網羅する", vi: "bao quát toàn bộ …" },
        { ja: "網羅的に〜", vi: "một cách bao quát …" },
        { ja: "〜を網羅している", vi: "đã bao gồm đầy đủ …" }
      ],
      example: { ja: "このテストセットは主要な機能を網羅しています。", vi: "Bộ kiểm thử này bao quát các chức năng chính." },
      related: {
        syn: [
          { ja: "全面的", kana: "ぜんめんてき", romaji: "zenmenteki", vi: "toàn diện, trên mọi mặt",
            example: { ja: "全面的なテストを実施してから、リリースを判断します。", vi: "Sau khi kiểm thử toàn diện mới quyết định phát hành." },
            nuance: "Nhấn mạnh phạm vi toàn bộ, không hàm ý danh sách đầy đủ từng trường hợp như 網羅." },
          { ja: "包括的", kana: "ほうかつてき", romaji: "hōkatsuteki", vi: "mang tính tổng hợp, bao quát",
            example: { ja: "包括的な設計書をレビューしました。", vi: "Tôi đã review tài liệu thiết kế tổng thể." },
            nuance: "Nhấn mạnh việc gom các phần lại thành một tổng thể; 網羅 nhấn mạnh không sót mục nào." },
          { ja: "漏れなく", kana: "もれなく", romaji: "morenaku", vi: "không bỏ sót",
            example: { ja: "仕様の項目を漏れなく確認してください。", vi: "Vui lòng kiểm tra không bỏ sót mục đặc tả nào." },
            nuance: "Cách nói thông thường, ít trang trọng hơn 網羅; nhấn mạnh kết quả không có thiếu sót." }
        ],
        ant: [
          { ja: "部分的", kana: "ぶぶんてき", romaji: "bubunteki", vi: "mang tính một phần", kind: "direct",
            example: { ja: "今回は一部の機能だけを部分的にテストしました。", vi: "Lần này chỉ kiểm thử một phần chức năng." },
            nuance: "Đối lập trực tiếp về phạm vi: 網羅 là toàn bộ, 部分的 là chỉ một phần." },
          { ja: "抜け漏れ", kana: "ぬけもれ", romaji: "nukemore", vi: "thiếu sót, sót mục", kind: "contextual",
            example: { ja: "テストケースに抜け漏れがないか確認が必要です。", vi: "Cần kiểm tra xem bộ test case có thiếu sót nào không." },
            nuance: "Danh từ chỉ thiếu sót; là vấn đề ngược với 網羅 khi nói về tài liệu hoặc kiểm thử." }
        ]
      }
    },
    {
      id: "IT-0003", kanji: "輻輳", kana: "ふくそう", romaji: "fukusō", pos: "Danh từ",
      meaning: "tắc nghẽn (lưu lượng mạng)", category: "infra",
      note: "Thuật ngữ viễn thông: 輻輳が起きる (xảy ra tắc nghẽn).",
      patterns: [
        { ja: "輻輳が発生する", vi: "phát sinh tắc nghẽn" },
        { ja: "輻輳を回避する", vi: "tránh tắc nghẽn" },
        { ja: "〜による輻輳", vi: "tắc nghẽn do …" }
      ],
      example: { ja: "ネットワークの輻輳により、通信が遅延しています。", vi: "Do mạng bị tắc nghẽn nên việc truyền thông đang bị chậm trễ." },
      related: {
        syn: [
          { ja: "混雑", kana: "こんざつ", romaji: "konzatsu", vi: "đông đúc, nghẽn (nói chung)",
            example: { ja: "昼休みはネットワークが混雑し、接続が遅くなります。", vi: "Vào giờ nghỉ trưa mạng thường đông và kết nối chậm hơn." },
            nuance: "Dùng chung cho đám đông, giao thông, mạng; ít mang tính chuyên môn. 輻輳 là thuật ngữ kỹ thuật, chỉ lưu lượng vượt khả năng xử lý." },
          { ja: "渋滞", kana: "じゅうたい", romaji: "jūtai", vi: "ùn tắc",
            example: { ja: "大量のリクエストでサーバーが渋滞しています。", vi: "Do lượng yêu cầu lớn, máy chủ đang bị ùn tắc." },
            nuance: "Hình ảnh giao thông, thường dùng cho hàng đợi và luồng xử lý; không dùng cho nghĩa lưu lượng mạng vượt mức như 輻輳." },
          { ja: "過負荷", kana: "かふか", romaji: "kafuka", vi: "quá tải",
            example: { ja: "CPUが過負荷状態になり、処理が停止しました。", vi: "CPU rơi vào trạng thái quá tải và quá trình xử lý bị dừng." },
            nuance: "Nói về tải của thiết bị hoặc máy chủ (CPU, server), không nói về lưu lượng trên đường truyền như 輻輳." }
        ],
        ant: [
          { ja: "疎通", kana: "そつう", romaji: "sotsū", vi: "thông suốt (kết nối)", kind: "contextual",
            example: { ja: "ネットワークが正常に疎通しているか確認してください。", vi: "Vui lòng kiểm tra mạng có đang thông suốt bình thường không." },
            nuance: "Nghĩa gốc là 'thông suốt' khi kết nối đến đích. Đối lập theo ngữ cảnh mạng, không phải cặp đối nghĩa từ điển." },
          { ja: "空きがある", kana: "あきがある", romaji: "aki ga aru", vi: "còn dư dung lượng", kind: "contextual",
            example: { ja: "回線に空きがあるため、通信は安定しています。", vi: "Đường truyền còn dư dung lượng nên kết nối ổn định." },
            nuance: "Diễn đạt tình trạng còn dư tài nguyên, tương phản theo ngữ cảnh với tình trạng nghẽn." }
        ]
      }
    },
    {
      id: "IT-0004", kanji: "踏襲", kana: "とうしゅう", romaji: "tōshū", pos: "Danh từ + する",
      meaning: "kế thừa, làm theo cách đã có", category: "dev",
      note: "Mẫu thường dùng: 前例を踏襲する (làm theo tiền lệ).",
      patterns: [
        { ja: "前例を踏襲する", vi: "làm theo tiền lệ" },
        { ja: "〜の設計を踏襲する", vi: "kế thừa thiết kế của …" },
        { ja: "踏襲しつつ〜", vi: "vừa giữ cách cũ vừa …" }
      ],
      example: { ja: "新システムは旧システムの設計を踏襲しています。", vi: "Hệ thống mới kế thừa thiết kế của hệ thống cũ." },
      related: {
        syn: [
          { ja: "継承", kana: "けいしょう", romaji: "keishō", vi: "kế thừa (tài sản, chức năng)",
            example: { ja: "旧システムの機能を新システムに継承します。", vi: "Kế thừa các chức năng của hệ thống cũ sang hệ thống mới." },
            nuance: "Nhấn mạnh chuyển giao cả chức năng hoặc tài sản; 踏襲 nhấn mạnh làm theo cùng cách, mô hình đã có." },
          { ja: "流用", kana: "りゅうよう", romaji: "ryūyō", vi: "tái sử dụng",
            example: { ja: "既存のコードを流用して開発期間を短縮しました。", vi: "Tái sử dụng code có sẵn nên rút ngắn thời gian phát triển." },
            nuance: "Tái sử dụng nguyên phần đã có để làm việc mới; 踏襲 là giữ cách làm, không nhất thiết dùng lại code." },
          { ja: "引き継ぐ", kana: "ひきつぐ", romaji: "hikitsugu", vi: "tiếp nhận, bàn giao",
            example: { ja: "前任者の設計書を引き継いで対応しています。", vi: "Tôi đang xử lý công việc dựa trên tài liệu thiết kế được bàn giao từ người trước." },
            nuance: "Chỉ việc tiếp nhận công việc từ người khác (bàn giao con người); 踏襲 chỉ việc giữ nguyên cách làm." }
        ],
        ant: [
          { ja: "刷新", kana: "さっしん", romaji: "sasshin", vi: "đổi mới toàn diện", kind: "direct",
            example: { ja: "今回の改修でUIを全面的に刷新しました。", vi: "Lần cải tiến này đã đổi mới hoàn toàn giao diện người dùng." },
            nuance: "Đối lập trực tiếp: 踏襲 giữ nguyên cách cũ, còn 刷新 thay mới hoàn toàn." },
          { ja: "独自に", kana: "どくじに", romaji: "dokuji ni", vi: "theo cách riêng", kind: "contextual",
            example: { ja: "当社は独自の設計手法で開発を進めています。", vi: "Công ty chúng tôi đang phát triển theo phương pháp thiết kế riêng." },
            nuance: "Tương phản theo ngữ cảnh: không dựa trên mô hình cũ mà tự xây dựng cách làm mới." },
          { ja: "見直す", kana: "みなおす", romaji: "minaosu", vi: "xem xét lại", kind: "contextual",
            example: { ja: "既存の手順を見直し、より効率的な方法に変えます。", vi: "Xem xét lại quy trình hiện có và chuyển sang cách hiệu quả hơn." },
            nuance: "Nhấn mạnh hành động đánh giá lại, không nhất thiết thay thế hoàn toàn; tương phản với việc giữ nguyên cách cũ." }
        ]
      }
    },
    {
      id: "IT-0005", kanji: "払拭", kana: "ふっしょく", romaji: "fusshoku", pos: "Danh từ + する",
      meaning: "xóa bỏ, gạt bỏ (nghi ngờ, lo lắng)", category: "pm",
      note: "Mẫu thường dùng: 不安・懸念を払拭する.",
      patterns: [
        { ja: "不安を払拭する", vi: "xóa bỏ lo lắng" },
        { ja: "疑念を払拭する", vi: "xóa tan nghi ngờ" },
        { ja: "懸念を払拭する", vi: "loại bỏ lo ngại" }
      ],
      example: { ja: "リリース前のテストで、懸念を払拭しましょう。", vi: "Hãy xóa bỏ các lo ngại bằng kiểm thử trước khi phát hành." },
      related: {
        syn: [
          { ja: "解消", kana: "かいしょう", romaji: "kaishō", vi: "giải quyết, tháo gỡ (vấn đề)",
            example: { ja: "仕様の不明点を解消してから、開発に着手します。", vi: "Giải quyết các điểm chưa rõ trong đặc tả rồi mới bắt đầu phát triển." },
            nuance: "Dùng cho vấn đề, mâu thuẫn, điểm chưa rõ nói chung; 払拭 dùng cho nỗi lo, nghi ngờ trong lòng người khác." },
          { ja: "取り除く", kana: "とりのぞく", romaji: "torinozoku", vi: "loại bỏ",
            example: { ja: "懸念点を取り除くため、事前に検証を行いました。", vi: "Để loại bỏ các điểm lo ngại, chúng tôi đã kiểm chứng trước." },
            nuance: "Nghĩa đen hơn, dùng cho vật thể hoặc vấn đề cụ thể; 払拭 hàm ý xóa hẳn cảm giác nghi ngờ hoặc lo lắng." },
          { ja: "一掃", kana: "いっそう", romaji: "isshō", vi: "quét sạch",
            example: { ja: "過去の品質問題を一掃するため、改善策を導入しました。", vi: "Để quét sạch các vấn đề chất lượng trước đây, chúng tôi đã áp dụng biện pháp cải tiến." },
            nuance: "Mạnh hơn, nhấn mạnh loại bỏ hàng loạt các vấn đề tồn đọng; thường gặp trong báo cáo." }
        ],
        ant: [
          { ja: "懸念が残る", kana: "けんねんがのこる", romaji: "ken'nen ga nokoru", vi: "còn lo ngại", kind: "contextual",
            example: { ja: "テストは完了しましたが、性能面の懸念が残っています。", vi: "Kiểm thử đã hoàn thành nhưng vẫn còn lo ngại về hiệu năng." },
            nuance: "Tương phản theo ngữ cảnh: nỗi lo chưa được xóa bỏ, trái với kết quả của 払拭." },
          { ja: "不安を抱く", kana: "ふあんをいだく", romaji: "fuan o idaku", vi: "mang nỗi bất an", kind: "direct",
            example: { ja: "新しい担当者の対応に不安を抱いている顧客がいます。", vi: "Có khách hàng đang lo lắng về cách xử lý của người phụ trách mới." },
            nuance: "Trạng thái cảm xúc đối lập trực tiếp với hành động xóa bỏ nỗi bất an." }
        ]
      }
    },
    {
      id: "IT-0006", kanji: "形骸化", kana: "けいがいか", romaji: "keigaika", pos: "Danh từ + する",
      meaning: "hình thức hóa, mất đi thực chất", category: "pm",
      note: "Mẫu thường dùng: 会議・レビューが形骸化する.",
      patterns: [
        { ja: "形骸化した〜", vi: "… chỉ còn trên hình thức" },
        { ja: "〜が形骸化する", vi: "… trở thành hình thức" },
        { ja: "形骸化を防ぐ", vi: "ngăn tình trạng hình thức hóa" }
      ],
      example: { ja: "レビュー会議が形骸化しているため、改善が必要です。", vi: "Cuộc họp review đã trở thành hình thức, cần được cải thiện." },
      related: {
        syn: [
          { ja: "形式化", kana: "けいしきか", romaji: "keishikika", vi: "hình thức hóa",
            example: { ja: "承認プロセスが形式化し、誰も内容を確認していません。", vi: "Quy trình phê duyệt đã mang tính hình thức, không ai kiểm tra nội dung." },
            nuance: "Gần nghĩa nhất. 形骸化 nhấn mạnh việc mất thực chất ban đầu (vỏ còn, ruột mất); 形式化 chỉ việc chuyển thành hình thức nói chung." },
          { ja: "空洞化", kana: "くうどうか", romaji: "kūdōka", vi: "rỗng ruột, suy yếu từ bên trong",
            example: { ja: "度重なる人員削減で、チームの技術力が空洞化しました。", vi: "Do cắt giảm nhân sự nhiều lần, năng lực kỹ thuật của đội bị rỗng ruột." },
            nuance: "Chỉ sự suy yếu nội lực (năng lực, tổ chức), sắc thái tiêu cực mạnh hơn; ít dùng cho một quy trình đơn thuần." },
          { ja: "形だけ", kana: "かたちだけ", romaji: "katachi dake", vi: "chỉ cho có hình thức",
            example: { ja: "研修は形だけの実施になっており、効果がありません。", vi: "Đào tạo chỉ diễn ra cho có, không mang lại hiệu quả." },
            nuance: "Khẩu ngữ hơn 形骸化, dùng được trong giao tiếp hằng ngày." }
        ],
        ant: [
          { ja: "実効性がある", kana: "じっこうせいがある", romaji: "jikkōsei ga aru", vi: "có hiệu lực thực tế", kind: "direct",
            example: { ja: "新しいレビュー制度は、実効性のある改善につながっています。", vi: "Chế độ review mới đang dẫn đến những cải tiến có hiệu lực thực tế." },
            nuance: "Đối lập trực tiếp: 形骸化 là chỉ còn hình thức, còn 実効性 là đem lại tác dụng thực sự." },
          { ja: "実質", kana: "じっしつ", romaji: "jisshitsu", vi: "thực chất", kind: "contextual",
            example: { ja: "形式より実質を重視して、レビューの中身を改善しました。", vi: "Đặt thực chất lên trước hình thức, chúng tôi cải thiện nội dung review." },
            nuance: "Tương phản theo ngữ cảnh 'hình thức – thực chất', thường dùng để nói về việc đặt nội dung lên trước." }
        ]
      }
    },
    {
      id: "IT-0007", kanji: "切り分け", kana: "きりわけ", romaji: "kiriwake", pos: "Danh từ (動詞: 切り分ける)",
      meaning: "khoanh vùng, cô lập (nguyên nhân lỗi)", category: "ops",
      note: "Mẫu thường dùng: 原因を切り分ける (khoanh vùng nguyên nhân).",
      patterns: [
        { ja: "原因を切り分ける", vi: "khoanh vùng nguyên nhân" },
        { ja: "切り分けの結果", vi: "kết quả khoanh vùng" },
        { ja: "切り分けを行う", vi: "tiến hành khoanh vùng" }
      ],
      example: { ja: "障害の原因を切り分けるため、ログを確認します。", vi: "Để khoanh vùng nguyên nhân sự cố, tôi kiểm tra log." },
      related: {
        syn: [
          { ja: "特定", kana: "とくてい", romaji: "tokutei", vi: "xác định",
            example: { ja: "障害の発生箇所を特定するため、ログを分析します。", vi: "Để xác định vị trí phát sinh sự cố, tôi phân tích log." },
            nuance: "特定 nhấn mạnh tìm ra kết quả là vị trí hoặc nguyên nhân; 切り分け nhấn mạnh quá trình loại trừ dần để thu hẹp phạm vi." },
          { ja: "絞り込み", kana: "しぼりこみ", romaji: "shiborikomi", vi: "thu hẹp phạm vi",
            example: { ja: "再現条件を絞り込んでから、修正に取りかかります。", vi: "Thu hẹp điều kiện tái hiện rồi mới bắt tay vào sửa lỗi." },
            nuance: "Mang tính chung hơn; 切り分け là kỹ thuật có cấu trúc, đi theo từng lớp hoặc thành phần của hệ thống." },
          { ja: "原因究明", kana: "げんいんきゅうめい", romaji: "gen'in kyūmei", vi: "truy tìm nguyên nhân",
            example: { ja: "原因究明に時間がかかったため、報告が遅れました。", vi: "Vì mất nhiều thời gian truy tìm nguyên nhân nên báo cáo bị chậm." },
            nuance: "Mục tiêu là tìm ra nguyên nhân gốc (kết quả cuối); 切り分け là một bước phương pháp hướng tới mục tiêu đó." }
        ],
        ant: [
          { ja: "全体を調べる", kana: "ぜんたいをしらべる", romaji: "zentai o shiraberu", vi: "kiểm tra toàn bộ", kind: "contextual",
            example: { ja: "切り分けをせず全体を調べたため、時間がかかりました。", vi: "Vì không khoanh vùng mà kiểm tra toàn bộ nên tốn nhiều thời gian." },
            nuance: "Tương phản về phương pháp: thay vì chia nhỏ theo từng phần, kiểm tra toàn bộ cùng lúc." },
          { ja: "再起動で様子を見る", kana: "さいきどうでようすをみる", romaji: "saikidō de yōsu o miru", vi: "khởi động lại rồi theo dõi", kind: "contextual",
            example: { ja: "原因を調べず再起動で様子を見るのは避けてください。", vi: "Vui lòng tránh việc không tìm nguyên nhân mà chỉ khởi động lại rồi theo dõi." },
            nuance: "Cách xử lý thiếu phương pháp, đối lập với việc khoanh vùng có hệ thống." }
        ]
      }
    },
    {
      id: "IT-0008", kanji: "齟齬", kana: "そご", romaji: "sogo", pos: "Danh từ",
      meaning: "sai lệch, không khớp nhau", category: "req",
      note: "Mẫu thường dùng: 仕様と実装に齟齬がある (đặc tả và triển khai không khớp).",
      patterns: [
        { ja: "仕様と実装の齟齬", vi: "sai lệch giữa đặc tả và triển khai" },
        { ja: "齟齬が生じる", vi: "phát sinh sai lệch" },
        { ja: "齟齬を解消する", vi: "giải quyết sai lệch" }
      ],
      example: { ja: "仕様書と実装の間に齟齬がないか確認してください。", vi: "Vui lòng kiểm tra xem có sai lệch nào giữa đặc tả và phần triển khai không." },
      related: {
        syn: [
          { ja: "不整合", kana: "ふせいごう", romaji: "fuseigō", vi: "không nhất quán",
            example: { ja: "データベースの設計とコードに不整合があります。", vi: "Thiết kế cơ sở dữ liệu và code đang không nhất quán." },
            nuance: "Thuật ngữ kỹ thuật rộng hơn, dùng cho dữ liệu, mô hình, cấu hình; 齟齬 nhấn mạnh sai lệch giữa hai bên trong hiểu biết hoặc thỏa thuận." },
          { ja: "食い違い", kana: "くいちがい", romaji: "kuichigai", vi: "mâu thuẫn, không khớp",
            example: { ja: "見積もりと実際の作業量に食い違いが生じました。", vi: "Đã phát sinh chênh lệch giữa ước lượng và khối lượng công việc thực tế." },
            nuance: "Dùng khi hai bên nói hoặc số liệu không khớp; gần 齟齬 nhưng dùng trong hội thoại thông thường hơn." },
          { ja: "乖離", kana: "かいり", romaji: "kairi", vi: "chênh lệch, cách xa nhau", link: "IT-0009",
            example: { ja: "要件定義と実際の開発内容に乖離があります。", vi: "Có sự chênh lệch giữa định nghĩa yêu cầu và nội dung phát triển thực tế." },
            nuance: "Gần nghĩa: cả hai đều chỉ sự không khớp. 齟齬 nhấn mạnh sai lệch trong thỏa thuận hoặc hiểu biết; 乖離 nhấn mạnh khoảng cách lớn giữa kỳ vọng và thực tế." }
        ],
        ant: [
          { ja: "整合性がとれる", kana: "せいごうせいがとれる", romaji: "seigōsei ga toreru", vi: "nhất quán, khớp nhau", kind: "direct",
            example: { ja: "仕様書とテスト項目の整合性がとれているか確認します。", vi: "Kiểm tra xem đặc tả và hạng mục kiểm thử đã nhất quán chưa." },
            nuance: "Đối lập trực tiếp: 齟齬 là sai lệch, còn 整合性 là sự khớp nhau." },
          { ja: "合意する", kana: "ごういする", romaji: "gōi suru", vi: "đạt đồng thuận", kind: "contextual",
            example: { ja: "機能の範囲について、双方で合意しました。", vi: "Hai bên đã đạt đồng thuận về phạm vi chức năng." },
            nuance: "Tương phản theo ngữ cảnh: khi đã đồng thuận thì không còn sai lệch về cùng một điểm." }
        ]
      }
    },
    {
      id: "IT-0009", kanji: "乖離", kana: "かいり", romaji: "kairi", pos: "Danh từ + する",
      meaning: "chênh lệch, cách xa nhau", category: "req",
      note: "Mẫu thường dùng: 理想と現実の乖離 (khoảng cách giữa lý tưởng và thực tế).",
      patterns: [
        { ja: "理想と現実の乖離", vi: "khoảng cách giữa lý tưởng và thực tế" },
        { ja: "要件と成果物の乖離", vi: "chênh lệch giữa yêu cầu và sản phẩm" },
        { ja: "乖離が大きい", vi: "chênh lệch lớn" }
      ],
      example: { ja: "要件定義と実際の開発内容に乖離があります。", vi: "Có sự chênh lệch giữa định nghĩa yêu cầu và nội dung phát triển thực tế." },
      related: {
        syn: [
          { ja: "齟齬", kana: "そご", romaji: "sogo", vi: "sai lệch, không khớp", link: "IT-0008",
            example: { ja: "仕様書と実装の間に齟齬がないか確認してください。", vi: "Vui lòng kiểm tra xem có sai lệch nào giữa đặc tả và phần triển khai không." },
            nuance: "Gần nghĩa: 齟齬 nhấn mạnh sai lệch trong thỏa thuận hoặc hiểu biết; 乖離 nhấn mạnh khoảng cách lớn giữa kỳ vọng và thực tế." },
          { ja: "差異", kana: "さい", romaji: "sai", vi: "khác biệt",
            example: { ja: "本番環境とテスト環境の差異を洗い出します。", vi: "Tìm ra các khác biệt giữa môi trường production và môi trường test." },
            nuance: "Trung tính, không hàm ý mức độ lớn; 乖離 nhấn mạnh sự cách xa đáng kể, thường giữa kỳ vọng và thực tế." },
          { ja: "ギャップ", kana: "ぎゃっぷ", romaji: "gyappu", vi: "khoảng cách",
            example: { ja: "顧客の期待と完成品にギャップがあります。", vi: "Có khoảng cách giữa kỳ vọng của khách hàng và sản phẩm hoàn thành." },
            nuance: "Từ mượn tiếng Anh, khẩu ngữ trong công việc IT; 乖離 là từ Hán-Nhật trang trọng hơn trong văn bản." }
        ],
        ant: [
          { ja: "一致する", kana: "いっちする", romaji: "icchi suru", vi: "trùng khớp", kind: "direct",
            example: { ja: "テスト結果が要件定義の内容と一致しています。", vi: "Kết quả kiểm thử khớp với nội dung định nghĩa yêu cầu." },
            nuance: "Đối lập trực tiếp: 乖離 là cách xa, 一致 là khớp nhau." },
          { ja: "歩み寄る", kana: "あゆみよる", romaji: "ayumiyoru", vi: "nhượng bộ, xích lại gần nhau", kind: "contextual",
            example: { ja: "顧客と開発チームが歩み寄り、要件を調整しました。", vi: "Khách hàng và đội phát triển đã nhượng bộ lẫn nhau để điều chỉnh yêu cầu." },
            nuance: "Hành động thu hẹp khoảng cách khi các bên có quan điểm khác nhau; tương phản theo ngữ cảnh với 乖離." }
        ]
      }
    },
    {
      id: "IT-0010", kanji: "曖昧", kana: "あいまい", romaji: "aimai", pos: "Tính từ đuôi な (形容動詞)",
      meaning: "mơ hồ, không rõ ràng", category: "req",
      note: "Mẫu thường dùng: 曖昧な仕様 (đặc tả mơ hồ).",
      patterns: [
        { ja: "曖昧な仕様", vi: "đặc tả mơ hồ" },
        { ja: "曖昧さを排除する", vi: "loại bỏ sự mơ hồ" },
        { ja: "曖昧に答える", vi: "trả lời mập mờ" }
      ],
      example: { ja: "仕様が曖昧なため、実装に時間がかかりました。", vi: "Vì đặc tả mơ hồ nên việc triển khai mất nhiều thời gian." },
      related: {
        syn: [
          { ja: "不明確", kana: "ふめいかく", romaji: "fumeikaku", vi: "không rõ ràng",
            example: { ja: "要件が不明確なままでは、見積もりができません。", vi: "Nếu yêu cầu còn chưa rõ ràng thì không thể ước lượng." },
            nuance: "Gần nghĩa nhất, trang trọng, dùng trong văn bản kỹ thuật. 曖昧 có thể hàm ý có nhiều cách hiểu hoặc né tránh; 不明確 chỉ thông tin chưa rõ." },
          { ja: "あやふや", kana: "あやふや", romaji: "ayafuya", vi: "lấp lửng, không dứt khoát",
            example: { ja: "担当範囲があやふやなため、作業が重複しています。", vi: "Vì phạm vi phụ trách chưa rõ ràng nên công việc bị trùng lặp." },
            nuance: "Khẩu ngữ, nhấn mạnh sự thiếu dứt khoát; nặng về thái độ hơn là thông tin." },
          { ja: "漠然", kana: "ばくぜん", romaji: "bakuzen", vi: "chung chung, không cụ thể",
            example: { ja: "漠然とした要望だけでは、設計を始められません。", vi: "Chỉ với yêu cầu chung chung thì không thể bắt đầu thiết kế." },
            nuance: "Nhấn mạnh thiếu chi tiết cụ thể; 曖昧 nhấn mạnh có nhiều cách hiểu khác nhau." }
        ],
        ant: [
          { ja: "明確", kana: "めいかく", romaji: "meikaku", vi: "rõ ràng", kind: "direct",
            example: { ja: "仕様を明確にしてから、開発を進めます。", vi: "Làm rõ đặc tả rồi mới tiến hành phát triển." },
            nuance: "Đối lập trực tiếp với 曖昧: chỉ có một cách hiểu, không có vùng xám." },
          { ja: "具体的", kana: "ぐたいてき", romaji: "gutaiteki", vi: "cụ thể", kind: "contextual",
            example: { ja: "具体的な数値と条件を書いてください。", vi: "Vui lòng ghi rõ các con số và điều kiện cụ thể." },
            nuance: "Tương phản theo ngữ cảnh về mức độ chi tiết, đối lập với 漠然 và 曖昧 khi mô tả yêu cầu." }
        ]
      }
    }
  ]
};
