# Bot Admin: sổ quỹ + chấm công chạy tức thì (thiết kế, bản 2)

Ngày: 2026-10-12 · Chủ dự án: Dũng · Trạng thái: **chờ duyệt**
Quy cách hiện hành (nguồn sự thật, có file:dòng): [`docs/quy-cach-so-quy-cham-cong.md`](../../quy-cach-so-quy-cham-cong.md).

## 1. Vì sao làm

Hai bot nội bộ (`GWT-Admin-Portal/bots/xet-duyet-chi-phi` — sổ quỹ, `bots/cham-cong`) chạy trên **GitHub Actions** theo lịch:

- **Trễ giờ:** GitHub không bảo đảm giờ. Đo 2026-10-08 → 11: chấm công đặt 00:30 chạy thật 03:40–05:20; sổ quỹ đặt
  11:00/15:00/20:30 trễ 1 tới vài giờ. Người nhắn chờ nửa ngày mới thấy ✅/⚠️.
- **Lời nhắc cứng:** tin chưa đúng luật nhận một câu ⚠️ mẫu; người nhắn thường không hiểu phải sửa gì.
- **Lỗi ngày:** ngày ghi sổ quỹ tính theo UTC → tin gửi 00:00–06:59 giờ VN bị ghi **ngày hôm trước**.

## 2. Quyết định đã chốt (Dũng, 2026-10-12)

| Câu hỏi | Chốt |
|---|---|
| Chạy tức thì hay theo lịch? | **Tức thì** khi có tin (giống bot NP) |
| Ai xử lý 4 kênh? | **Phiên Claude riêng** dùng tài khoản GWT Admin Bot, không gộp vào Bắp |
| Code để đâu? | Repo Bắp `gwt-discord-bot`, thư mục `admin/`, **tách theo tính năng** như `shopee/` |
| Ghi vào đâu? | **Đúng sổ, cột, thư mục chứng từ, bảng Supabase có sẵn** — không tạo mới, không tự đặt luật |
| Claude làm gì? | **Bộ máy luật hiện hành vẫn quyết định và ghi**; Claude (a) giải thích dễ hiểu khi tin chưa đúng luật, (b) đọc tin **gõ không dấu** mà hiểu chắc |
| Luật nào nới? | **Chỉ một:** gõ không dấu / thiếu dấu (khai quỹ, tiền tố thu/chi). Mọi luật khác giữ nguyên |
| Lỗi ngày UTC | **Sửa**: ngày ghi sổ = ngày gửi tin theo **giờ VN** |

Vì sao không để Claude tự đọc và tự ghi mọi thứ như NP: quy cách hiện hành có ~48 điểm tinh vi (luật hoá đơn 3 trạng thái,
📷 thiếu ảnh, $ ghi nhớ, ngày ghi bù, vòng đời ⚠️/⌛…) khoá bằng ~240 ca test. Viết lại bằng lời dặn Claude là dễ lệch sổ.
Giữ bộ máy cũ thì mọi quy cách được giữ tự động; Claude chỉ thêm phần con người cần: lời hỏi lại rõ ràng.

## 3. Phạm vi

**Trong:** 4 kênh — `chấm-công-in-out`, `sổ-thu-chị-hiền`, `sổ-chi-chị-hiền`, `sổ-chị-trang`; xử lý tức thì; việc định kỳ
đi kèm; chế độ nháp để chuyển đổi; sửa lỗi ngày UTC; chuyển 2 Edge Function "chạy ngay" sang không kích GitHub nữa.

**Ngoài:** thay `service_role` bằng vai DB riêng; bot kho hàng; Bắp trả lời câu hỏi về sổ/chấm công. Workflow chạy-bù chấm
công một tháng (`bots-cham-cong-backfill.yml`) và nút "Đồng bộ" sổ quỹ (`bots-so-quy-mirror.yml`) **giữ trên GitHub** (cả hai
idempotent, không xung đột: backfill upsert theo ngày + `--quiet`; mirror chỉ ghi Supabase).

