# Bắp × Shopee Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bản tin đơn Shopee 7h/18h vào #e-com và lệnh tra đơn chỉ đọc cho Bắp (ở #e-com và #ai), dùng app Shopee
"GWT Sales Tracking" với token riêng.

**Architecture:** Thư mục `shopee/` trong repo Bắp, ESM thuần Node ≥ 20, mỗi file một việc:
- `ky.mjs`: ký và dựng URL (hàm thuần).
- `token.mjs`: kho bí mật + làm mới có khoá file.
- `api.mjs`: gọi Shopee, kéo đơn.
- `ban-tin-logic.mjs`: chọn mục, định dạng (hàm thuần).
- `ban-tin.mjs`: CLI cho launchd.
- `mcp.mjs`: MCP chỉ đọc cho Bắp.
- `cap-quyen.mjs`: cấp quyền lần đầu.

Logic thuần nhận `now` và dữ liệu làm tham số để test không cần mạng.

**Tech Stack:** Node 22 (Mac mini có sẵn), `node:test`, `node:crypto`, `@modelcontextprotocol/sdk` 1.x + `zod`
(chỉ cho `mcp.mjs`, cài trong `shopee/`).

**Spec:** `docs/superpowers/specs/2026-10-05-bap-shopee-design.md`

## Global Constraints

- Host `https://partner.shopeemobile.com`.
- Ký HMAC-SHA256 dạng hex chữ thường. Chuỗi ký public = `partner_id+path+timestamp`; chuỗi ký shop =
  `+access_token+shop_id`. Timestamp tính bằng **giây**.
- `token/get` và `access_token/get` ký PUBLIC, body `{code|refresh_token, shop_id:Number, partner_id:Number}`.
  Theo Sales Tracking `tests/shopee.test.js`.
- `get_order_list`: `time_range_field=create_time`, mỗi cửa sổ ≤ 15 ngày, `page_size=100`, đi hết cursor.
  `get_order_detail`: tối đa 50 mã mỗi lần.
- Bí mật: `~/Bots/.secrets/shopee-bap.json` (chmod 600), khoá `~/Bots/.secrets/shopee-bap.lock`.
- Kênh: #e-com `1484059123959205948`, #ai `1484058295806459914`. Giờ VN (`Asia/Ho_Chi_Minh`).
- Không bao giờ in hay ghi log `partner_key`, `access_token`, `refresh_token`. Không có trường khách nào trong đầu ra.
- Bắp chỉ có lệnh đọc. Không lệnh nào ghi lên Shopee.
- Commit theo cấu hình git sẵn có của repo; kết thúc message bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Hai tiến trình (bản tin + MCP) cùng cần làm mới token: chỉ được gọi refresh 1 lần, bên kia phải đọc token mới.
   Test ở Task 2.
2. Biên giờ: bản 18h phải tính hạn tới 7h **hôm sau** giờ VN, không phải theo UTC. Test ở Task 4.
3. Mất `shopee/.trang-thai.json` thì báo thừa, không báo thiếu. Test ở Task 4.
4. Lỗi Shopee hoặc token: bản tin đăng 1 dòng lỗi, không im lặng; tiến trình thoát mã 1. Test ở Task 5.
5. `chat_id` ngoài #e-com/#ai: MCP từ chối mà không gọi Shopee. Test ở Task 6.

---

### Task 1: `ky.mjs`: ký và dựng URL
- Produces: `kyHex(base, key) → string`, `dungUrl({host, path, partnerId, partnerKey, ts, query, token?, shopId?}) → string`
  (thêm `partner_id`, `timestamp`, `sign`; nếu có token thì thêm `access_token`, `shop_id`).
- Tests (`shopee/ky.test.mjs`):
  - Sign khớp `createHmac('sha256',key).update(base).digest('hex')` với base public và base shop.
  - Dạng hex thường 64 ký tự.
  - URL đủ tham số, query được encode.

### Task 2: `token.mjs`: kho bí mật + làm mới có khoá
- Produces:
  - `docBiMat(path)`, `ghiBiMat(path, obj)` (ghi tên tạm rồi `rename`, chmod 600).
  - `layAccessToken({path, lockPath, now, lamMoi})`, trong đó `lamMoi(refreshToken, shopId) → {access_token, refresh_token, expire_in}`.
  - `voiKhoa(lockPath, fn, {cu=60s})`.
- Luật:
  - Access còn ≥ 10 phút thì trả luôn, không cần khoá.
  - Ngược lại: giữ khoá, **đọc lại file**, kiểm lại, rồi mới gọi `lamMoi`, ghi file.
  - Khoá cũ quá 60 giây thì gỡ.
- Tests:
  - Còn hạn thì không gọi `lamMoi`.
  - Hết hạn thì gọi 1 lần và lưu refresh_token mới.
  - **Hai lời gọi song song** (Promise.all) thì `lamMoi` chỉ chạy 1 lần.
  - Khoá cũ quá 60 giây thì được gỡ.
  - File ghi xong có quyền 600.

### Task 3: `api.mjs`: gọi Shopee, kéo đơn
- Produces:
  - `taoKhach({biMatPath, lockPath, fetch=globalThis.fetch, now=()=>Date.now()})` trả về
    `{goi(path, {query, body, public}), listOrderSns(fromS, toS), orderDetails(sns), donGanDay(ngay=30)}`.
  - `taoLamMoi(khach)` dùng cho `token.mjs`.
