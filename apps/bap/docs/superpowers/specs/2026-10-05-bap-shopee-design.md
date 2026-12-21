# Bắp × Shopee — bản tin đơn 7h/18h + tra đơn — thiết kế

Ngày: 2026-10-05 · Trạng thái: chờ duyệt spec (đã chốt app cho Bắp)

## 1. Mục đích

Đội e-com cần biết đơn Shopee nào phải xử lý mà không phải mở Seller Center liên tục:
- **Bản tin 7h và 18h** vào kênh #e-com liệt kê đơn mới, đơn sắp hoặc đã quá hạn giao, đơn phải giao lại, đơn kẹt vận
  chuyển. Không có gì thì không gửi.
- **Hỏi Bắp về đơn** ngay trong kênh: "Bắp ơi đơn 2410XXX đang ở đâu?", "đơn nào đang chờ giao?".

Thành công là khi: không đơn nào quá hạn giao mà không được nhắc ít nhất một lần trước hạn; bản tin không bao giờ có
thông tin cá nhân của khách; Bắp vẫn không sửa được gì trên Shopee.

## 2. Bối cảnh đã có

- Repo `GWT-VN/GWT-Sales-Tracking` (Google Apps Script) đã nối Shopee Open API v2: app **"GWT ERP Integration"**
  (partner_id `2031603`), shop GWT `shop_id 1254020613`, kéo đơn, phí, quảng cáo **mỗi ngày 7h** cho báo cáo 8h. Partner
  Key của app này **hết hạn 22/09/2026** (CHECKLIST Sales Tracking), kết nối có thể đã chết.
- Shopee API (đã xác minh trong `GWT-Sales-Tracking/docs/superpowers/research/2026-07-30-shopee-api-v2.md`):
  - access_token sống 4 giờ; refresh_token sống 30 ngày và **đổi mới mỗi lần làm mới**.
  - `get_order_list` lọc theo khoảng thời gian (tối đa 15 ngày mỗi lần gọi) và có phân trang cursor.
  - `get_order_detail` nhận tối đa 50 mã đơn mỗi lần, có `ship_by_date`, `order_status`, `item_list`, `package_list`.
  - Ký HMAC-SHA256 dạng hex chữ thường; chuỗi ký cấp shop là `partner_id + path + timestamp + access_token + shop_id`.

## 3. Quyết định đã chốt (và vì sao)

| Quyết định | Lý do |
|---|---|
| **Bắp dùng app Shopee "GWT Sales Tracking"**; app **"GWT ERP Integration"** (partner_id `2031603`) **giữ nguyên cho Sales Tracking** (chủ dự án chốt 2026-10-05, sau khi cân nhắc cho Bắp dùng chung app ERP). Nếu app "GWT Sales Tracking" chưa được Shopee duyệt go-live thì tạo app mới loại Seller In-House System cho Bắp | Token gắn với cặp (app, shop). Hai hệ thống dùng chung một app thì làm mới token đè lên nhau (refresh_token đổi mỗi lần) và một bên chết. App riêng thì Sales Tracking không bị đụng tới. Chủ dự án chốt 2026-10-05. |
| Code ở repo `gwt-discord-bot`, thư mục `shopee/`, **chạy trên Mac mini** cạnh Bắp | Bắp đã chạy 24/7 ở đó; vận hành chung một chỗ (launchd, log, SSH). |
| **Chỉ shop GWT** (`1254020613`) | Chủ dự án chốt. |
| **Bản tin gom 2 lần/ngày: 7h và 18h giờ VN**, vào **#e-com** (`1484059123959205948`). **Không có đơn cần báo thì không gửi** | Chủ dự án chốt (bỏ phương án nhắc mỗi 30 phút/24/7). |
| Nhắc 3 loại: **đơn mới**, **sắp/đã quá hạn giao**, **giao lại + kẹt vận chuyển (> 7 ngày)**. **Không** nhắc huỷ/trả hàng | Chủ dự án chọn. |
| **Bắp tra đơn bằng công cụ CHỈ ĐỌC**, được dùng ở **#e-com** và **#ai** (kênh test). Ở 3 kênh còn lại hỏi đơn thì Bắp bảo sang #e-com; ở #ai thì trả lời thẳng | Chủ dự án chốt. |
| **Không đưa tên, SĐT, địa chỉ khách** vào bản tin hay câu trả lời | App chưa có quyền Sensitive Data (Shopee che `****`); kể cả có quyền thì cũng không nên đăng vào kênh. |
| Bản tin do **chương trình** (`ban-tin.mjs`) làm, không phải Bắp | Bắp chỉ lên tiếng khi được gọi; bản tin cần chạy theo giờ và cho kết quả lần nào cũng như nhau. |

## 4. Bản tin 7h / 18h