## 4. Dùng nguyên sổ và thư mục có sẵn — KHÔNG tạo mới

Chi tiết từng điểm ở file quy cách; tóm tắt:
- **Sổ quỹ:** 2 file Sheet / 3 tab hiện có (ID trong `channels.json` → `_books`), 13 cột hiện có; bot ghi đúng như
  `books.mjs` hiện tại: công thức STT / Tồn quỹ theo dấu ngăn của locale sheet, cột I mặc định `Chưa`/`—`, cột E `—` cho
  dòng Thu, `USER_ENTERED`. Tab `_state` (đã ghi) và `_rep` (đã nhắc) dùng đúng khuôn — bot cũ đọc vào vẫn hiểu.
- **Chứng từ:** cây Drive hiện có `[01. Sổ tiền mặt|02. Sổ tạm ứng /] YYYY.MM / 01. Thu|02. Chi / NN. <diễn giải>`, mỗi
  giao dịch một thư mục tìm theo `appProperties.msgId`, ảnh `<6 số cuối id>_<n>`; cột Link chứng từ trỏ thư mục giao dịch
  (Portal: picker + copy chứng từ dựa vào đây).
- **Chấm công:** file theo nhóm, tab theo người, khối tháng xếp ngang, cột theo `schemaFor` (có "Chi tiết chấm", "Gửi ảnh
  trễ"); state sheet: con trỏ `Sheet1!A1:B2`, danh sách đã xử lý `Sheet1!D`, tab `_rep` của lệnh nhắc; ảnh
  `<Tên>/<MM-YYYY>/<DD/MM/YYYY>/`.
- **Chấm công — đồng bộ Supabase (R4):** sau mỗi lần ghi, đồng bộ Supabase riêng người vừa ghi (tháng hiện tại).
- **Supabase:** `cashbook_entry` (mirror full-refresh theo cặp quỹ/sổ), `cham_cong` (upsert), `cham_cong_nguoi`
  (ignore-duplicates — không đè tên Portal đã sửa).
- **Portal đang dựa vào:** ô Ghi chú (cột M) là nơi Portal **nối** mã phiếu DNTT theo **số dòng** → bot mới **không
  chèn / xoá / sắp lại dòng sổ quỹ** và mọi chữ bot thêm vào cột M phải **nối `; `**, không ghi đè. Chữ `Nghỉ` của dòng
  điền ngày nghỉ giữ đúng chữ.
- Không mang theo lệnh dựng sổ / dựng thư mục (`setup-books`, `setup-drive`, `migrate-legacy`…).

## 5. Kiến trúc

```
Discord 4 kênh ── plugin Discord (Gateway, tức thì) ──▶ phiên Claude "Admin" (tmux admin, watchdog launchd)
                                                         │ chỉ có lệnh MCP `admin` (+ Read xem ảnh inbox)
                                                         ▼
                                   admin/mcp.mjs (router) ─▶ so-quy/   ─▶ BỘ MÁY sổ quỹ (code hiện hành)
                                                           └▶ cham-cong/ ─▶ BỘ MÁY chấm công (code hiện hành)
launchd đúng giờ (không qua Claude) ─▶ 20:30 lượt sổ quỹ đầy đủ · 00:30 lượt chấm công đầy đủ
```

- **Danh tính:** GWT Admin Bot (`1526543573841870848`) — người dùng không thấy đổi. Token ở thư mục Discord riêng
  `~/.claude/channels/discord-admin/` (tách khỏi Bắp và NP). Phiên chạy như Bắp/NP: tmux + watchdog, `--tools Read`,
  settings chỉ allow `mcp__admin__*`.
- **Bộ máy = code hiện hành chép sang `admin/bo-may/`** (`scanner.mjs`, `books.mjs`, `drive.mjs`, `report.mjs`, `mirror*.mjs`,
  `chamcong.mjs`, `sb.mjs`, `lib/`) và tách ra hàm theo **từng tin** (hiện chỉ có vòng lặp quét cả kênh). Bộ test hiện có
  (`test-parser.mjs` ~220 ca, `test-ngay.mjs`, `mirror-map.test.mjs`) chép theo, phải xanh nguyên vẹn (trừ ca ngày UTC, §8).

### 5.1 Thư mục — tách theo tính năng

```
admin/
  mcp.mjs               router: TINH_NANG = { 'so-quy', 'cham-cong' } — chỉ nạp
  tinh-nang.test.mjs    test hợp đồng (§9)
  chung/                discord.mjs (REST) · google.mjs (auth ai@gwt.vn) · supabase.mjs
  bo-may/               (R1) code hiện hành chép sang, giữ tên file và đường dẫn tương đối gốc — vì `scanner.mjs` và
                        `chamcong.mjs` dùng đường dẫn tương đối:
    xet-duyet-chi-phi/  bộ máy sổ quỹ (`scanner.mjs`, `books.mjs`, `drive.mjs`, `report.mjs`, `mirror*.mjs`)
    cham-cong/          bộ máy chấm công (`chamcong.mjs`, `sb.mjs`)
    lib/                dùng chung
  so-quy/               lenh.mjs (dangKy) · dinh-ky.mjs (20:30 + mỗi giờ) · huong-dan.md · *.test.mjs · channels.json (chép nguyên)
  cham-cong/            lenh.mjs · dinh-ky.mjs (00:30) · huong-dan.md · *.test.mjs · members.json (chép nguyên)
  bot/                  CLAUDE.md (phần chung + nạp @../so-quy/huong-dan.md @../cham-cong/huong-dan.md) · bot-settings.json · hooks/
```

## 6. Luồng một tin

Tên lệnh dưới đây viết gọn; tên thật có hậu tố theo tính năng (R5): `xem_tin_quy` · `ghi_tin_quy` · `nhac_sua_quy` ·
`tin_chua_xu_ly_quy` và `xem_tin_cham_cong` · `ghi_tin_cham_cong` · `nhac_sua_cham_cong` · `tin_chua_xu_ly_cham_cong`.

1. Tin tới → phiên nhận ngay → Claude gọi `xem_tin(chat_id, message_id)` của tính năng theo kênh. Lệnh **tự đọc lại tin
   gốc** và chạy **bộ máy ở chế độ chỉ tính** (không ghi): trả `ket_qua` ∈ `ghi` · `nhac` (⚠️ + lý do + câu mẫu) ·
   `thieu_anh` (📷) · `im` (không phải khoản / trò chuyện / tin ghim / opt-out `note`) · `da_xu_ly`, kèm bản dự kiến
   (sổ, tab, thu/chi, số tiền, hoá đơn, diễn giải, ngày… — đúng những gì bộ máy sẽ ghi).
2. Claude:
   - `ghi` → `ghi_tin(chat_id, message_id)`: bộ máy ghi **y như bản dự kiến** (Sheet + `_state` + Drive + mirror) rồi ✅.
   - `nhac` → `nhac_sua(chat_id, message_id, loi_nhan)`: lệnh thả ⚠️, đăng **lời nhắn Claude viết** (giải thích dễ hiểu
     chỗ cần sửa, kết bằng câu chuẩn "Sửa thẳng tin này trong vòng 7 ngày…") và ghi `_rep` đúng khuôn — vòng đời giữ
     nguyên: nhắc lại 20:30, ⌛ sau 7 ngày, tự xoá lời nhắc khi người gửi sửa đúng.
   - `thieu_anh` → `danh_dau_thieu_anh`: chỉ 📷 như hiện tại (không rep, không `_state`).
   - `im` / `da_xu_ly` → không làm gì.
3. **Nới duy nhất — gõ không dấu:** bản dự kiến báo "không khai quỹ" (sẽ vào Sổ tiền mặt mặc định) hoặc "thiếu tiền tố
   thu/chi" (kênh Trang) mà chữ trong tin là bản **không dấu / thiếu dấu** của từ khoá luật (vd `tam ung`, `co hoa don`,
   `chi:`), Claude gọi `ghi_tin(…, quy | loai)` với giá trị đọc được. Lệnh chỉ nhận đúng các trường này, giá trị phải nằm
   trong danh sách của kênh, và **nối** `Bot đọc: <từ gốc>` vào cột Ghi chú. Hoá đơn **không** nới: `co hoa don` không dấu
   chỉ dùng để chọn quỹ; trạng thái hoá đơn vẫn theo luật 3 trạng thái (Claude không gán Có).
