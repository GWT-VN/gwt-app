# Quy cách sổ quỹ + chấm công (bot hiện hành, kiểm kê 2026-10-12)

Nguồn: code tại `GWT-Admin-Portal/bots/` (đã `git pull`, 2026-10-12). Đường dẫn viết tắt: `xd/` = `bots/xet-duyet-chi-phi/`,
`cc/` = `bots/cham-cong/`, `wf/` = `.github/workflows/`, `fn/` = `supabase/functions/`, thiết kế bot mới:
`gwt-discord-bot/docs/superpowers/specs/2026-10-12-bot-admin-so-quy-cham-cong-design.md`.
ID sheet/folder: **không chép** — nằm trong `xd/channels.json` (`_books`) và `cc/members.json` (`roots`, `stateSheetId`).

> Tài liệu cũ lệch code ở nhiều chỗ (code là nguồn sự thật): `xd/HANDOFF.md:23` (cây Drive cũ có cấp ngày),
> `cc/README.md` + `cc/HANDOFF.md` (23:30, báo cáo vào kênh, 12 người, intern 7 cột), `cc/SKILL.md:28` (luật **+12 giờ
> checkout** đã BỎ), `xd/SKILL.md` (vision thế hệ 1 — LEGACY). Đừng chép mấy file này vào `huong-dan.md` của bot mới.

---

## 1. SỔ QUỸ

### 1.1 Kênh → sổ (channels.json)
- 3 kênh, khoá là channelId; chỉ khoá toàn số + có `route` mới là kênh (`xd/scanner.mjs:157`). Kênh không có trong file = bỏ qua.
- `sổ-thu-chị-hiền`: `book=hien, loai=thu, splitQuy` → hướng **Thu theo kênh**, tab theo lời khai (`xd/CLAUDE.md:43`).
- `sổ-chi-chị-hiền`: `book=hien, loai=chi, splitQuy` → **Chi theo kênh**, tab theo lời khai (`xd/CLAUDE.md:44`).
- `sổ-chị-trang`: `book=trang, loaiTuTienTo, quyTienMatTuChu` → hướng theo tiền tố `thu`/`chi` ĐẦU tin; KHÔNG ghi gì → tab `Quỹ tiền mặt` (tab 2, quỹ tiền mặt công ty); ghi rõ `quỹ chị Trang` (`SAYS_QUY_CHI_TRANG`, có dấu hoặc không dấu) → tab `Quỹ chị Trang` (tab 1, có lịch sử — tiền chị tự ứng, công ty phải hoàn); có cả `tiền mặt` lẫn `quỹ chị Trang` → ⚠️ khai mâu thuẫn (`quyTrang`). `có hóa đơn` chỉ điền cột, `tạm ứng` không chọn quỹ. **Chốt 2026-10-23 (chị Trang qua Dũng, sau 4 lần đổi trong 2 ngày — bản cuối: mặc định tiền mặt, ghi rõ "quỹ chị Trang"): tab cũ "Sổ quỹ" đổi tên "Quỹ chị Trang", tab "Sổ tạm ứng" (tạo 22/10, trống) đổi tên "Quỹ tiền mặt". Đừng lấy lại bản 22/10.** Thiếu `tabs.tamung` (lùi config) → luôn `Sổ quỹ`. Lý do (chị Trang qua Dũng, 2026-10-22): quỹ GWT tiền mặt thiếu thì chị chi tiền cá nhân, công ty phải hoàn — sổ tạm ứng là khoản công ty nợ chị.
- `_books`: `trang {label "Quỹ chị Trang", tabs.default "Quỹ chị Trang", tabs.tienmat "Quỹ tiền mặt"}` (khoá `default` giữ nguyên — Portal/mirror/báo cáo phụ thuộc), `hien {label "Quỹ chị Hiền", tabs.tienmat "Sổ tiền mặt", tabs.tamung "Sổ tạm ứng"}` + sheetId/folderId mỗi book.
- `_persons` (userId→"Chị Hiền"/"Chị Trang"), `_payers` (mặc định chỉ chị Hiền; `xd/scanner.mjs:151`), `guildId`.

### 1.2 Quy cách nhắn tin (người gõ phải làm gì)
- **Ảnh + số tiền CÙNG 1 tin**, ảnh **đính trực tiếp** (`m.attachments`); ảnh của tin forward KHÔNG tính; gửi tách 2 tin KHÔNG gộp (`xd/CLAUDE.md:151-170`, `xd/scanner.mjs:166,508,595`).
  - **Đổi 2026-10-21 (Dũng):** tin gửi liền của cùng người, cùng kênh (≤ 5 phút giữa hai tin, không ai chen) có đúng 1 tin chữ + các tin chỉ ảnh → gộp thành MỘT khoản, ảnh lấy cả cụm, ✅ mọi tin (`gomCum` trong `admin/bo-may/xet-duyet-chi-phi/scanner.mjs`). Cụm còn dở (< 5 phút) thì chờ; cụm có ≥ 2 tin chữ thì xét từng tin như cũ. Ca gốc: anh Bình 21/10 gửi 2 ảnh + 1 ảnh + "Mua bảo ôn 110k" thành 3 tin.
- Số tiền phải có dấu hiệu tiền: đuôi `đ/₫/vnđ/vnd/đồng`, hậu tố `k/nghìn/ngàn/tr/triệu/m/tỷ` (không dính chữ Việt), hoặc dấu chấm ngăn nghìn `350.000`. Dấu cách KHÔNG ngăn nghìn. Số trơn `350000` = không phải tiền (`xd/scanner.mjs:266-310`, `xd/HUONG-DAN-NHAN-TIN.md:46-52`).
  - `1tr5`/`1.5tr`/`2tr500`, `2m`=2.000.000, `1 tỷ`; ưu tiên số có đuôi đ rồi số lớn nhất (`xd/scanner.mjs:269-283,305`).