`launchd` (`com.gwt.bap.shopee`, `StartCalendarInterval` 07:00 và 18:00) gọi `shopee/ban-tin.mjs`. Bản tin đăng
bằng token Discord của Bắp (đọc từ `~/.claude/channels/discord/.env`) qua REST, không đi qua phiên Claude.

**Lấy đơn:** đơn có `create_time` trong 30 ngày gần nhất (2 lần gọi `get_order_list`, mỗi lần 15 ngày, đi hết
cursor), bỏ `UNPAID`. Gọi `get_order_detail` theo lô 50 với `item_list`, `package_list`, `pay_time`.

**Bốn mục** (chỉ hiện mục có đơn, theo thứ tự này):

| Mục | Điều kiện | Lặp lại |
|---|---|---|
| ⏰ **Sắp / đã quá hạn giao** | Trạng thái `READY_TO_SHIP`, `PROCESSED` hoặc `RETRY_SHIP`, và `ship_by_date` **trước giờ bản tin kế tiếp** (bản 7h tính tới 18h cùng ngày; bản 18h tính tới 7h hôm sau), hoặc đã qua hạn | **Mỗi bản tin, cho tới khi đơn rời các trạng thái đó** |
| 🆕 **Đơn mới** | Đã thanh toán (`pay_time`, hoặc `create_time` với đơn COD) **sau bản tin trước**, trạng thái khác `CANCELLED` | 1 lần mỗi đơn |
| 🔁 **Giao lại** | `RETRY_SHIP` | 1 lần mỗi đơn |
| 🐢 **Kẹt vận chuyển** | `SHIPPED` và đã giao cho vận chuyển quá **7 ngày** (tính từ `update_time` lúc chuyển sang SHIPPED; không có thì từ `ship_by_date`) | 1 lần mỗi đơn |

Một đơn đã nằm ở mục ⏰ thì không lặp lại ở 🆕 trong cùng bản tin.

**Dòng mỗi đơn:** `mã đơn · tên SP rút gọn ×SL (+N SP khác) · trạng thái · hạn giao HH:mm dd/mm · mã vận đơn (nếu có)`.
Tin dài quá 2000 ký tự thì chia nhiều tin. Mở đầu bằng `📦 Shopee GWT — bản tin 7h dd/mm` (hoặc 18h).

**Trạng thái tiếng Việt:** READY_TO_SHIP, PROCESSED → *Chờ chuẩn bị hàng* / *Đã xử lý* · RETRY_SHIP → *Giao lại* ·
SHIPPED → *Đang giao* · TO_CONFIRM_RECEIVE → *Chờ khách nhận* · IN_CANCEL → *Khách xin huỷ* · CANCELLED → *Đã huỷ* ·
TO_RETURN → *Trả hàng* · COMPLETED → *Hoàn thành*.

**Nhớ đã báo:** `shopee/.trang-thai.json` (gitignore) lưu thời điểm bản tin trước và mã đơn đã báo ở 🆕/🔁/🐢. Mất
file thì bản tin kế tiếp coi mọi đơn của 12 giờ qua là mới (báo thừa một lần, không báo thiếu).

**Lỗi:** Shopee lỗi, token chết hoặc mạng lỗi thì đăng **một dòng** vào #e-com: `⚠️ Bản tin Shopee 7h chưa chạy được: <lý do ngắn>`, kèm hướng xử lý nếu là lỗi token (`chạy lại shopee/cap-quyen.mjs`). Không có
bản tin thì phải biết là do lỗi hay do không có đơn.

**Cảnh báo hạn Partner Key:** file bí mật lưu ngày hết hạn của Partner Key (chủ dự án nhập lúc cấp quyền, lấy từ
Shopee Console). Còn ≤ 14 ngày thì cuối mỗi bản tin thêm một dòng nhắc gia hạn. Đây là bài học từ app của Sales
Tracking, hết hạn 22/09 mà không ai được nhắc.

## 5. Bắp tra đơn

MCP server **chỉ đọc** `shopee/mcp.mjs` (khai báo cho Bắp bằng `--mcp-config shopee/mcp.json` trong `mac/start-bot.sh`):

| Lệnh | Vào | Trả |
|---|---|---|
| `tra_don` | `order_sn`, `chat_id` | Trạng thái tiếng Việt, sản phẩm × SL, hạn giao, mã vận đơn, thời điểm cập nhật cuối |
| `don_can_xu_ly` | `chat_id` | Đơn READY_TO_SHIP / PROCESSED / RETRY_SHIP, xếp theo hạn giao (tối đa 30 đơn) |

- `chat_id` phải là #e-com hoặc #ai; khác thì lệnh trả "chỉ tra đơn ở #e-com", không gọi Shopee.
- **Giới hạn cố ý chấp nhận:** đây không phải rào cứng, vì Claude tự khai `chat_id`. Người ở kênh khác cố "dụ" Bắp vẫn
  có thể moi được trạng thái đơn, nhưng không có thông tin khách; 5 kênh của Bắp đều là người trong công ty.