4. **Chấm công:** cùng luồng `xem_tin` → `ghi_tin` / `nhac_sua`. Không nới luật (thiếu ngày, từ khoá không phải tiếng Anh…
   vẫn là ⚠️ — Claude giải thích cách gõ đúng). Sau mỗi lần ghi, chạy `sort` + `totals` **riêng tab người đó** để dòng tổng
   cuối khối tháng không lệch tới 00:30. Đồng bộ Supabase riêng người vừa ghi (tháng hiện tại, R4) — nút Portal thành
   no-op nên không còn đường nào làm việc này trong ngày. Ghi con trỏ / danh sách đã xử lý của state sheet như lượt quét cũ.
5. **Không có:** sửa khoản đã ✅ (quy cách hiện hành không có — nhờ người quản lý sửa Sheet), xoá dòng, đọc số từ ảnh,
   tự cộng nhiều số. Reply vào khoản vẫn theo luật hiện hành: reply kèm ảnh của người thanh toán (`_payers`) = chứng từ
   thanh toán đính vào thư mục giao dịch gốc; reply có số tiền → ⚠️ "gửi tin mới".
6. **Bot tắt / khởi động lại:** prompt "Quét bù" → `tin_chua_xu_ly` (tin sau con trỏ, chưa có trong `_state`/`_rep`) →
   xử lý từng tin như trên.