- **1 tin = 1 khoản.** ≥2 mức tiền khác nhau → ⚠️ không ghi, TRỪ khi có đúng 1 cụm `tổng|tổng cộng|tất cả <số>` → lấy số đó, các số kia ở lại Diễn giải. Bot KHÔNG tự cộng, KHÔNG tự chọn (`xd/scanner.mjs:596-604`, `xd/CLAUDE.md:179`).
- Tin chỉ có số, không diễn giải → ⚠️ "thiếu nội dung" (`xd/scanner.mjs:614-615`).
- Kênh Trang: `thu`/`chi` ở ĐẦU tin, `:` tùy chọn; `(?![a-zà-ỹ])` chặn `chiều/thuê/thua` (`xd/scanner.mjs:528-533`). Kênh Hiền chỉ ăn tiền tố khi có `:` hoặc ngay sau là số — để `Chi phí điện 200k` giữ chữ "Chi" trong Diễn giải (`xd/CLAUDE.md:174-177`, test `TIENTO-*`).
- Kênh Trang thiếu tiền tố: có chuỗi ≥4 chữ số / có ảnh trực tiếp / có `$` → ⚠️; không số không ảnh → im (tin hướng dẫn của chị Trang) (`xd/scanner.mjs:562-565`).
- **Quỹ (chỉ kênh Hiền, `detectQuy`)**: `tạm ứng` hoặc Hóa đơn="Có" → `Sổ tạm ứng`; `tiền mặt` hoặc (nhắc HĐ + "Không") → `Sổ tiền mặt`; không khai → `Sổ tiền mặt`; khai cả hai lớp → ⚠️ "khai mâu thuẫn" (`xd/scanner.mjs:465-477,643-647`).
  - Chỉ hiểu chữ CÓ DẤU; chỉ đúng cụm `tạm ứng` (`hoàn ứng`/`cấp quỹ`/`ứng trước` KHÔNG tính); **cấm `TM`** (coi như không khai) (`xd/CLAUDE.md:57-66`). Từ khoá quỹ gõ không dấu: `tam ung` bộ máy đã đọc (regex `t[aạ]m\s*[uứ]ng`); `tien mat`/`tiền mat` KHÔNG chọn quỹ (rơi về `Sổ tiền mặt` mặc định, ✅) nhưng đi cùng hóa đơn "Có" thì ⚠️ "khai mâu thuẫn" (Dũng chốt 2026-10-13); dạng rơi dấu khác (`tạm ưng`…) → `Sổ tiền mặt`, Claude đè `quy` theo `admin/so-quy/huong-dan.md`.
  - Kênh **thu** + "có hóa đơn" → `Sổ tạm ứng` (giữ nguyên, rủi ro ngủ) (`xd/HANDOFF.md:63`).
- **Quỹ kênh Trang (`quyTienMatTuChu`, 2026-10-23)**: mặc định `Quỹ tiền mặt`, ghi rõ `quỹ chị Trang` → `Quỹ chị Trang`, có thêm `tiền mặt` → ⚠️; hóa đơn/`tạm ứng` không chọn quỹ. Cột I: mọi dòng chi `Quỹ chị Trang` → `Chưa`. Mirror: `trang/so_quy` ← Quỹ chị Trang (nối tiếp lịch sử), `trang/tien_mat` ← Quỹ tiền mặt. Drive: Quỹ chị Trang giữ đường cũ (không cấp quỹ), Quỹ tiền mặt → `01. Sổ tiền mặt/…`. Bộ máy tự quyết hết: `khaiQuy` kênh Trang luôn true, `route` chặn mọi lời đè `quy` của Claude.
- **Hóa đơn (`detectHoaDon`, 3 trạng thái)**: không nhắc `hóa đơn/hoá đơn/hđ` → "Không"; phủ định trong ≤3 chữ trước (`không/ko/k/kh/chẳng/chưa/…`) → "Không"; `có` + 0–2 động từ trong danh sách ĐÓNG `xuất·lấy·nhận·kèm·đính·đủ` → "Có"; mọi dạng khác → **"mơ hồ" → ⚠️ hỏi lại, mọi tab** (`xd/scanner.mjs:389-453,639-640`). Mơ hồ TRẦN không phủ quyết "Có"; mơ hồ TREO (`về·sau·chưa·chờ·…·xin·gửi`) thì phủ quyết (`xd/CLAUDE.md:81-94`). Không bắt `hd` trần, không bắt `VAT`.
  - Gõ không dấu / rơi dấu đọc y như có dấu ở cả 3 trạng thái (`co hoa don` → "Có" → `Sổ tạm ứng`; `khong hoa don` → "Không"; `hoa don` trơn → mơ hồ; từ phủ định/động từ/treo cũng thế). Danh sách chữ chọn THEO CHỖ NHẮC: nhắc có dấu (`hóa đơn`/`hđ`) → danh sách chặt như cũ, nên tin gõ lẫn `co hóa đơn` → mơ hồ; nhắc không dấu → danh sách rơi dấu (chỉ RƠI, không ĐỔI dấu: `cô`/`chùa` ≠ `có`/`chưa`; va chạm chấp nhận: `sua chua co hoa don` → "Không"). `hoa don` phải đứng đầu chữ và không trước `giản`, `hd` trần vẫn không bắt — Dũng chốt 2026-10-13 (`admin/bo-may/xet-duyet-chi-phi/scanner.mjs`, test `admin/so-quy/hoa-don.test.mjs`).
- **Ngày** = ngày nhắn tin, TRỪ khi ĐẦU tin có ngày + dấu hiệu cố ý (chữ "ngày" / có năm / `:`·`-`·`.` sau ngày): `Ngày 6/8: chi …`; thiếu năm → năm của tin, ra tương lai thì lùi 1 năm; ngày gõ SAU tiền tố (`chi 1/2 thùng`) chỉ gỡ khỏi Diễn giải, không dùng (`xd/scanner.mjs:509-536,482-489`).
  - ⚠️ Ngày "tin nhắn" lấy `String(m.timestamp).slice(0,10)` = **ngày UTC** (`xd/scanner.mjs:188`) → tin gửi 00:00–06:59 giờ VN ghi ngày hôm trước. Quirk hiện hành, nên quyết sửa có chủ đích.
