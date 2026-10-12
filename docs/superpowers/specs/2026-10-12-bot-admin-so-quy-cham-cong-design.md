# Bot Admin: sổ quỹ + chấm công chạy tức thì kiểu NP (thiết kế)

Ngày: 2026-10-12 · Chủ dự án: Dũng · Trạng thái: **chờ duyệt**

## 1. Vì sao làm

Hai bot nội bộ đang chạy trên **GitHub Actions** của repo GWT-Admin-Portal (`bots/cham-cong`, `bots/xet-duyet-chi-phi`),
dùng bộ đọc **luật cứng** (regex), quét theo lịch:

- **Trễ giờ:** GitHub không bảo đảm giờ chạy. Đo 2026-10-08 → 11: chấm công đặt 00:30 chạy thật 03:40–05:20; sổ quỹ
  đặt 11:00/15:00/20:30 trễ 1 tới vài giờ. Người nhắn chờ nửa ngày mới thấy ✅/⚠️.
- **Cứng nhắc:** sai cú pháp (gõ không dấu, viết "50k", quên tiền tố) → ⚠️ không ghi, người nhắn tự đoán sai chỗ nào.
- **Khoá quyền cao nhất:** cả hai ghi Supabase bằng `service_role`.

Bot NP (server New Projects, `~/Bots/NP-Bot-Chi-Phi`) đã giải đúng hai việc đầu: một phiên Claude nghe kênh liên tục,
Claude đọc tin + ảnh, hiểu thì ghi, thiếu thì hỏi lại; rào nằm trong lệnh MCP. Bộ máy NP vốn tách ra từ chính bot sổ quỹ
GWT (còn giữ parser v1 171 ca test), nên dùng lại được phần lớn.

## 2. Quyết định đã chốt

| Ngày | Câu hỏi | Dũng chọn |
|---|---|---|
| 2026-10-12 | Chạy tức thì hay theo lịch? | **Tức thì**, giống NP |
| 2026-10-12 | Claude đọc hay giữ luật cứng? | **Claude đọc**; cái gì không rõ theo luật thì yêu cầu sửa |
| 2026-10-12 | Ai xử lý 4 kênh? | **Phiên Claude riêng như NP** (không gộp vào Bắp) |
| 2026-10-12 | Tin đủ ý nhưng sai cú pháp (vd "chi 50k tien mat mua nuoc" + ảnh)? | **Hiểu chắc thì ghi**; chỉ hỏi khi thiếu ý / hiểu được 2 cách |
| 2026-10-12 | Code để đâu? | Repo Bắp (`gwt-discord-bot`), **tách theo tính năng** như `shopee/` |

Vì sao **không gộp vào Bắp**: Bắp nghe ~18 kênh, trả lời cả người mới, đọc wiki và Shopee. Để sổ quỹ (tiền, tên người
nhận tiền) và chấm công (giờ làm từng người) chung một phiên thì một câu hỏi khéo ở kênh khác cũng moi được. Phiên riêng chỉ
nghe 4 kênh, chỉ có lệnh của 2 tính năng này. Bắp hiện cũng KHÔNG có quyền đọc `sổ-thu-chị-hiền` và `sổ-chị-trang`
(đo 2026-10-12: HTTP 403) — giữ nguyên.

## 3. Phạm vi

**Trong:** đọc tức thì + ghi sổ của 4 kênh — `chấm-công-in-out`, `sổ-thu-chị-hiền`, `sổ-chi-chị-hiền`, `sổ-chị-trang`; việc
định kỳ đi kèm (DM báo cáo quỹ 20:30; 00:30 điền ngày nghỉ, tổng hợp, đồng bộ Supabase, nhắc); nhặt tin bị lỡ; chế độ nháp
để chuyển đổi.

**Ngoài (làm sau, mỗi việc một đợt):** nút "chạy ngay" trên Portal (xem §10); thay `service_role` bằng vai DB riêng; bot kho
hàng; gộp danh tính bot; Bắp trả lời câu hỏi về sổ/chấm công.

## 4. Kiến trúc

