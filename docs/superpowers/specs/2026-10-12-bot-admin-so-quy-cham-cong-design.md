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
idempotent: backfill upsert theo ngày + `--quiet`; mirror chỉ ghi Supabase). Nhưng chúng ghi NGOÀI khoá chung của Mac
(backfill còn `sort` cả tab; mirror xoá → chèn) → không được chạy song song phiên/job Admin (§10.2, RUNBOOK).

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
  mcp.mjs               router: TINH_NANG = { 'so-quy', 'cham-cong' } — chỉ nạp (+ nạp bí mật, che bí mật trong kết quả)
  tinh-nang.test.mjs    test hợp đồng (§9)
  chung/                discord.mjs (REST, dùng lại hàm của bộ máy) · khoa.mjs (khoá ghi chung R3) · bi-mat.mjs · dm.mjs · dm-loi.mjs
                        (Google auth = `bo-may/lib/google-auth.mjs`, Supabase = `sb.mjs` của từng bộ máy — không tách ra chung/)
  bo-may/               (R1) code hiện hành chép sang, giữ tên file và đường dẫn tương đối gốc — vì `scanner.mjs` và
                        `chamcong.mjs` dùng đường dẫn tương đối:
    xet-duyet-chi-phi/  bộ máy sổ quỹ (`scanner.mjs`, `books.mjs`, `drive.mjs`, `report.mjs`, `mirror*.mjs`)
    cham-cong/          bộ máy chấm công (`chamcong.mjs`, `sb.mjs`)
    lib/                dùng chung
                        (`channels.json` ở `xet-duyet-chi-phi/`, `members.json` ở `cham-cong/` — chép nguyên, không dời)
  so-quy/               lenh.mjs (dangKy) · mot-tin.mjs (từng tin) · huong-dan.md · *.test.mjs
  cham-cong/            lenh.mjs (dangKy) · mot-tin.mjs (từng tin) · huong-dan.md · *.test.mjs
  mac/                  phiên tmux admin (start-bot/stop-bot/watchdog) · cai-launchd.sh · chay-dinh-ky.sh (job §7 gọi thẳng
                        CLI bộ máy dưới khoá chung — không có dinh-ky.mjs)
  bot/                  CLAUDE.md (phần chung + nạp @../so-quy/huong-dan.md @../cham-cong/huong-dan.md) · bot-settings.json · hooks/