- **Ghi chú có chủ đích → im hẳn**: mở đầu `note`/`ghi chú`/`ghi chu`, hoặc cụm `(không|ko|kg|khỏi|đừng|miễn) (phải|cần)? ghi (vào|lên)? sổ` ở bất kỳ đâu — kể cả khi có tiền; chặn TRƯỚC luật ảnh (`xd/scanner.mjs:502-505`).
- **Đô la**: `$20`·`$19.99`·`$1,000`·`20$`·`20 usd`·`usd 20` (phẩy = nghìn); chỉ khi không có số VND; ghi dòng MEMO Thu/Chi TRỐNG, Ghi chú `"<số> (chưa quy VND)"`, vẫn ✅; ≥2 số $ cần 1 `tổng`; `$1.000` bị đọc thành 1.000đ (giới hạn đã biết) (`xd/scanner.mjs:320-340,567-582`, `xd/CLAUDE.md:178`).
- Làm sạch chữ: bỏ mention/kênh/emoji/URL (`xd/scanner.mjs:493`); phần sau `|` = NCC — **bị bỏ khỏi dòng sổ** (route chỉ dùng `noiDung`; `xd/scanner.mjs:363,625`); ngoặc `()` → cột Ghi chú nối `; `, trừ khi ngoặc là toàn bộ mô tả (`xd/scanner.mjs:359-374`); dọn dấu nối mồ côi + chữ "tổng" cụt cuối câu (`xd/scanner.mjs:351-357`).
- Bỏ qua: tin của bot, **tin ghim** (coi là nội quy), tin rỗng (`xd/scanner.mjs:228,235,168`).
- **Sửa tin**: chỉ có tác dụng với tin CHƯA vào sổ (⚠️/📷) trong cửa sổ 7 ngày theo giờ TẠO tin; tin đã ✅ nằm trong `_state` → sửa không đổi gì sổ (`xd/scanner.mjs:62-66,230`). Gửi lại tin mới = 2 dòng.
- **Số tiền từ ảnh** (Dũng chốt 2026-10-14): tin bộ máy báo `không thấy số tiền` mà có ảnh đính trực tiếp → Bắp (phiên từng tin) xem ảnh; THẤY RÕ một tổng tiền trên hoá đơn/chứng từ thì ghi, chỉ thay số tiền (mọi thứ khác vẫn đọc từ chữ), Ghi chú nối `Bắp đọc từ ảnh: <số>đ`; không chắc → nhắc như cũ. Số trên ảnh trùng dòng đã có → GIỮ `nghi trùng` như đường gõ số (⚠️ + lời nhắc chuẩn, không ✅, 0 dòng), `_rep` lý do kèm thẻ ` · từ ảnh: <số>`; tác giả trả lời `khác` → ghi bằng số ảnh (controller fix round 3, thay "đóng tin" của fix round 1). Lượt quét định kỳ không đọc ảnh (`admin/so-quy/mot-tin.mjs`, `parseEntry` tham số `soTienAnh`).
- **Bắp đọc tin không theo cú pháp — chỉ kênh Trang** (Dũng chốt 2026-11-27; ca thật: chị Hiền nhờ chị Trang thanh toán hộ 3tr hải quan — không ảnh, có STK → 📷; 800k token — có ảnh, thiếu `chi` đầu tin → ⚠️ rồi ⌛). Bộ máy báo `thieu_anh` / `cho` / `nhac` "kênh Trang…" → Bắp đọc ngữ cảnh, gọi `ghi_tin_quy` với `doc {loai, so_tien, noi_dung, de_nghi_thanh_toan?}`. Bộ máy chỉ rào: tin gốc (không reply, trong 7 ngày), số tiền phải CÓ trong chữ (số có dấu hiệu tiền; STK/SĐT không lọt), không ngày ghi bù đầu tin; quỹ, hoá đơn, chặn trùng vẫn do bộ máy đọc trên chữ gốc. **Đề nghị thanh toán** (người khác nhờ chị Trang chi/thanh toán hộ) ghi dù CHƯA có ảnh, không chờ ảnh gửi liền, Ghi chú `Đề nghị thanh toán — chưa có chứng từ; Bắp đọc: …`, ✅ + trả lời MỘT lần nhắc bổ sung chứng từ thủ công (tin vào `_state` nên không nhắc lại). Không phải đề nghị thanh toán mà không ảnh → vẫn 📷. Lượt quét định kỳ (không có Bắp) không đi đường này (`bapDoc`, `kiemDoc` trong `admin/so-quy/mot-tin.mjs`).
- **Chặn ghi trùng** (Dũng chốt 2026-10-14; luật theo TIN GỬI LẠI — controller fix round 2, cả lượt quét lẫn từng tin): cùng sổ (mọi tab của file) + cùng Người + số tiền + thu/chi, và (a) tin TỪNG bị giữ (có `_rep`): dòng có Ngày từ ngày tin tới +7 ngày, không xét diễn giải; (b) tin mới: cùng Ngày + diễn giải BẰNG nhau (bỏ dấu/hoa/cách) → không ghi, ⚠️ `nghi trùng: đã có dòng <ngày> · <diễn giải> · <số>đ`. Tác giả trả lời đúng chữ `khác` (không ảnh, gửi SAU lời nhắc nghi trùng) → ghi, trả lời cũng ✅ + vào `_state`; ⌛ của tin nghi trùng nói "coi là TRÙNG — không ghi thêm" (không mời gửi lại); khoản $ không kiểm (`chanTrung`, `xacNhanKhac`, `taoChanTrungLuot` trong `xd/scanner.mjs`). Số trơn ≥ 4 chữ số trong chữ (kể cả nhóm `500,000` / `500 000`) phải bằng số Bắp đọc từ ảnh; tin đang giữ `nghi trùng` chưa sửa từ lần nhắc và VẪN còn dòng trùng → lượt quét để yên (không nhắc lại 20:30, chỉ `khác` và ⌛); hết dòng trùng (bị xoá/sửa) → luồng thường, tin giữ từ ảnh ghi bằng số ảnh; ⌛ "coi là TRÙNG" chỉ khi lúc hết hạn còn trùng (fix round 4); Bắp xem ảnh rồi vẫn nhắc → `_rep` lý do kèm ` · đã xét ảnh` (chỉ xét ảnh một lần).
- **Reply không bao giờ là khoản** (`xd/REPLY-CHUNG-TU.md:10-27`):
  - Reply của `_payers` + có ảnh + tin gốc còn → **đính chứng từ** vào folder giao dịch GỐC (định vị theo msgId gốc; ảnh đặt tên theo id REPLY), commit `rows:[]` (chỉ `_state`), ✅ lên reply, dọn ⚠️/rep cũ; tin gốc chưa route được → chờ, không đánh dấu (`xd/scanner.mjs:818-846`).
  - Reply khác "trông như khoản" (có tiền/ảnh/tiền tố) → ⚠️ + rep "Reply này KHÔNG vào sổ… gửi một TIN NHẮN MỚI"; còn lại im (`xd/scanner.mjs:680-687,705-707`). Forward (`message_reference.type===1`) không phải reply (`xd/scanner.mjs:170`).