### 4.0 Dùng nguyên sổ và thư mục có sẵn — KHÔNG tạo mới (Dũng nhắc 2026-10-12)
Bot mới chỉ thay **ai đọc tin và lúc nào chạy**; nơi ghi giữ y nguyên, truy về đúng nguồn gốc:
- **Sổ quỹ:** đúng 2 file Sheet / 3 tab đang dùng (ID trong `channels.json` → `_books`: Quỹ chị Trang `Sổ quỹ`; Quỹ chị
  Hiền `Sổ tiền mặt` + `Sổ tạm ứng`), đúng 13 cột hiện có (STT · Ngày · Diễn giải · Người · Hóa đơn · Thu · Chi · Tồn quỹ ·
  Đã hoàn ứng · Ngày hoàn · Link chứng từ · Link hóa đơn · Ghi chú), tab `_state` (chống ghi trùng) và `_rep` (đã nhắc) có sẵn.
  Không ghi đè công thức STT / Tồn quỹ, không đụng cột người nhập tay (Đã hoàn ứng, Ngày hoàn, Link hóa đơn) — y như `books.mjs` hiện tại.
- **Ảnh chứng từ:** đúng cây thư mục Drive đang dùng (folder gốc theo quỹ; Hiền: Tạm ứng|Tiền mặt / Thu|Chi / YYYY-MM /
  YYYY-MM-DD; Trang: Thu|Chi / YYYY-MM / YYYY-MM-DD) — logic `drive.mjs` hiện tại.
- **Chấm công:** đúng file Sheet theo nhóm, tab theo người, folder ảnh theo người trong `members.json` hiện tại; bố cục
  khối tháng xếp ngang giữ nguyên.
- **Supabase:** đúng bảng `cashbook_entry`, `cham_cong`, `cham_cong_nguoi`.
- Không chép lệnh dựng sổ (`setup-books.mjs`, `setup-drive`, `migrate-legacy`…) sang bot mới. Danh sách kênh/sổ/người vẫn
  đọc từ `channels.json` và `members.json` (chép nguyên, không sửa nội dung).

```
Discord (4 kênh) ── plugin Discord (Gateway, tức thì) ──▶ phiên Claude "Admin" (tmux admin, launchd watchdog)
                                                           │  chỉ có Read (xem ảnh) + lệnh MCP `admin`
                                                           ▼
                                        admin/mcp.mjs (router) ──▶ so-quy/  ──▶ Google Sheet + Drive + Supabase
                                                                  └▶ cham-cong/ ─▶ Google Sheet + Drive + Supabase
launchd (đúng giờ, KHÔNG qua Claude) ──▶ so-quy/bao-cao.mjs 20:30 · cham-cong/dinh-ky.mjs 00:30
```

- **Danh tính:** tài khoản Discord **GWT Admin Bot** (`1526543573841870848`) đang dùng — người dùng không thấy đổi. Token
  trong thư mục Discord RIÊNG `~/.claude/channels/discord-admin/` (`DISCORD_STATE_DIR`), tách hẳn của Bắp
  (`~/.claude/channels/discord`) và NP (`discord-np`).
- **Phiên Claude** chạy như Bắp/NP: tmux `admin`, launchd watchdog dựng lại khi chết; `--tools Read` (chỉ để xem ảnh trong
  inbox), `--settings admin/bot-settings.json` allow đúng các lệnh `mcp__admin__*`; deny Bash/Edit/Write/WebFetch/Agent….
- **Google:** tài khoản `ai@gwt.vn` (cùng 3 bot cũ) — Sheets + Drive. **Supabase:** tạm `service_role` như bây giờ
  (đổi vai riêng ở đợt sau, §3).

### 4.1 Thư mục — tách theo tính năng (giống `shopee/`)