- Luật: JSON có `error` hoặc HTTP ≥ 400 thì ném `Error("Shopee lỗi [err] msg")`. Chi tiết đơn lấy `item_list,package_list,pay_time`.
- Tests (fetch giả):
  - Cửa sổ 30 ngày tách thành 2 lần gọi `get_order_list`.
  - Đi hết cursor.
  - Bỏ trùng mã đơn.
  - Lô chi tiết 120 mã thành 3 lần gọi.
  - Lỗi `error_auth` ném ra có mã lỗi.

### Task 4: `ban-tin-logic.mjs`: chọn mục + định dạng (thuần)
- Produces:
  - `gioBanTinKeTiep(nowMs) → ms` (mốc 7h hoặc 18h VN kế tiếp).
  - `nhanTrangThai(status)`.
  - `chonMuc(dons, {nowMs, banTruocMs, daBao:{moi,giaoLai,ket}}) → {quaHan[], moi[], giaoLai[], ket[]}`.
  - `dinhDang(muc, {nowMs, canhBaoKey?}) → string[]` (mỗi phần tử ≤ 2000 ký tự; mảng rỗng nếu không có mục nào).
  - `capNhatDaBao(daBao, muc)`.
- Luật: như spec §4.
  - "Chờ xử lý" = READY_TO_SHIP | PROCESSED | RETRY_SHIP.
  - Kẹt = SHIPPED, mốc `update_time` hoặc `ship_by_date`, quá 7 ngày.
  - `daBao` không có (mất file) thì `banTruocMs = now − 12h`.
- Tests:
  - 7h tính tới 18h cùng ngày; 18h tính tới 7h hôm sau.
  - Biên đúng bằng giờ kế tiếp.
  - Đã quá hạn.
  - Đơn ⏰ không vào 🆕.
  - 🆕/🔁/🐢 không lặp.
  - Mất trạng thái.
  - Không có mục thì mảng rỗng.
  - Chia tin > 2000 ký tự.
  - Không có tên người nhận hay địa chỉ trong đầu ra.
  - Nhắc key còn ≤ 14 ngày.

### Task 5: `ban-tin.mjs`: CLI cho launchd
- `node shopee/ban-tin.mjs [--dry]`. Đọc token Discord từ `~/.claude/channels/discord/.env`, đăng vào #e-com qua REST.
  Trạng thái ở `shopee/.trang-thai.json`.
- Lỗi thì đăng `⚠️ Bản tin Shopee <7h|18h> chưa chạy được: <lý do>` (lỗi token thì kèm gợi ý `cap-quyen.mjs`), rồi
  exit 1. `--dry` in ra màn hình, không đăng.
- Tách hàm `chayBanTin({khach, dangTin, trangThai, nowMs})` để test với khách giả.
- Tests:
  - Có đơn thì đăng và lưu trạng thái.
  - Không có đơn thì không đăng, vẫn lưu mốc.
  - Shopee lỗi thì đăng 1 dòng lỗi và trả `ok:false`.

### Task 6: `mcp.mjs`: tra đơn chỉ đọc
- Hai tool: `tra_don {order_sn, chat_id}` và `don_can_xu_ly {chat_id}`.
- Tách `xuLyTraDon(khach, args, nowMs)` và `xuLyCanXuLy(khach, args, nowMs)` thành hàm thuần để test.
- `chat_id` không thuộc {#e-com, #ai} thì trả chữ "chỉ tra đơn ở #e-com" và không gọi khách.
- Tests:
  - Kênh lạ thì không gọi Shopee.
  - Tra mã có thật thì đúng các trường, không có thông tin khách.
  - Mã không có thì báo không thấy.
  - Shopee lỗi thì trả lỗi rõ.
  - Server liệt kê đúng 2 tool (InMemoryTransport).

### Task 7: `cap-quyen.mjs` + nối vào Bắp
- `cap-quyen.mjs`:
  - Hỏi Partner ID, Partner Key (ẩn), ngày hết hạn key, redirect URL.
  - In link `auth_partner`.
  - Nhận URL dán lại, đổi `code` lấy token, ghi file bí mật, gọi `get_shop_info` để in tên shop.
- `mac/start-bot.sh`: thêm `--mcp-config "$DIR/shopee/mcp.json"`. `shopee/mcp.json` khai server `shopee` chạy
  `node <đường dẫn tuyệt đối do start-bot dựng>`. Dùng `${CLAUDE_PROJECT_DIR}` nếu Claude hỗ trợ trong mcp config,
  không thì sinh file lúc start.
- `bot-settings.json`: allow `mcp__shopee__tra_don`, `mcp__shopee__don_can_xu_ly`.
- `cai-launchd.sh`: thêm `com.gwt.bap.shopee` với `StartCalendarInterval` 07:00 + 18:00.
- `CLAUDE.md`: thêm mục "Đơn Shopee".
- `RUNBOOK.md`: thêm vận hành Shopee.
- `.gitignore`: thêm `shopee/node_modules/`, `shopee/.trang-thai.json`.
- Tests: `mac/cau-hinh.test.mjs` kiểm allow 2 tool, `--mcp-config` trong `start-bot.sh`, lịch shopee trong
  `cai-launchd.sh`.

### Task 8: Lên Mac mini (vận hành)
1. Chủ dự án `git pull`.
2. Qua SSH: `cd shopee && npm ci`, chạy `npm test`.
3. Chủ dự án chạy `node shopee/cap-quyen.mjs` trên màn hình Mac mini.
4. `node shopee/ban-tin.mjs --dry` qua SSH.
5. Thêm #e-com vào `access.json`, cài lại launchd, khởi động lại Bắp.
6. Nghiệm thu: bản tin thật, hỏi đơn ở #ai và #e-com, hỏi ở #training-nhân-sự-mới.