### 1.3 Quy cách ghi sổ
- 4 tab (Trang 2, Hiền 2) cùng schema 13 cột: `STT·Ngày·Diễn giải·Người·Hóa đơn·Thu·Chi·Tồn quỹ·Đã hoàn ứng·Ngày hoàn·Link chứng từ·Link hóa đơn·Ghi chú` (`xd/CLAUDE.md:26`).
- Dòng bot dựng (`xd/books.mjs:94-104`): A `=ROW()-1` · B `DD/MM/YYYY` · C Diễn giải · D Người · E Hóa đơn (dòng Thu = `—`) · F/G số (một trong hai; $ memo để trống cả hai) · H công thức Tồn `=SUM($F$2:INDEX($F:$F,ROW()))-SUM($G$2:INDEX($G:$G,ROW()))` · I Đã hoàn ứng **bot điền mặc định**: Chi+HĐ "Có" → `Chưa`, còn lại `—`; riêng `Sổ tạm ứng` chị Trang: MỌI dòng Chi → `Chưa` (cả tab là tiền công ty nợ chị), Thu → `—` · J "" · K link folder giao dịch · L "" · M Ghi chú.
- **Dấu ngăn tham số công thức theo locale của sheet** (`;` khi vi_VN): placeholder `\u001F` thay ở `commit()` sau khi hỏi `properties.locale` (`xd/books.mjs:57-84,172`). Sai dấu → `#ERROR!`.
- Ghi `values.append` `range "<tab>!A1"`, `USER_ENTERED`, `OVERWRITE` → ngày thành **số serial** hiển thị dd/mm/yyyy (`xd/books.mjs:173-177`, `xd/HANDOFF.md:54`).
- Người = `_persons[authorId]` hoặc `global_name || username` (không phải nickname server) (`xd/scanner.mjs:620,189`).
- Người làm tay: Thu nạp quỹ nội bộ, Đã hoàn ứng (tick), Ngày hoàn, Link hóa đơn; dòng "Số dư đầu kỳ" ở dòng 2 (`xd/CLAUDE.md:241-243,261`).
- **`_state`** (mỗi FILE, không theo tab): append đủ 4 ô `A:D` = `[ISO ts, "", "", msgId]`, `RAW`; dedup đọc `D2:D` (`xd/books.mjs:111-115,185-193`). Ghi cả msgId reply chứng từ. KHÔNG ghi cho tin ⚠️/📷/⌛.
- **`_rep`** (mỗi file): append đủ 3 ô `A:C` = `msgId · repMsgId (tin rep của bot) · reason`; nhiều dòng/msgId, dòng CUỐI thắng; không ghi công thức (`xd/books.mjs:117-162`).
- Commit gom theo `book|tab`; ✅ chỉ sau commit của đúng khoá thành công; commit hỏng → không ✅, lượt sau làm lại (`xd/scanner.mjs:800-807,907-934`). Drive lỗi → vẫn ghi sổ, link trống (`xd/scanner.mjs:796`).
- Sửa chữa tay (CLI): `--requet` chấm lại 1 tin, KHÔNG xoá dòng, KHÔNG gỡ `_state`; `--xoadong` / `--suadong` đối chiếu số tiền+ngày trước khi xoá/sửa, sửa chỉ ô C và M (`xd/scanner.mjs:966-1103`, `xd/books.mjs:205-258`).

### 1.4 Ảnh / Drive
- Cây (`xd/drive.mjs:130-177`, `xd/CLAUDE.md:121-147`) — **KHÔNG có cấp ngày**:
  - Hiền: `<folder Hiền>/<01. Sổ tiền mặt | 02. Sổ tạm ứng>/<YYYY.MM>/<01. Thu | 02. Chi>/<NN>. <diễn giải ≤60>/<6 số cuối msgId>_<NN>.<ext>`
  - Trang: `<folder Trang>/<YYYY.MM>/<01. Thu | 02. Chi>/<NN>. <diễn giải ≤60>/…` (Sổ quỹ — KHÔNG chèn cấp `01. …`, giữ cây cũ)
  - Trang tạm ứng: `<folder Trang>/02. Sổ tạm ứng/<YYYY.MM>/<01. Thu | 02. Chi>/…`