```

## 6. Luồng một tin

Tên lệnh dưới đây viết gọn; tên thật có hậu tố theo tính năng (R5): `xem_tin_quy` · `ghi_tin_quy` · `nhac_sua_quy` ·
`tin_chua_xu_ly_quy` và `xem_tin_cham_cong` · `ghi_tin_cham_cong` · `nhac_sua_cham_cong` · `tin_chua_xu_ly_cham_cong` ·
`xem_anh_cham_cong` (chỉ đọc, xem mục 4).

1. Tin tới → phiên nhận ngay → Claude gọi `xem_tin(chat_id, message_id)` của tính năng theo kênh. Lệnh **tự đọc lại tin
   gốc** và chạy **bộ máy ở chế độ chỉ tính** (không ghi): trả `ket_qua` ∈ `ghi` · `nhac` (⚠️ + lý do + câu mẫu) ·
   `thieu_anh` (📷) · `im` (không phải khoản / trò chuyện / tin ghim / opt-out `note`) · `da_xu_ly`; sổ quỹ thêm
   `reply_chung_tu` (reply ảnh của người thanh toán) và `het_han` (tin quá 7 ngày — ⌛ là việc lượt 20:30); chấm công thêm
   `gan_anh` (ảnh không cú pháp gửi sau, ngày đó đã có dòng → gắn ảnh vào ngày đó). Kèm bản dự kiến
   (sổ, tab, thu/chi, số tiền, hoá đơn, diễn giải, ngày… — đúng những gì bộ máy sẽ ghi).
2. Claude:
   - `ghi` → `ghi_tin(chat_id, message_id)`: bộ máy ghi **y như bản dự kiến** (Sheet + `_state` + Drive + mirror) rồi ✅.
   - `nhac` → `nhac_sua(chat_id, message_id, loi_nhan)`: lệnh thả ⚠️, đăng **lời nhắn Claude viết** (giải thích dễ hiểu
     chỗ cần sửa, kết bằng câu chuẩn "Sửa thẳng tin này trong vòng 7 ngày…") và ghi `_rep` đúng khuôn — vòng đời giữ
     nguyên: nhắc lại 20:30, ⌛ sau 7 ngày, tự xoá lời nhắc khi người gửi sửa đúng.
   - `thieu_anh` → cũng `ghi_tin_quy`: lệnh chỉ thả 📷 như hiện tại (không rep, không `_state`). Không có lệnh riêng.
   - `reply_chung_tu` → `ghi_tin_quy`; `gan_anh` → `ghi_tin_cham_cong`.
   - `im` / `da_xu_ly` → không làm gì.
3. **Nới duy nhất — gõ không dấu:** bản dự kiến báo "không khai quỹ" (sẽ vào Sổ tiền mặt mặc định) hoặc "thiếu tiền tố
   thu/chi" (kênh Trang) mà chữ trong tin là bản **không dấu / thiếu dấu** của từ khoá luật (vd `tam ung`, `co hoa don`,
   `chi:`), Claude gọi `ghi_tin(…, quy | loai)` với giá trị đọc được. Lệnh chỉ nhận đúng các trường này, giá trị phải nằm
   trong danh sách của kênh, và **nối** `Bot đọc: <từ gốc>` vào cột Ghi chú. Luật đè nằm trong **code của lệnh**, không chỉ
   trong lời dặn: `quy` chỉ khi tin chưa khai quỹ VÀ chứa nguyên cụm `tạm ứng` / `tiền mặt` đúng quỹ đè, chỉ rơi dấu thanh
   (dấu mũ/móc nếu có phải đúng — `trung tâm ứng dụng` bị từ chối); `loai` chỉ ở kênh Trang khi bộ máy báo thiếu tiền tố VÀ
   tin mở đầu `thu-`/`thu.`/`chi-`/`chi.` khớp `loai`. Sai → lệnh trả `không được đè`, không ghi gì. Hoá đơn **không** nới: `co hoa don` không dấu
   chỉ dùng để chọn quỹ; trạng thái hoá đơn vẫn theo luật 3 trạng thái (Claude không gán Có).
   **Cập nhật 2026-10-13 (Dũng chốt):** hoá đơn gõ không dấu / rơi dấu nay do **bộ máy** tự đọc y như có dấu (`co hoa don` → Có → Sổ tạm ứng, `khong hoa don` → Không); Claude vẫn không gán hoá đơn và không đè `quy` khi tin nhắc hoá đơn.
4. **Chấm công:** cùng luồng `xem_tin` → `ghi_tin` / `nhac_sua`. Tin đúng cú pháp: bộ máy ghi như cũ. **Bắp đọc tin bộ
   máy không đọc được** (Dũng chốt 2026-10-12): `nhac` kiểu `syntax` / `img` / `cham-ho` → Claude đọc CHỮ (`chu` trong
   `xem_tin`) trước khi coi là tin lỗi: (a) tin thường → `ghi_tin(…, tin_thuong)` chỉ đánh dấu đã xử lý + `_rep msg|<id>`
   rỗng (lượt `run`/`nhac` 00:30 bỏ qua; cả `cham-ho`, vd "Linh và Bình nghỉ"; chữ có cả ngày lẫn giờ thì không phải tin
   thường), im lặng; `gan_anh` mà chữ có ngày + giờ (gõ nhầm trên ngày đã có dòng) cũng trả `chu` và nhận `doc` — ảnh khi đó
   luôn đi đúng đường `gan_anh` (thư mục ngày gửi, ô link trống → điền, khác → giữ; upsert không đụng link), kể cả khi mọi
   giờ đã có sẵn; `doc` bị từ chối → `ghi_tin` không `doc` để gắn ảnh; (b) chấm công gõ nhầm đọc chắc được → `ghi_tin(…, doc)`;
   chữ chưa chắc (thường là vào hay ra) → mới `xem_anh_cham_cong` để đối chiếu (ảnh thô ≤ 3,5 MB vì API nhận base64 ≤ 5 MB,
   lớn hơn thì `sips -Z 1600`; tải redirect manual, hẹn 15 s, trần 25 MB đếm theo byte); vẫn không ra → `nhac_sua`. Rào nằm trong
   code (`mot-tin.mjs`): ngày + giờ phải có trong chữ (giờ theo ngữ pháp `parseLine`, `9h` = `9:00`; không lấy giờ từ ảnh);
   bản ghi do chính `quyetDinhTin` dựng từ dòng gõ đúng (tương lai / bù xa > 7 ngày → từ chối; bù xa thì bộ máy hỏi lại — `nhac`
   kiểu `bu-xa`, không ghi tới khi người gửi thêm `bù`/sửa ngày/trả lời `bù`, ghi bằng `xac_nhan_bu`; Dũng chốt 2026-10-13); mỗi người·ngày·chiều một
   lần (đã có giờ KHÁC → từ chối; đúng giờ đó → coi là xong, nên ghi dở gọi lại được); chấm hộ phải nêu từng người khác tác
   giả bằng danh xưng + tên trong chữ (`anh bình`, `a bình`, `chi hien`; danh xưng so trên chữ có dấu, `ảnh` không tính) hoặc nhóm `nhom` của
   `members.json` kèm số (`2kt`; `kt` =
   Anh Bình + Anh Linh — bộ máy không đọc trường này). Ghi qua đúng chuỗi ghi thường (ảnh vào thư mục ngày của từng người,
   ✅, đã xử lý, sắp/tổng/Supabase từng tab) + `_rep msg|<id>` rỗng để lượt `nhac` 00:30 (tính lỗi lại từ chữ tin) không
   nhắc; **không trả lời trong kênh**. Dấu vết đọc: một dòng `bap-doc` trong `admin/bot/logs/cong-cu-<ngày>.jsonl` (người ·
   in/out · ngày · giờ, không chép chữ tin) + DM nháp khối `Sẽ ghi (Bắp tự đọc — bộ máy không đọc được)` khi chạy nháp. Cột Note / "Chi tiết chấm" do
   bộ máy tính lại nên không ghi dấu vết vào sổ. Sau mỗi lần ghi, chạy `sort` + `totals` **riêng tab người đó** để dòng tổng
   cuối khối tháng không lệch tới 00:30. Đồng bộ Supabase riêng người vừa ghi (tháng hiện tại, R4) — nút Portal thành
   no-op nên không còn đường nào làm việc này trong ngày. Chỉ đánh dấu tin vào danh sách đã xử lý của state sheet;
   **không dời con trỏ** — con trỏ do lượt 00:30 dời (dời sớm làm lưới 00:30 bỏ sót tin cũ). `nhac_sua_cham_cong` chỉ
   nhận tin trong cửa sổ 4 ngày của lượt nhắc 00:30 kế tiếp (ngoài cửa sổ lượt đó không theo dõi được lời nhắc).
5. **Không có:** sửa khoản đã ✅ (quy cách hiện hành không có — nhờ người quản lý sửa Sheet), xoá dòng, đọc số từ ảnh,
   tự cộng nhiều số. Reply vào khoản vẫn theo luật hiện hành: reply kèm ảnh của người thanh toán (`_payers`) = chứng từ
   thanh toán đính vào thư mục giao dịch gốc; reply có số tiền → ⚠️ "gửi tin mới".
   **Cập nhật 2026-10-14 (Dũng chốt):** nay CÓ đọc số từ ảnh, chỉ ở ca `không thấy số tiền` + ảnh đính trực tiếp: `xem_anh_quy` (rào như
   `xem_anh_cham_cong`, code chung `admin/chung/anh.mjs`) → `ghi_tin_quy(…, so_tien_anh)`; lệnh chỉ nhận khi xem lại trong khoá vẫn đúng ca đó, chỉ thay
   số tiền, Ghi chú `Bắp đọc từ ảnh: <số>đ`. Thêm chặn ghi trùng ở MỌI đường ghi (`nghi trùng` → ⚠️; tác giả trả lời `khác` → `xac_nhan_khac`, ghi tin gốc).
6. **Bot tắt / khởi động lại:** prompt "Quét bù" → `tin_chua_xu_ly` (100 tin gần nhất mỗi kênh, chưa có trong
   `_state`/`_rep`; sổ quỹ trong 7 ngày, chấm công trong cửa sổ 4 ngày ở trên — không dựa vào con trỏ) → xử lý từng tin như trên. Sổ quỹ gọi thêm `tin_chua_xu_ly_quy({ ca_thieu_so_tien: true })` (tin đã nhắc `không thấy số tiền`, còn 7 ngày, có ảnh — Dũng 2026-10-14) để Bắp xét lại bằng ảnh.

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
  không đổi, và đè không khớp chữ trong tin bị từ chối; `nhac_sua` ghi `_rep` đúng khuôn để lượt 20:30 nhận ra; chấm công
  đánh dấu đã xử lý + `_rep` như lượt cũ (không dời con trỏ — việc của lượt 00:30).
- Test hợp đồng `admin/tinh-nang.test.mjs`: mỗi tính năng có `dangKy` + test + `huong-dan.md` được nạp trong
  `bot/CLAUDE.md`; mọi lệnh MCP có trong `bot-settings.json`, không thừa.
- Chạy thật chỉ đọc trước khi bật: `xem_tin` trên tin thật của 4 kênh, so với kết quả bot cũ đã ghi.

## 10. Chuyển đổi

1. **Chế độ nháp (1–2 ngày):** phiên Admin chạy với `CHE_DO=nhap` — `ghi_tin` / `nhac_sua` **không ghi, không react, không
   trả lời ở kênh thật**, DM anh Dũng (`admin/chung/dm-nhap.mjs`): `#kênh`, người gửi + giờ, trích tin gốc, khối "Sẽ ghi /
   Sẽ nhắc / …" từng dòng, link ẩn `[Mở tin]` — không id thô. Bot cũ trên GitHub chạy bình thường → so hai bên.
   Nháp = **chỉ phiên**: launchd chỉ cài watchdog (`cai-launchd.sh --chi-phien`); 3 job định kỳ (ghi sổ thật) CHƯA cài.
   Phiên không có quyền gọi công cụ plugin Discord (`reply`/`react`/`fetch_messages` bị deny) — không ghi kênh bằng cơ chế.
2. **Bật thật — cùng một lúc:** `gh workflow disable` `bots-so-tien.yml` và `bots-cham-cong.yml` (chặn cả
   `workflow_dispatch`, không chỉ `schedule`) → RỒI mới cài 3 job launchd (`cai-launchd.sh`) và `CHE_DO=that`; triển
   khai lại Edge Function `chay-so-quy` và `chay-cham-cong` thành **không kích GitHub** (trả về "đã cập nhật tức thì",
   giữ đúng dạng JSON để màn Sổ tiền, Chấm công và 2 picker chứng từ DNTT không phải sửa). Nhờ vậy không còn đường nào chạy
   bộ quét cũ song song. `bots-cham-cong-backfill.yml` và `bots-so-quy-mirror.yml` (§3) ghi cùng sổ/bảng ngoài khoá
   chung → không chạy song song phiên/job Admin: disable, hoặc chạy khi đã tắt hết bên ghi trên Mac (RUNBOOK).
3. **Lùi lại (~5 phút):** dừng phiên Admin + gỡ launchd; `gh workflow enable` 2 workflow GitHub; triển khai lại bản cũ của 2 Edge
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