- Không có lệnh nào ghi lên Shopee.
- `bot-settings.json`: allow `mcp__shopee__tra_don`, `mcp__shopee__don_can_xu_ly`. Partner key và token vẫn bị chặn đọc
  (`Read(//Users/*/Bots/.secrets/**)` đã có).
- `access.json`: thêm #e-com (`requireMention: true`, `allowFrom: []`). #ai đã bật.
- `CLAUDE.md` thêm mục "Đơn Shopee":
  - ở #e-com và #ai, hỏi đơn thì dùng 2 lệnh trên;
  - ở kênh khác thì trả lời "hỏi đơn ở #e-com nhé";
  - không suy đoán trạng thái khi lệnh lỗi;
  - không đưa thông tin khách.
- Bắp cần quyền xem kênh #e-com (kênh ẩn với @everyone, chỉ mở cho role Miso/Marketing/Sales). Chủ dự án cấp:
  View Channel, Send Messages, Read Message History, Add Reactions.

## 6. Token và bí mật

- `~/Bots/.secrets/shopee-bap.json` (chmod 600): `partner_id`, `partner_key`, `partner_key_het_han`, `shop_id`,
  `access_token`, `refresh_token`, `access_het_han`, `refresh_het_han`. Nằm ngoài vùng Bắp được đọc.
- **Cấp quyền lần đầu:** `node shopee/cap-quyen.mjs` in link `auth_partner`. Chủ dự án đăng nhập shop GWT, bấm Đồng ý,
  rồi dán URL trang Shopee chuyển về (có `code` và `shop_id`). Script đổi code lấy token rồi ghi file. Không cần
  web app hay domain riêng: redirect trỏ về một trang bất kỳ đã khai trên app, chỉ cần lấy URL trên thanh địa chỉ.
- **Làm mới token có khoá file** (`~/Bots/.secrets/shopee-bap.lock`, tự gỡ nếu cũ quá 60 giây): đọc lại file **sau
  khi giữ khoá**, chỉ làm mới khi access_token còn < 10 phút, ghi file mới bằng tên tạm rồi `rename`. Bản tin và MCP là
  hai tiến trình riêng; thiếu khoá thì hai bên làm mới cùng lúc, refresh_token cũ mất hiệu lực và kết nối chết.
- Bản tin chạy 2 lần mỗi ngày, nên refresh_token (30 ngày) luôn được gia hạn. Máy tắt quá 30 ngày thì phải cấp quyền
  lại.

## 7. Kiểm thử

- **Chữ ký:** so byte-for-byte với ca mẫu mà Sales Tracking đã xác minh (`tests/shopee.test.js`).
- **Chọn mục bản tin** (dữ liệu đơn giả):
  - biên hạn giao đúng bằng giờ bản tin kế tiếp;
  - đã quá hạn;
  - bản 18h tính tới 7h hôm sau;
  - giờ VN với timestamp UTC;
  - đơn ⏰ không lặp ở 🆕;
  - 🆕/🔁/🐢 không báo lại;
  - mất file trạng thái;
  - không có đơn thì không gửi.
- **Định dạng:** tin > 2000 ký tự thì chia đúng; không có trường khách nào lọt vào.
- **Khoá token:** 2 tiến trình cùng cần làm mới thì chỉ 1 lần gọi refresh, bên kia đọc token mới.
- **MCP:** `chat_id` ngoài #e-com/#ai bị từ chối mà không gọi Shopee; Shopee lỗi thì trả lỗi rõ ràng, không bịa.
- **Cấu hình:** `mac/cau-hinh.test.mjs` thêm kiểm allow 2 lệnh shopee và `--mcp-config` trong `start-bot.sh`.
- **Nghiệm thu thật:** chạy tay một bản tin vào #e-com; hỏi Bắp một mã đơn thật ở #ai và ở #e-com; hỏi ở
  #training-nhân-sự-mới thì Bắp phải bảo sang #e-com.

## 8. Ngoài phạm vi

Nhắc huỷ hoặc trả hàng; shop khác ngoài GWT; thông tin khách; mọi thao tác ghi lên Shopee (xác nhận đơn, in vận
đơn…); sửa Sales Tracking (việc gia hạn Partner Key app ERP là việc riêng của Sales Tracking).

## 9. Phụ thuộc trước khi chạy thật

1. Chủ dự án kiểm trên Shopee Console: app **"GWT Sales Tracking"** đã go-live chưa (chưa thì tạo app mới), app có quyền
   **Order** và **Logistics**; lấy `partner_id`, `partner_key`, ngày hết hạn key.
2. Khai redirect URL cho app (một trang https bất kỳ, ví dụ `https://www.gwt.vn`).
3. Cấp quyền cho Bắp ở #e-com.