- `NN` 2 chữ số = số folder con hiện có + 1 (đếm riêng trong mỗi Thu/Chi của mỗi tháng) — không phải STT sổ.
- **Danh tính folder giao dịch = `appProperties.msgId`** (tra theo msgId, không theo tên) → chạy lại không nhân đôi (`xd/drive.mjs:107-127`). Ảnh trùng tên trong folder → bỏ qua.
- `cleanName`: thay `\ / : * ? " < > |` bằng `-`, cắt 60 cho tên folder giao dịch (`xd/drive.mjs:39-42`).
- Ảnh: tối đa 10/tin (trước 2026-12-25: 5), ≤4,5MB, chỉ jpeg/png/gif/webp (**heic bị bỏ**), lấy cả ảnh trong tin forward để LƯU (dù forward không tính là "có ảnh") (`xd/scanner.mjs:71,91,105,163,247-262`).
- Cột K (Link chứng từ) = `https://drive.google.com/drive/folders/<id folder giao dịch>`. Folder chỉ tạo khi có ảnh.

### 1.5 React / reply
> **Đổi 2026-12-25 (Dũng chốt):** tin CHƯA ghi được → bot im hẳn: không ⚠️/📷/⌛, không rep, không nhắc lại 20:30, không ghi `_rep`. Lượt quét chỉ gỡ ⚠️ + xoá
> lời nhắc của các tin từng bị nhắc theo luật cũ. Khoản là thật → người dùng trả lời tin đó kèm tag bot → bot đăng câu hỏi xác nhận (`hoi_ghi_quy`) → người tag,
> chị Hiền (`_payers`) hoặc chủ kênh trả lời `xác nhận` → ghi đúng số trên câu hỏi, Ghi chú `Xác nhận bởi <tên>`; `bỏ` → thôi; nhắn khác → Bắp đọc hiểu: đồng ý thì ghi, sửa thì hỏi lại. Chưa hiểu thì Bắp tự hỏi bằng lời của mình (`loi_nhan`), không dùng câu mẫu. Câu hỏi chờ
> 7 ngày, lưu ở `~/.claude/channels/discord-admin/so-quy-cho.json`. Tin đủ luật vẫn tự ghi như cũ. **Bỏ khoản ghi nhầm:** tag bot báo bỏ → câu hỏi nêu đúng dòng (`hoi_bo_quy`) → người gửi khoản, chị Hiền, chủ kênh hoặc
> anh Dũng xác nhận → xoá dòng (`xoaDongSo`, đối chiếu nội dung), gỡ ✅, nhật ký `so-quy-cho-da-bo.json`. `_state` giữ nguyên nên không tự ghi lại; tag lại tin thì ghi lại được.
> Dòng đã hoàn ứng và dòng đầu sổ không xoá qua bot. Ảnh trên Drive giữ nguyên. Các dòng về ⚠️/📷/⌛/rep dưới đây (và ở mục khác) là luật CŨ của sổ quỹ.
- ✅ đã ghi · ⚠️ chưa ghi (kèm rep) · 📷 có tiền nhưng thiếu ảnh (KHÔNG rep, không `_state`; gỡ ❌ đời cũ, gỡ ⚠️+xoá rep nếu từng ⚠️) · ⌛ quá hạn sửa · không dấu = chat (`xd/CLAUDE.md:277-280`, `xd/scanner.mjs:868-881`).
- Rep: `<@tác giả> ⚠️ **Khoản này CHƯA vào sổ.**\n<hướng dẫn theo lý do>\nSửa thẳng tin này trong vòng 7 ngày là bot tự ghi sổ, không cần gửi lại.` — 7 mẫu hướng dẫn theo tiền tố lý do (`xd/scanner.mjs:701-728`); `allowed_mentions: users` (`xd/scanner.mjs:131`).
- Rep **một lần cho mỗi lý do**; lý do đổi → xoá rep cũ, rep mới (`nenRep`, `xd/scanner.mjs:696-699,944-962`).
- Lý do `nghi trùng` (Dũng 2026-10-14) có mẫu riêng, KHÔNG có câu "Sửa thẳng tin này…": nêu dòng đã có, dạy trả lời `khác` (là khoản khác) hoặc thêm `không ghi sổ` (gửi lại cùng khoản → nhánh im lặng gỡ ⚠️ + xoá lời nhắc).
- Sửa đúng → ghi sổ, gỡ ⚠️, **xoá tin rep** (chỉ id lấy từ `_rep!B`, không đoán) (`xd/scanner.mjs:923-933`).
- **Nhắc lại 1 lần/ngày ở lượt 20:30**: tin ⚠️ cùng lý do → xoá rep cũ, gửi lại ở đáy kênh (ping) (`xd/scanner.mjs:945-948`).
- **Hết hạn** (quá 7 ngày, trong dải ân hạn thêm 7 ngày): gỡ ⚠️, dán ⌛, đổi rep sang mẫu "đã quá hạn sửa… gửi TIN MỚI", reason `quá hạn sửa`; không `_state` (`xd/scanner.mjs:76-81,883-903,710-712`).
- Tin nay im mà trước từng ⚠️ → dọn ⚠️ + xoá rep (`staleClears`, `xd/scanner.mjs:848-860`).
- Reaction retry 429 theo `retry_after` tối đa 5 lần (`xd/scanner.mjs:113-123`).

### 1.6 Supabase mirror
- Full-refresh theo `(fund, book)`: DELETE rồi INSERT (không giao dịch) (`xd/mirror.mjs:28-43`, `xd/sb.mjs:8-21`). Khoá: `trang/so_quy`, `hien/tien_mat`, `hien/tam_ung`, `trang/tam_ung` (`xd/mirror.mjs`). Nguồn `trang/tam_ung` tuỳ chọn: tab chưa có / đọc lỗi → bỏ qua nguồn đó (summary `bỏ qua: …`), giữ bản chiếu cũ, không ném.
- Đọc `A2:M` UNFORMATTED + date FORMATTED_STRING; map: `seq=A, entry_date=B (dd/mm/yyyy→ISO), description, person, has_invoice, amount_in, amount_out, balance, refunded, refund_date, voucher_url, invoice_url, note, sheet_row`; `—` → null; dòng rỗng bỏ (`xd/mirror-map.mjs:20-43`).
- Chạy: cuối MỌI lượt scanner thật (cả 11:00/15:00) + sau `--xoadong/--suadong` + workflow tay `bots-so-quy-mirror.yml` (`xd/scanner.mjs:1116-1119,1075,1099`).