```
admin/
  mcp.mjs              router: TINH_NANG = { 'so-quy', 'cham-cong', 'tin-lo' } — chỉ nạp, không có logic
  tinh-nang.test.mjs   test hợp đồng (§9)
  chung/               hạ tầng dùng chung: discord.mjs (REST đọc tin/ảnh/react/reply/DM) · google.mjs (auth) ·
                       supabase.mjs (REST) · kenh.mjs (kênh nào thuộc tính năng nào)
  so-quy/              TÍNH NĂNG SỔ QUỸ
    lenh.mjs           dangKy: kiem_tin_quy · ghi_khoan · sua_khoan · gan_chung_tu · doc_so
    so.mjs             ghi vào sổ CÓ SẴN (§4.0) — chép từ books.mjs: buildFundRow, commit, _state, _rep
    luat.mjs           bộ đọc luật cũ (từ scanner.mjs) — CHỈ làm tham chiếu
    drive.mjs          lưu ảnh vào cây thư mục CÓ SẴN (§4.0) — chép từ drive.mjs
    bao-cao.mjs        DM báo cáo cuối ngày (launchd 20:30)
    dong-bo.mjs        Sheet → Supabase `cashbook_entry` (sau mỗi lần ghi + launchd)
    huong-dan.md       lời dặn Claude cho riêng tính năng này
    *.test.mjs
  cham-cong/           TÍNH NĂNG CHẤM CÔNG
    lenh.mjs           dangKy: kiem_tin_cham_cong · ghi_cham_cong · doc_cham_cong
    so.mjs             ghi vào sheet chấm công CÓ SẴN (§4.0) — chép từ chamcong.mjs (upsert, khối tháng)
    luat.mjs           parseRecords + chamHoNhieuNguoi (từ chamcong.mjs) — tham chiếu + rào chấm hộ
    dinh-ky.mjs        00:30: fill-absent · sort · totals · sync-supabase · nhac (launchd)
    members.json       người ↔ userId ↔ nhóm/tab/folder ảnh (chép từ bots/cham-cong)
    huong-dan.md
    *.test.mjs
  tin-lo/              nhặt tin bị lỡ khi phiên tắt: tin_chua_xu_ly (đọc tin sau mốc của từng kênh, bỏ tin đã ✅/đã ghi)
  bot/                 thư mục làm việc của phiên: CLAUDE.md (vai trò chung + @../so-quy/huong-dan.md
                       @../cham-cong/huong-dan.md) · bot-settings.json · hooks/
```

Lời dặn Claude cũng tách theo tính năng: `bot/CLAUDE.md` chỉ giữ phần chung (vai trò, an toàn, cách trả lời) và **nạp** hướng
dẫn của từng tính năng bằng cú pháp `@file` của Claude Code. Tính năng mới = thư mục mới có `lenh.mjs` (dangKy) + `huong-dan.md`
+ test, thêm 1 dòng vào `TINH_NANG` — test hợp đồng đỏ nếu thiếu.

Code cũ ở GWT-Admin-Portal được **chép sang và cắt gọn** (không import chéo repo); phần luật cũ giữ nguyên test của nó.

## 5. Luồng xử lý một tin

1. Tin tới → plugin đưa vào phiên. Tin trò chuyện (không dính tiền / không phải chấm công) → **im lặng**.
2. Claude gọi lệnh kiểm của tính năng theo kênh (`kiem_tin_quy` / `kiem_tin_cham_cong`). Lệnh **tự đọc lại tin gốc từ
   Discord** (không tin lời Claude khai): người gửi, giờ gửi, nội dung, ảnh (đường dẫn file trong inbox để Claude xem), kênh →
   sổ nào; kèm **kết quả bộ luật cũ** (tham chiếu) và đã ghi chưa.
3. Claude đọc chữ + ảnh, đối chiếu với **chuẩn nội dung** của tính năng (§6):
   - **Hiểu chắc, đủ ý** → gọi lệnh ghi với các giá trị đã chốt.
   - **Thiếu ý / hiểu được 2 cách / số chỉ đọc được trên ảnh** → **trả lời ngay dưới tin**, nói đúng chỗ cần sửa
     (vd "Khoản này chi từ Sổ tiền mặt hay Sổ tạm ứng ạ?"). Không ghi. Người gửi sửa tin hoặc **Trả lời** câu hỏi → xử lý lại.
4. Lệnh ghi chạy rào (§7) → ghi Sheet, lưu ảnh Drive, đồng bộ Supabase → **thả ✅ sau khi ghi xong**. Giá trị Claude chốt
   khác bộ luật cũ → lệnh trả `tham_chieu` và lệnh thêm `Bot đọc: …` vào **cột Ghi chú có sẵn** của dòng đó để người quản lý soát.
5. Lệnh từ chối (`ok:false`) → Claude đọc `ly_do`, hỏi người gửi đúng chỗ thiếu; **không gọi lại với giá trị đoán**.

**Sửa tin đã ghi** (sửa trong 7 ngày, hoặc "sửa lại 735k" bằng Trả lời): `sua_khoan` / `ghi_cham_cong` cập nhật dòng cũ
theo mã tin — không tạo dòng mới. **Không có lệnh xoá**: nhờ người quản lý xoá trên Sheet.