Mọi lần ghi giữ khoá chung (R3): một khoá thư mục `~/Bots/.khoa/admin-ghi` (mkdir nguyên tử, khoá > 20 phút coi là chết)
bao mọi lần ghi của MCP và mọi job launchd. MCP chờ tối đa 5 phút (`MCP_TOOL_TIMEOUT=360000`).

## 7. Việc định kỳ (launchd, chỉ code)

| Giờ (VN) | Việc | Hiện tại |
|---|---|---|
| 20:30 | Lượt sổ quỹ **đầy đủ như cron 20:30 cũ**: quét 7 ngày (lưới an toàn), nhắc lại ⚠️, ⌛ hết hạn, dọn báo sai, mirror, DM báo cáo cuối ngày | GitHub 20:30 |
| 00:30 | Lượt chấm công **đầy đủ như cũ**: `run` (lưới an toàn) · `fill-absent` · `sort` · `totals` · `sync-supabase` · `nhac` | GitHub 00:30 |
| 08:00–20:00 mỗi giờ | Quét bù sổ quỹ `scanner.mjs --days=7 --no-report`: ghi tin đã sửa, gỡ lời nhắc (plugin chỉ báo `messageCreate` nên tin sửa không tới phiên) | thay lượt 11:00 / 15:00 GitHub (R2) |

Lưới an toàn an toàn vì cùng bộ máy và cùng `_state`/`_rep`/con trỏ: tin phiên Admin đã xử lý thì lượt quét bỏ qua.
Lỗi → ĐÚNG 1 dòng ⚠️ qua **DM anh Dũng** (có số liệu quỹ nên không đăng kênh chung).

## 8. Sửa lỗi ngày UTC

Ngày ghi sổ quỹ (cột Ngày, tên thư mục `YYYY.MM`, mirror) = ngày gửi tin theo **giờ VN** (`Asia/Ho_Chi_Minh`) — chấm công
đã làm đúng (`ngayVN`). Thêm ca test: tin 06:30 VN ngày 12 → ghi ngày 12 (hiện ra 11). Báo cáo DM đã có luật "lùi ngày
trước 06:00" riêng, giữ nguyên.

## 9. Kiểm thử