### 1.7 DM báo cáo (bản GitHub Actions cũ — từ 2026-11-17 bản Mac mini đăng thẻ vào kênh từng sổ, xem RUNBOOK)
- Gửi khi scanner chạy KHÔNG `--no-report` = lượt cron 20:30 (`wf/bots-so-tien.yml:47-51`); người nhận = secret `REPORT_RECIPIENTS` (phẩy) — thiếu thì report `die` nhưng job vẫn xanh (`xd/report.mjs:29,44`).
- Ngày báo cáo: giờ máy (TZ VN) < 06:00 → hôm trước; `--date=` thắng (`xd/books.mjs:48-54`).
- Nội dung (`xd/report.mjs:63-111`): `📋 **SỔ QUỸ TIỀN MẶT GWT — dd/mm/yyyy**`; 4 khối "Quỹ chị Trang" / "Tiền mặt — chị Trang" / "Tiền mặt — chị Hiền" / "Tạm ứng — chị Hiền": Hôm nay Thu/Chi · Tồn quỹ (= ΣF−ΣG tự cộng, không đọc cột H) · "CÓ HĐ chưa hoàn ứng" (E="Có" và I≠"Đã hoàn", cộng cột Chi + đếm) — riêng "Tạm ứng — chị Trang" dòng là "Chưa hoàn ứng" = MỌI dòng Chi có I≠"Đã hoàn"; `bao_cao_quy` và tổng kết tuần dùng cùng 4 nguồn; dòng nhắc tick "Đã hoàn ứng"; 2 link sheet. Mỗi người 1 DM.

### 1.8 Lịch / cờ
- Cron 11:00 · 15:00 (`--no-report`) · 20:30 VN; luôn `--days=7`; chuỗi cron lặp 2 chỗ (`wf/bots-so-tien.yml:9-12,47-51`). Concurrency `bots-so-tien`.
- Cờ: `--days=7` (mặc định, = lời hứa 7 ngày), `--since`, `--all`, `--limit`, `--dry`, `--no-report`, `--requet`, `--xoadong`, `--suadong` (`xd/scanner.mjs:45-69`). Phân trang tối đa 20 trang/kênh (`xd/scanner.mjs:75`).

---

## 2. CHẤM CÔNG

### 2.1 Cú pháp tin (`parseLine`, `cc/chamcong.mjs:194-226`)
- 3 phần, không phụ thuộc thứ tự/dấu cách: **loại** (`check out|check-out|checkout|out` đứng riêng → checkout, xét TRƯỚC; `check in|in` → checkin), **ngày** `D/M[/YY|YYYY]` hoặc `D.M.YYYY` (BẮT BUỘC), **giờ** `H` + `:`/`h`/`g`/`;` + phút tùy chọn (`18h`=18:00, `8g30`).
- **Giờ tìm SAU KHI cắt token ngày** (sửa 2026-10-13): trước đó chữ số của ngày bị đọc thành giờ — `6/10: out 18h` → 10:00, `06/10/2026: out 18h` → 26:00 (ca thật anh Bình 06–07/10/2026); và giờ trơn trước ngày lấy phút từ ngày — `checkin 8h 06/10` → 8:06, `in 8h 11/10/2026` → 8:11 (nay 8:00).
- **24h đúng như gõ, KHÔNG +12** (`cc/chamcong.mjs:203-208`). Không kiểm 0–23/0–59.
- Năm thiếu → năm của tin; nếu ra tương lai >180 ngày → lùi 1 năm (giao thừa) (`cc/chamcong.mjs:188,211-212`).
- **Ngày tương lai** so với ngày gửi (giờ VN) → không ghi (`loi:"tuong-lai"`) (`cc/chamcong.mjs:214-217`). Ngày quá khứ = bù chấm, ghi đúng ngày gõ; `buLui` = số ngày lùi. **Bù > 7 ngày (`NGUONG_BU_LUI`) KHÔNG ghi dòng đó, hỏi lại trước** — trừ khi tin có chữ `bù`/`bu` (nguyên từ, không dấu được) hoặc chính tác giả TRẢ LỜI `bù` (không ngày/giờ) vào tin hay vào lời nhắc của nó (Dũng chốt 2026-10-13).
- Ngày tin theo **giờ VN** (`ngayVN`, `cc/chamcong.mjs:181-184`) — khác sổ quỹ (UTC).
- Tin nhiều dòng → nhiều bản ghi, gộp trùng `type|date|time`; mỗi dòng 1 loại (`cc/chamcong.mjs:254-266`).
- **Chấm hộ nhiều người** → không ghi: `\d+ kt`, `cả 2|ca hai|2 người|2 bạn`, hai tên riêng (≥3 ký tự, trừ `anh/minh/dung/nhu/thu/chi/ha/my`) đứng sát nhau (`cc/chamcong.mjs:231-251`).
- Chỉ người có `userId` trong `members.json` và `type ∈ {intern, official}`; người khác bỏ qua im (`cc/chamcong.mjs:897-898`).
- Lọc đầu vào: chỉ tin có ảnh hoặc chứa từ khoá in/out; lấy cả nội dung + ảnh của tin FORWARD; bỏ tin bot (`bots/lib/discord.mjs:77-92,133-156`).