**Khởi động / sau khi phiên chết:** prompt "Quét bù" → `tin_chua_xu_ly` → xử lý từng tin như trên.

## 6. Chuẩn nội dung (Claude đối chiếu — "hiểu chắc thì ghi")

### 6.1 Sổ quỹ — đủ 5 ý
1. **Thu hay chi** — kênh Hiền: theo kênh (sổ-thu / sổ-chi); kênh Trang: theo lời trong tin (thu/chi, nhận/trả…).
2. **Số tiền** — "50k" = 50.000đ, "1tr2" = 1.200.000đ; đơn giá × số lượng → tổng thực chi; số CHỈ có trên ảnh → hỏi xác nhận.
3. **Ảnh** chứng từ đính trong tin.
4. **Hoá đơn** — nhắc hoá đơn/HĐ/VAT → Có; không nhắc → Không (không hỏi).
5. **Quỹ** (chỉ kênh Hiền) — tạm ứng / có hoá đơn → `Sổ tạm ứng`; tiền mặt / không hoá đơn / không khai → `Sổ tiền mặt`;
   khai **cả hai** → hỏi lại. Kênh Trang luôn `Sổ quỹ`.

**Người thanh toán** (`_payers`, hiện chị Hiền) **Trả lời kèm ảnh** vào một khoản → `gan_chung_tu`: ảnh vào folder của giao
dịch GỐC, không tạo dòng mới.

### 6.2 Chấm công — đủ 3 ý
1. **Vào hay ra** (check in / check out / vào ca / tan ca…).
2. **Ngày** — không ghi thì là ngày gửi tin; ngày quá khứ = chấm bù (ghi đúng ngày đó); ngày tương lai → hỏi lại.
3. **Giờ** — quy ước 24h như hiện tại (9h = 9:00, 18h = 18:00; KHÔNG tự cộng 12). Giờ gây nhầm (vd "6:18" lúc tối) → hỏi.
Tin nhiều dòng → nhiều bản ghi. Ảnh minh chứng → lưu Drive; thiếu ảnh vẫn ghi giờ, ghi chú "Thiếu ảnh …" như hiện tại.

## 7. Rào cứng trong code (Claude không vượt được)

**Chung:** lệnh tự đọc tin gốc; chỉ nhận kênh trong `chung/kenh.mjs`; một tin ghi **một lần** (theo mã tin trong `_state` /
cột mã tin — chạy lại không ghi đôi); ảnh do lệnh tự lấy từ tin gốc (Claude không đưa link vào được); không có lệnh xoá.

**Sổ quỹ:** kênh → file/tab cố định (`channels.json`); quỹ/tab chỉ trong danh sách của kênh; số tiền nguyên dương (không tự đặt
trần — luật hiện tại không có); `gan_chung_tu` chỉ khi tác giả tin Trả lời ∈ `_payers` và tin được Trả lời
là khoản đã ghi.

**Chấm công:** chỉ ghi cho **chính người gửi** (userId tác giả, đọc từ Discord) và người đó phải có trong `members.json`;
`chamHoNhieuNguoi` (tin chấm cho ≥ 2 người) → từ chối như hiện tại; ngày tương lai → từ chối; loại chỉ `in`/`out`; giờ 00:00–23:59.

## 8. Việc định kỳ (launchd, chỉ code — không qua Claude)

| Giờ (VN) | Việc | Thay cho |
|---|---|---|
| 20:30 | `so-quy/bao-cao.mjs`: DM báo cáo quỹ cuối ngày tới `REPORT_RECIPIENTS` | cron GitHub 20:30 (phần báo cáo) |
| 00:30 | `cham-cong/dinh-ky.mjs`: điền ngày nghỉ T2–T6, sắp, tổng, đồng bộ Supabase, nhắc thiếu | cron GitHub 00:30 |
| mỗi giờ | `so-quy/dong-bo.mjs` (lưới an toàn: Sheet → `cashbook_entry` cho dòng người quản lý sửa tay) | `mirror.mjs` chạy tay |