- Bộ test hiện hành chép theo, xanh nguyên vẹn (ngoại lệ duy nhất: ca ngày UTC).
- Test mới: hàm theo từng tin = đúng kết quả lượt quét cũ trên cùng tin (chạy cả bộ ca qua hai đường, so từng kết quả);
  `ghi_tin` ghi **đúng** bản dự kiến; nới không dấu chỉ nhận `quy`/`loai`, giá trị ngoài danh sách bị từ chối, hoá đơn
  không đổi; `nhac_sua` ghi `_rep` đúng khuôn để lượt 20:30 nhận ra; chấm công ghi con trỏ + `_rep` như lượt cũ.
- Test hợp đồng `admin/tinh-nang.test.mjs`: mỗi tính năng có `dangKy` + test + `huong-dan.md` được nạp trong
  `bot/CLAUDE.md`; mọi lệnh MCP có trong `bot-settings.json`, không thừa.
- Chạy thật chỉ đọc trước khi bật: `xem_tin` trên tin thật của 4 kênh, so với kết quả bot cũ đã ghi.

## 10. Chuyển đổi

1. **Chế độ nháp (1–2 ngày):** phiên Admin chạy với `CHE_DO=nhap` — `ghi_tin` / `nhac_sua` **không ghi, không react, không
   trả lời ở kênh thật**, gửi "sẽ ghi / sẽ nhắc: …" qua DM anh Dũng. Bot cũ trên GitHub chạy bình thường → so hai bên.
2. **Bật thật — cùng một lúc:** `CHE_DO=that`; tắt `schedule` trong `bots-so-tien.yml` và `bots-cham-cong.yml`; triển
   khai lại Edge Function `chay-so-quy` và `chay-cham-cong` thành **không kích GitHub** (trả về "đã cập nhật tức thì",
   giữ đúng dạng JSON để màn Sổ tiền, Chấm công và 2 picker chứng từ DNTT không phải sửa). Nhờ vậy không còn đường nào chạy
   bộ quét cũ song song ngoài 2 workflow chạy tay vô hại ở §3.
3. **Lùi lại (~5 phút):** dừng phiên Admin + gỡ launchd; bật lại `schedule` GitHub; triển khai lại bản cũ của 2 Edge
   Function. Dữ liệu không mất — cùng sổ, cùng `_state`/`_rep`/con trỏ.

## 11. Cần Dũng làm

1. Dán vào Mac mini bằng `read -rs`: token **GWT Admin Bot** → `~/.claude/channels/discord-admin/.env`; Google token
   `ai@gwt.vn` (Sheets + Drive ghi), `SUPABASE_SERVICE_ROLE_KEY`, `REPORT_RECIPIENTS`, `ATTENDANCE_CHANNEL_ID` →
   `~/Bots/.secrets/admin.env` (600). GitHub chỉ cho ghi secret, không đọc lại được.
2. Kiểm Google OAuth consent đang **Production/Internal** (đang "Testing" thì token hết hạn 7 ngày — rủi ro có sẵn).
3. Duyệt kết quả chế độ nháp trước khi bật thật.

## 12. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Hàm theo từng tin lệch lượt quét cũ | Test chạy cả bộ ca qua hai đường và so; chế độ nháp so với bot cũ trên tin thật |
| Claude nới quá phạm vi (gán hoá đơn, đổi số tiền) | `ghi_tin` chỉ nhận `quy`/`loai`, giá trị trong danh sách; mọi trường khác lấy từ bộ máy |
| Lời nhắc Claude viết sai ý | Lời nhắc chỉ giải thích; lý do lấy từ bộ máy; câu kết chuẩn giữ nguyên |
| Mac mini mất điện / mạng | Watchdog dựng lại phiên; "Quét bù" khi khởi động; lượt 20:30 / 00:30 là lưới an toàn |
| Hạn mức gói Claude dùng chung (Bắp, NP, trợ lý ERP, Admin) | Phần lớn tin đi đường `ghi`/`im` (1–2 lệnh); theo dõi tuần đầu |
| `service_role` trên máy có phiên Claude nhận tin Discord | Phiên không có Bash, không đọc `~/Bots/.secrets`; đợt sau đổi vai riêng |