### 2.2 Ghi sổ (`upsert`, `cc/chamcong.mjs:367-433`)
- Sheet theo nhóm `roots.<type>.sheetId`, tab = `member.tab` (= tên). Mỗi tháng 1 khối cột xếp NGANG, cách 1 cột: dòng 1 banner merge `Tháng N`, dòng 2 header, dữ liệu từ dòng 3 (`cc/chamcong.mjs:5-19`). Khối mới thêm bên phải, tự nới cột lưới (`ensureCols`, `:298-306`).
- Cột (`schemaFor`, `:70-81`): intern 8 = `Ngày làm việc · Giờ check-in · Giờ check-out · Số giờ làm · Chi tiết chấm · Link minh chứng · Note · Gửi ảnh trễ`; official 9 = thêm `Làm đủ giờ` sau Số giờ.
- Ngày ghi `RAW` text `DD/MM/YYYY`; giờ `USER_ENTERED` `H:MM`; Số giờ `=IF(OR(vào="",ra=""),"",(ra-vào)*24)`; Làm đủ giờ `≥9 → "Đủ"/"Không"` (`:118-125,343-354`). Định dạng màu/viền/số theo mẫu (`:128-143,318-330`).
- Nhiều lần chấm/ngày: vào giữ **sớm nhất**, ra giữ **muộn nhất**; "Chi tiết chấm" = `vào 8:00 · ra 12:00 · …` (bỏ trùng, sắp giờ) (`:84-102,338-340,417-420`).
- **Note** = `Thiếu ảnh check-out` khi chỉ có vào / `Thiếu ảnh check-in` khi chỉ có ra — nghĩa là **thiếu CHIỀU kia**, không phải thiếu ảnh (`noteFor`, `:332-336`); dòng nghỉ = `Nghỉ` (`:132`).
- **Gửi ảnh trễ**: từ 2026-10-13 bộ máy KHÔNG ghi cột này nữa (Dũng chốt: "ảnh trễ giữ nguyên xong không ghi vào nữa là được"). Dòng mới ghi ô rỗng; giá trị cũ (`⚠️ Trễ X.Xh`) giữ nguyên, sửa dòng cũ không đụng ô này. Cột và tiêu đề vẫn còn.
- Ngày mới ghi ngay dưới dòng dữ liệu cuối (đè dòng footer đầu; `totals` sau đó dựng lại) (`:427-432`).
- Link minh chứng = link folder NGÀY, định dạng hyperlink xanh gạch chân (`:356-363`).

### 2.3 Ảnh
- Cây: `<member.imageFolderId>/<MM-YYYY>/<DD/MM/YYYY>/<msgId nguồn>-<i>.<ext>` (folder ngày giữ dấu `/`) (`cc/chamcong.mjs:446-466`). Idempotent theo tên file.
- **Mượn ảnh gửi RỜI**: gom ảnh mọi tin của cùng người theo ngày VN gửi; bản ghi ngày D lấy ảnh các tin gửi ngày D, không có thì ảnh của chính tin (`:879-887,959`). Upload 1 lần/người/ngày/lượt. Thiếu ảnh → vẫn ghi giờ, Link trống, **không có note riêng**.

### 2.4 React / nhắc
- `run` chỉ **react**: ✅ ghi được · ⚠️ chấm hộ / ngày tương lai / bù xa chưa xác nhận / sai cú pháp (tin trộn: ghi dòng hợp lệ, ✅ + ⚠️); trả lời `bù` khớp → ghi tin gốc, ✅ cả hai; tin chỉ ảnh không chữ → im (đánh dấu đã xử lý) (`:908-947,970`).
- Tin SỬA trong 7 ngày gần nhất được quét lại → upsert (chỉ cộng thêm, không thay giờ cũ) → ✅; gỡ ⚠️ CHỈ khi không còn dòng bù xa bị giữ (còn thì ⚠️ ở lại) (`banGhiSuaLai`, `conGiu`). Bước quét lại này theo `--only`/`--month`/`--year` y như vòng chính (sửa 2026-10-13; trước đó backfill `--only` ghi lại cả tin sửa của người khác).
- Trả lời `bù` THUẦN (không ngày/giờ, không in/out, không ảnh; khác đi là tin thường) chỉ ✅ + đánh dấu SAU khi dòng của tin gốc đã ghi; gốc tìm qua trả lời thẳng → `_rep` (lời nhắc đã xoá) → đọc riêng theo id (ngoài lô 7 ngày); đọc hỏng → để nguyên, lượt sau thử lại. `nhac` chỉ coi là đã xác nhận khi tin trả lời đã được đánh dấu (fix round 1, 2026-10-13).
- `nhac` (00:30, cửa sổ 4 ngày, không nhắc ngày trước `MOC_BAT_DAU_NHAC=20260718`) reply dưới tin, 5 loại (`:1153-1293`):
  - SYNTAX (có từ in/out mà không đọc được, hoặc chấm hộ): `"<Tên> ơi, em chưa đọc được cú pháp chấm công. Gõ đủ **ngày · check in/out · giờ** giúp em nhé, ví dụ: \`25/6 - checkin - 8:12\`."` (`:1184`)
  - NGAY_SAI (tương lai), BU_XA (bù >7 ngày chưa xác nhận — KHÔNG ghi; câu: `…chấm cho ngày **<ngày>** (cách <n> ngày trước) nên em chưa ghi. Gõ nhầm thì sửa lại ngày trong tin; đúng là chấm bù thì trả lời "bù" vào tin này (hoặc thêm chữ "bù" vào tin) nhé.`; sửa ngày / thêm `bù` / trả lời `bù` → lượt sau ghi + xoá lời nhắc; 2026-10-13), IMG (có ảnh không cú pháp và ngày đó chưa có dòng), PARTIAL (sổ 1 chiều; bỏ qua thiếu RA của HÔM NAY; bỏ qua note chứa nghỉ/ốm/phép) — mẫu câu `:1216,1223,1231,1262`.
  - Lưu `_rep` của state sheet (`key · repMsgId · type · date · name`, ghi đè cả tab); key `msg|<id>` / `day|<uid>|<date>`; hết lỗi trong cửa sổ → **xoá tin nhắc**; còn lỗi cùng loại → im; lỗi ĐỔI loại (vd `ngay-sai` → `bu-xa`) → xoá lời cũ, đăng lời mới (như sổ quỹ) (`:797-813,1266-1291`).