Lỗi → ĐÚNG 1 dòng ⚠️ qua DM tới anh Dũng (không im lặng; không đăng kênh chung vì có số liệu quỹ). Đợt quét 11:00/15:00 cũ **bỏ** — tin đã xử lý tức thì.

## 9. Kiểm thử

- **Test đơn vị** từng tính năng với Discord/Sheet/Drive/Supabase giả (khuôn `NP-Bot-Chi-Phi/test-*` và
  `shopee/thu-duyet.mjs`): mọi rào ở §7 có test tái hiện; luật cũ giữ nguyên bộ test (parser 171 ca, chấm công).
- **Test hợp đồng** `admin/tinh-nang.test.mjs`: mỗi tính năng có `dangKy` + test + `huong-dan.md` được nạp trong
  `bot/CLAUDE.md`; mọi lệnh MCP có trong `bot-settings.json` (không thừa, không thiếu); tên lệnh / tên trường không trùng khác kiểu.
- **Chạy thật chỉ đọc** trước khi bật: `kiem_tin_*` trên tin thật của 4 kênh (thư mục tạm, như đợt Shopee).

## 10. Chuyển đổi an toàn

1. **Chế độ nháp (1–2 ngày):** phiên Admin chạy với `CHE_DO=nhap` — lệnh ghi **không ghi, không react, không trả lời ở
   kênh thật**, mà gửi "sẽ ghi: … / sẽ hỏi: …" qua **DM tới anh Dũng** (có số tiền → không đăng kênh chung). Bot cũ trên GitHub vẫn chạy bình thường → so hai bên.
2. **Bật thật:** cùng một lúc — đổi `CHE_DO=that` + tắt `schedule` trong `bots-so-tien.yml` và `bots-cham-cong.yml`
   (giữ `workflow_dispatch` 2 tuần làm dự phòng chạy tay). Không bao giờ để cả hai cùng ghi.
3. **Lùi lại:** dừng phiên Admin (tmux kill + gỡ launchd) và bật lại `schedule` GitHub — ~2 phút; dữ liệu không mất vì cả
   hai ghi cùng Sheet/`_state`.
4. **Portal:** các nút "chạy ngay" (Chấm công, Sổ tiền, 2 picker chứng từ DNTT) vẫn gọi GitHub trong 2 tuần dự phòng — dữ
   liệu đã tức thì nên nút chỉ còn tác dụng "quét bù". Đợt sau: Edge Function trả trạng thái từ Supabase thay GitHub, rồi xoá
   `bots/` khỏi Admin-Portal (chỉ để lại 1 dòng trỏ sang repo này).

## 11. Cần Dũng làm

1. Dán vào Mac mini bằng `read -rs`: token **GWT Admin Bot** → `~/.claude/channels/discord-admin/.env`; Google token
   `ai@gwt.vn` (Sheets + Drive ghi) và `SUPABASE_SERVICE_ROLE_KEY`, `REPORT_RECIPIENTS` → `~/Bots/.secrets/admin.env` (600).
   GitHub chỉ cho ghi secret, không đọc lại được.
2. Kiểm Google OAuth consent đang **Production/Internal** (đang "Testing" thì token hết hạn 7 ngày — rủi ro có sẵn của 3 bot cũ).
3. Duyệt kết quả chế độ nháp trước khi bật thật.

## 12. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Claude hiểu sai số tiền / quỹ | Chuẩn §6 + rào §7; số chỉ có trên ảnh → hỏi xác nhận; `Bot đọc:` vào cột Ghi chú khi khác luật cũ; chế độ nháp so với bot cũ |
| Mac mini mất điện / mạng | watchdog dựng lại phiên; `tin_chua_xu_ly` nhặt tin lỡ; launchd chạy bù việc định kỳ khi máy thức dậy |
| Hạn mức gói Claude dùng chung (Bắp, NP, trợ lý ERP, Admin) | Tin trò chuyện im lặng sớm; theo dõi tuần đầu; vượt thì cân nhắc Haiku cho phiên Admin |
| Lời dặn tách file (`@file`) không được nạp | Test hợp đồng kiểm có dòng nạp; chạy thật hỏi phiên "nêu chuẩn sổ quỹ" trước khi bật |
| `service_role` trên máy có phiên Claude nhận tin Discord | Phiên không có Bash/Read ngoài inbox; bí mật ở `~/Bots/.secrets` (deny Read); đợt sau đổi vai riêng |