### 2.5 Việc định kỳ 00:30 (`wf/bots-cham-cong.yml:32-44`)
`run → fill-absent → sort → totals → sync-supabase (continue-on-error) → nhac`. **Không có bước `report`** (lệnh `report` còn trong code, không lên lịch).
- **fill-absent**: ngày mục tiêu = hôm nay nếu chạy ≥20h, ngược lại hôm qua; thêm dòng `Nghỉ` cho mọi T2–T6 từ ngày 1 tới ngày mục tiêu chưa có dòng; T7/CN không; không đè dòng có sẵn; không biết ngày lễ (`:579-618`).
- **sort**: sắp dòng mỗi khối theo ngày tăng, viết lại công thức + link (`:672-706`).
- **totals**: 3 dòng footer cuối mỗi khối, nhãn ở cột Ngày, số ở cột Giờ vào: `Số ngày đi làm =COUNTA(vào)` · `Số ngày đi muộn =COUNTIF(vào,">"&TIME(9,0,0))` · `Số ngày nghỉ =COUNTIFS(vào,"",ra,"")` (`:726-762`). Bộ đọc dừng ở ô trống hoặc nhãn trong `FOOTER_LABELS` (kể cả nhãn cũ `Tổng tiền`) (`:134-138`).
- **sync-supabase**: tháng nay + tháng trước; `cham_cong` upsert `on_conflict=user_id,ngay` merge (`user_id, ten, loai, ngay, gio_vao HH:MM:00, gio_ra, so_gio, lam_du_gio, note`); `cham_cong_nguoi` **ignore-duplicates** (không đè tên/stt đã sửa trên Portal), `hop_dong` mặc định theo type; thiếu env → bỏ qua thoát 0 (`:1295-1390`, `cc/sb.mjs:25-29`).
- **State** (`stateSheetId`): `Sheet1!A1:B2` = `lastProcessedMessageId`/`lastRunAt` (con trỏ); `Sheet1!D` = msgId đã xử lý (append); `_rep` tab cho `nhac` (`:791-813`). Không con trỏ → 7 ngày gần nhất; `all` chỉ khi backfill (`bots/lib/discord.mjs:95-131`).
- **Backfill tay** `wf/bots-cham-cong-backfill.yml`: `run --no-state --all-history --quiet --month --year --only` → sort → totals → sync tháng đó; không fill-absent; không đụng con trỏ. Bước quét lại tin sửa (7 ngày) cũng chỉ chạm người trong `--only` và dòng của `--month`/`--year`.

---

## 3. PORTAL phụ thuộc (đổi là hỏng)
1. **Vị trí 13 cột**: `fn/_shared/soQuy.ts:16-23` đọc B/C/E/G/I/K theo chỉ số; `dong = 2 + i` là **số dòng THẬT** để ghi ngược.
2. **Portal GHI vào cột M (Ghi chú)**: `fn/dntt-email/index.ts:330-357` nối thêm mã phiếu `"; <mã>"` vào ô M của dòng đã lấy chứng từ, định vị theo **số dòng**. → Bot mới không được chèn/xoá/sắp lại dòng, và không được ghi đè cả ô M.
3. Tên tab cứng `Sổ quỹ`/`Sổ tiền mặt`/`Sổ tạm ứng` + env `SO_QUY_TRANG_SHEET_ID`/`SO_QUY_HIEN_SHEET_ID` (`fn/dntt-chung-tu/index.ts:46-47,75-78`); đọc `A2:M` FORMATTED → ngày phải HIỂN THỊ `dd/mm/yyyy` (`fn/_shared/soQuy.ts:80-90`).
4. Picker chỉ lấy dòng có số ở cột **Chi** (G) — dòng $ memo không hiện (`fn/_shared/soQuy.ts:54-55`). `folder_id` moi từ link K dạng `/folders/<id>` (`:70-73`) → link phải trỏ FOLDER giao dịch.
5. Folder giao dịch: Portal liệt kê mọi tệp (không lấy thư mục con) theo `createdTime`, copy sang folder phiếu đặt tên `tenAnhChungTu` = `ChungTu-NN-<diễn giải không dấu ≤40>.<đuôi>`; đuôi lấy từ tên tệp bot (`fn/_shared/soQuy.ts:107-139`, `fn/dntt-email/index.ts:284-303`). → Ảnh phải nằm trực tiếp trong folder giao dịch, tên có đuôi.
6. `cashbook_entry`: Portal lọc `fund`/`book` đúng 3 cặp (`src/components/sotien/sotien.js:10-12`), sắp theo `seq` (`SoTien.jsx:118-119`); các cột `has_invoice/refunded/voucher_url/note` hiển thị.
7. Nút Portal gọi GitHub: `chay-so-quy` → `bots-so-tien.yml` (màn Sổ tiền + **PickerChungTu.jsx:81, PickerSoQuyTep.jsx:128** quét trước khi chọn), `chay-cham-cong` → `bots-cham-cong.yml`, `chay-so-quy-dong-bo` → `bots-so-quy-mirror.yml` (nút "Đồng bộ" SoTien.jsx:160-171). Repo `GWT-VN/GWT-Admin-Portal`, `ref: main`.
8. Chấm công: Portal suy mã ô từ `cham_cong` — `note === 'Nghỉ'` (đúng chữ) ngày thường → `No`; có giờ → `X` (`src/lib/chamCongSuy.js:7-8`; port 1:1 ở `fn/cham-cong-xuat`). `cham_cong_o`, `cham_cong_note` là của Portal, bot không đụng. `user_id` = Discord userId.

---

