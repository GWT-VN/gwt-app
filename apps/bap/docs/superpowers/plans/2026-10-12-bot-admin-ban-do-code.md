# Bản đồ code: port sổ quỹ và chấm công sang `gwt-discord-bot/admin/`

Đo ngày 2026-10-12. GWT-Admin-Portal ở `60000e7`, gwt-discord-bot local ở `2c6a49f`, Mac mini ở `053e47c`.
NP-Bot-Chi-Phi trên Mac mini ở `87f5c2b`.
Viết tắt: `xd/` = `GWT-Admin-Portal/bots/xet-duyet-chi-phi/`, `cc/` = `bots/cham-cong/`, `lib/` = `bots/lib/`.
Không chép ID, token hay bí mật nào vào file này.

---

## 0. Bảy điểm rủi ro nhất cho kế hoạch

1. **Import `scanner.mjs` làm chết process MCP nếu thiếu token.**
   - `xd/scanner.mjs:39` đọc `TOKEN` lúc import, và `:99` gọi `die()` → `process.exit(1)`.
   - `:43` đóng băng header `H` ngay lúc import.
   - `:27` gọi `process.chdir(ROOT)` lúc import.
   - `:45-69` đọc `process.argv` lúc import, gồm `noReport`, `dry`, `days`, `all`, `limit`, `sinceISO`.
   - Hệ quả: MCP phải đặt `process.env.DISCORD_BOT_TOKEN` **trước** khi `await import()` bộ máy.
   - Mọi đường per-message phải truyền `noReport`, `dry` tường minh, không dựa vào biến module. Trong process MCP thì `noReport === false`, tức đúng hành vi "lượt 20:30".
2. **Đường dẫn cứng sẽ gãy khi đổi thư mục.**
   - `xd/scanner.mjs:1122` spawn `"xet-duyet-chi-phi/report.mjs"` với `cwd: ROOT`.
   - `logLine` ghi vào `ROOT/xet-duyet-chi-phi/logs` (`:94-95`, `report.mjs:38-39`).
   - `cc/chamcong.mjs:780` spawn `node lib/discord.mjs` theo đường dẫn **tương đối cwd**. `:461` tải ảnh vào `tmp/chamcong` cũng tương đối cwd.
   - `lib/google-auth.mjs:34,57` đọc `credentials.json` / `token.json` tương đối cwd.
   - 5 file tự `loadEnv()` từ `ROOT/.env`: scanner, books, drive, report, mirror. `chamcong.mjs` thì **không** nạp `.env`.
3. **Plugin Discord chỉ nghe `messageCreate`, không nghe sửa tin.**
   - Nguồn: plugin 0.0.4 `server.ts:821` trên Mac mini.
   - "Sửa tin ⚠️ → tự ghi, tự xoá lời nhắc" chỉ xảy ra ở lượt 20:30 (sổ quỹ) và 00:30 (chấm công). Không có gì "tức thì" cho tin sửa.
   - Lượt 20:30 còn **xoá lời nhắc Claude viết rồi đăng lại mẫu `repText`** (`xd/scanner.mjs:948-960`, nhánh `nhacLai`).
   - Nếu `_rep!C` không lưu **đúng chuỗi lý do của bộ máy** thì `nenRep` coi là "lý do đổi" và rep lại ngay.
4. **Chưa có khoá dùng chung giữa phiên MCP và job launchd.** Có ba chỗ đua:
   - `_rep` của chấm công: `saveReps` (`cc/chamcong.mjs:806-813`) **xoá cả tab rồi ghi lại** từ map đã nạp đầu lượt. Dòng `_rep` mà MCP thêm giữa lượt sẽ mất, lời nhắc đó mồ côi.
   - `sort`/`totals` viết lại cả khối tháng. `upsert` ghi đè dòng footer.
   - `mirror` là DELETE rồi INSERT, không có giao dịch.
   - NP có khuôn `lib/khoa.mjs voiKhoa` (lockfile) để chép theo.
5. **Không được để per-message dời con trỏ chấm công.**
   - `run` đọc `after=<con trỏ>` (`:873-876`).
   - Nếu MCP `setCursor` tới tin mới hơn mà tin cũ hơn chưa xử lý, lưới an toàn 00:30 bỏ sót tin đó.
   - Đề xuất: per-message chỉ `markProcessed`. Danh sách đã xử lý đủ để chặn trùng.
6. **Bí mật thiếu so với spec §11.**
   - `cc/sb.mjs:3` cần `SUPABASE_URL`. Thiếu thì `sync-supabase` "bỏ qua, thoát 0" (`:1383-1386`), tức **im lặng không đồng bộ**. Riêng `xd/sb.mjs:2` có URL mặc định.
   - `lib/google-auth.mjs` cần **cả** `GOOGLE_OAUTH_CREDENTIALS_JSON` (client id/secret) lẫn `GOOGLE_OAUTH_TOKEN_JSON`. Refresh token gắn với client đã cấp nó.
   - Spec chỉ ghi "Google token". GitHub secret thì không đọc lại được.
   - Phương án khác: khuôn NP `tuFileAuthorizedUser()` (`~/Bots/.secrets/np-google-token.json`, cùng tài khoản ai@gwt.vn). Phải kiểm scope Drive trước khi dùng chung.
7. **Lịch launchd của Bắp không có phút; NP đọc được token Admin.**
   - `mac/cai-launchd.sh:16-25` hàm `lich()` luôn đặt `Minute 0`, nên không đặt được 20:30 / 00:30. Phải mở rộng, ví dụ `lich:20:30`.
   - `bot-settings.json` của NP chỉ deny `channels/discord/**`, nên phiên NP **đọc được** `channels/discord-admin/.env`. Phải thêm deny bên NP.

---

## A. SỔ QUỸ (`xd/`)

### A.1 Từng symbol top-level của `scanner.mjs` (1127 dòng)

Ký hiệu I/O: **DR** = đọc Discord · **DW** = react/reply/delete Discord · **S** = Sheets · **G** = Drive · **SB** = Supabase · **FS** = file local.

| Dòng | Symbol | Chữ ký / ghi chú | Thuần? | Ai gọi |
|---|---|---|---|---|
| 25-27 | `DIR`, `ROOT`, `process.chdir(ROOT)` | ROOT = cha của DIR | tác dụng phụ lúc import | — |
| 29-37 | `loadEnv()` + gọi ngay | đọc `ROOT/.env`, không đè env có sẵn | FS | import |
| 39-43 | `TOKEN`, `_drive`, `driveOf()`, `API`, `H` | `H` đóng băng token | — | toàn file |
| 45-69 | `args`, `all`, `dry`, `requetIds`, `xoaDongArg`, `suaDongArg`, `noReport`, `days` (=7), `limit`, `sinceArg`, `sinceISO` | parse argv lúc import | — | buildWorklist, scanPhase, main |
| 71-91 | `MAX_IMG_BYTES` 4,5MB · `MAX_IMG_PER_MSG` 5 · `MAX_PAGES` 20 · `GRACE_DAYS` 7 · `EXPIRED_EMOJI` ⌛ · `EXPIRED_MARKER` "quá hạn sửa" · `BOQUA_EMOJI` 📷 · `LEGACY_BOQUA_EMOJI` ❌ · `THIEU_ANH` (chuỗi lý do) · `SUPPORTED_MIME` | hằng | — | — |
| 93-97 | `logLine(s)` | ghi `ROOT/xet-duyet-chi-phi/logs/scanner.log` và console | FS | mọi nơi |
| 98-99 | `die(m)`, `if(!TOKEN) die` | `process.exit(1)` **lúc import** | — | — |
| 101 | `vnd(n)` | | thuần | route, scanPhase |
| 104-106 | `isImg(a)`, `atts(m)` (gồm ảnh của snapshot forward), `content(m)` (chỉ snapshot **đầu**) | | thuần | dungItem |
| 108 | `sleep` | | — | reactFetch |
| 113-123 | `reactFetch(method, ch, msg, emoji)` | retry 429 ×5; 404 khi DELETE = thành công | DW | react, unreact |
| 124 | `react(ch, msg, emoji)` (không export) | PUT | DW | scanPhase, requetPhase |
| 128-135 | `export reply(ch, msg, text)` → id tin rep (429 → "") | `allowed_mentions: users` | DW | scanPhase |
| 136 | `unreact(...)` (không export) | | DW | |
| 140-143 | `export deleteMessage(ch, msg)` | 404/429 coi là ok | DW | |
| 146-151 | `CHANS`, `PERSONS`, `BOOKS`, `PAYERS` | đọc `DIR/channels.json` lúc import | FS | route, personName, buildWorklist |
| 157 | `laKenh(k, v)` | khoá toàn số và có `route` | thuần | buildWorklist, timTinTheoId |
| 162-193 | `dungItem(m, chanId, c, {expired, rep})` (**không export**) | dựng work item và `refItem`; **dòng 177 + 188 là chỗ ngày UTC** | thuần | buildWorklist, requetPhase, --suadong |
| 195-244 | `buildWorklist()` | tải `loadProcessed` + `loadRepped` mỗi book, phân trang kênh, lọc bot / sàn / `seen` / ghim, dựng item, sắp theo id | DR + S | scanPhase |
| 247-262 | `fetchImageBuffer(img)` | tải URL, xét mime và cỡ (heic bị loại) | mạng | scanPhase |
| 266-284 | `export parseMoney(str)` | | thuần | extractAmount |
| 291-310 | `MONEY_ANY`, `TOTAL_BEFORE`, `extractAmount(text)` | | thuần | parseEntry |
| 320-340 | `USD_ANY`, `parseUsd`, `export extractUsd(text)` | | thuần | parseEntry |
| 351-374 | `donDauThua`, `moTaTuText(raw)` → `{noiDung, ncc, ghiChu}` | | thuần | parseEntry |
| 389-412 | `NEG_WORD`, `HD_VERB`, `HD_MENTION_SRC`, `MENTIONS_HD`, `HD_TREO`, `tachChu` | | — | |
| 413-453 | `export detectHoaDon(text)` → `"Có" \| "Không" \| "mơ hồ"` | | thuần | parseEntry, detectQuy |
| 465-477 | `SAYS_TAM_UNG`, `SAYS_TIEN_MAT`, `export detectQuy(text)` → `{quy, conflict}` | **không trả "có khai hay không"** | thuần | route |
| 482-489 | `ngayTuTin(d, mo, yy, msgDate)` | dùng `new Date(msgDate)` theo giờ máy | thuần* | parseEntry |
| 492-617 | `export parseEntry(item)` → `{amount, loai, hoaDon, ngay, noiDung, ncc, ghiChu, usd?}` hoặc `{skip, silent, boQua?, reason}` | **item phân tích được dựng ở đây** | thuần | scanPhase, phanLoaiReply, requetPhase, test |
| 620 | `personName(item)` | đọc `PERSONS` | thuần | route |
| 623-657 | `export route(item, p, link="")` → `{book, quy, tab, loai, row, emoji, summary}` hoặc `{skip, reason}` | gọi `books.buildFundRow`, đọc `BOOKS` | thuần | scanPhase, requetPhase, test |
| 663-672 | `export laReplyDinhAnh(item, payers)` | | thuần | phanLoaiReply |
| 680-687 | `export phanLoaiReply(item, payers)` → `"dinh" \| "canhbao" \| "imlang"` | | thuần | scanPhase |
| 696-699 | `export nenRep({wasRepped, repReason, reason})` | | thuần | scanPhase (warns) |
| 701-728 | `REP_TAIL`, `export repText(authorId, reason)` | 7 mẫu theo **tiền tố lý do** + mẫu reply + mẫu hết hạn | thuần | scanPhase |
| 731-964 | `scanPhase()` | toàn bộ vòng quyết định và ghi (A.2) | DR, DW, S, G | main |
| 980-990 | `timTinTheoId(msgId)` | GET tin ở mọi kênh đã cấu hình | DR | requetPhase, --suadong |
| 992-1055 | `requetPhase(ids)` | chấm lại tin cụ thể và dọn dấu | DR, DW, S | main |
| 1058-1127 | main IIFE (có guard CLI) | `--xoadong` → `--suadong` → `--requet` → scanPhase → mirror → report | tất cả | CLI |

\* `ngayTuTin` đúng khi TZ máy là VN. Workflow ép `TZ=Asia/Ho_Chi_Minh`; Mac mini đang `+0700`.

**Các file khác**

`books.mjs`:
- Lúc import: `loadEnv` (dòng 13-21). `_sheets` cache client (24-25). `_sepCache` (73).
- Hàm thuần: `toISO`, `toDMY`, `reportDayDMY(now, dateArg)` (lùi về hôm trước nếu trước 06:00), `toThang`, `sepForLocale`, `localizeRows`, `buildFundRow` (94-104).
- Hàm có I/O (Sheets):
  - `argSepFor(sheetId)`
  - `loadProcessed(sheetId)`: Set, đọc `_state!D2:D` (111-115)
  - `loadRepped(sheetId)`: `Map<msgId, {repMsgId, reason}>`, dòng cuối thắng (130-146)
  - `markRepped(sheetId, [{msgId, repMsgId, reason}])`: append `_rep!A:C` RAW (148-162)
  - `commit({sheetId, tab, rows, msgIds})`: append `tab!A1` USER_ENTERED rồi append `_state!A:D` `[ts,"","",id]` (165-195)
  - `xoaDongSo`, `suaDongSo`
- Có guard CLI.

`drive.mjs`:
- Lúc import: `loadEnv`.
- `getDrive()`, `cleanName(name, max)`, `ensureFolder`, `ensurePath`, `uploadBuffer`.
- `ensureTxFolder(drive, parent, msgId, desc)` tra theo `appProperties.msgId` (107-127).
- `archiveTransaction(drive, rootId, {quy, loai, dmy, msgId, desc, buffers, anhMsgId})` → link folder giao dịch. Folder tháng lấy từ `dmy` (142-177).
- Còn `setupTree` legacy và CLI có guard.

`report.mjs`:
- **IIFE, không có guard.** Import tức là gửi DM thật.
- Lúc import gọi `chdir(ROOT)` và `loadEnv`. `die` nếu thiếu `DISCORD_BOT_TOKEN`, `REPORT_RECIPIENTS`, `_books.trang/hien` (43-45).
- `todayDMY = reportDayDMY(new Date(), --date)` (51).
- Ngày của dòng được đọc lại từ ô B của Sheet (88).

`mirror.mjs`:
- Lúc import: `loadEnv` và `SOURCES` từ `channels.json`.
- `export mirror()`: với mỗi nguồn trong 3 nguồn (trang/so_quy, hien/tien_mat, hien/tam_ung), đọc `A2:M` UNFORMATTED + date FORMATTED_STRING → `sbDeleteCashbook` rồi `sbInsertCashbook`. Có guard CLI.

`mirror-map.mjs`: các hàm thuần `toISODate`, `toNum`, `rowToEntry(row, {fund, book, sheetRow})`.

`sb.mjs`:
- `SB_URL` lấy từ env, có URL mặc định. `SB_KEY` đọc lúc import.
- `headers()` ném lỗi nếu thiếu key.
- `sbDeleteCashbook(fund, book)`, `sbInsertCashbook(rows)`.

### A.2 Luồng chính và đường quyết định từng tin

**CLI → lượt quét**
- Main (1058) chọn nhánh theo thứ tự `--xoadong` → `--suadong` → `--requet`. Mỗi nhánh chạy riêng rồi `return`.
- Còn lại: `scanPhase()` (1113) → `mirror()` nếu không `dry` (1116-1119) → `execFileSync(report.mjs)` nếu `!dry && !noReport` (1120-1124).

**`buildWorklist`** (195-244)
- Nạp **một lần mỗi lượt**: `seen[bk] = loadProcessed`, `repped[bk] = loadRepped` (198-200).
- `recordFloor` = now − `days`. `fetchFloor` = now − (`days` + `GRACE_DAYS`) (203-204).
- Với mỗi kênh `laKenh`: phân trang `before`, tối đa 20 trang.
- Lọc từng tin, theo thứ tự:
  1. bot (228)
  2. dưới `fetchFloor` (229)
  3. đã có trong `seen` → **đã xử lý** (230)
  4. gắn cờ `expired` (232)
  5. tin ghim → log rồi bỏ (235)
- Sau đó `dungItem` (null nếu tin rỗng). Sắp theo id tăng dần.

**`dungItem`** (162-193): `{id, channelId, channel, cfg, book, expired, hasDirectImg, wasRepped, repMsgId, repReason, date, authorId, author, content, images[], replyToId, refItem}`.
- `replyToId` chỉ đặt khi `message_reference.type !== 1` (forward không tính là reply).
- `refItem` lấy từ `m.referenced_message`.

**Quyết định mỗi tin** (`scanPhase` 750-810) — chỉ **gom vào danh sách**, chưa ghi gì:

| Thứ tự | Điều kiện | Kết quả → danh sách | Mã lý do / ghi chú |
|---|---|---|---|
| 1 | `item.expired` | nếu `wasRepped`: còn lỗi → `expiredWarns`, nay im → `staleClears`; còn lại im | ⌛ |
| 2 | `item.replyToId` | `phanLoaiReply`: `dinh` → `proofs` (**reply chứng từ**) · `canhbao` → `warns` · `imlang` → im (+`staleClears` nếu `wasRepped`) | reason `"reply không tính là khoản"` |
| 3 | `parseEntry(item).skip` | `boQua` → `xBoQua` (**📷**) · `silent` → im (+`staleClears` nếu `wasRepped`) · còn lại → `warns` | reason = `p.reason` |
| 4 | `route(item, p).skip` | `warns` | reason = `rt.reason` |
| 5 | còn lại = **ghi** | tải ảnh + `drive.archiveTransaction` (787-799; lỗi Drive thì vẫn ghi, link trống) → `route(item, p, link)` dựng lại dòng → `perBook["book\|tab"].{rows, msgIds, reactions}` | |

Tiền tố của mã lý do ⚠️ (khớp `repText`):
- Từ `parseEntry`:
  - `kênh Trang thiếu cả…`
  - `kênh Trang: có số $…`
  - `không thấy số tiền…`
  - `thấy N số tiền…`
  - `thấy N số $…`
  - `thiếu nội dung…`
- Từ `route`:
  - `kênh Trang: thiếu tiền tố…`
  - `hóa đơn khai chưa rõ…`
  - `khai mâu thuẫn…`
  - `chưa cấu hình…` (lỗi cấu hình, không rep)
- Reply: `reply không tính là khoản`.
- Đường im lặng:
  - opt-out `note` / `ghi chú` / `không ghi sổ` (502-505)
  - kênh Trang không số, không ảnh (565)
  - không có số tiền (584)

**Các pha ghi** (theo đúng thứ tự):
1. **`proofs`** (818-846):
   - `parseEntry` + `route` cho `refItem`. Tin gốc chưa route được → chờ.
   - `archiveTransaction(..., msgId: gốc, anhMsgId: reply)`.
   - `books.commit({rows: [], msgIds: [reply.id]})`.
   - Nếu `wasRepped`: gỡ ⚠️ và xoá rep.
   - Thả ✅ lên reply.
2. **`staleClears`** (853-860): gỡ ⚠️ và xoá rep `repMsgId`. Không đụng `_state` / `_rep`.
3. **`xBoQua`** (868-881): nếu `wasRepped` thì gỡ ⚠️ và xoá rep. Gỡ ❌. Thả 📷.
4. **`expiredWarns`** (887-903): gỡ ⚠️, thả ⌛. Nếu reason chưa phải `EXPIRED_MARKER`: xoá rep cũ, `reply(repText(EXPIRED_MARKER))`, rồi `markRepped`.
5. `if (dry) return` (905).
6. **commit `perBook`** (907-934): `books.commit`.
   - Lỗi → không ✅, lượt sau làm lại.
   - Thành công → với từng tin: nếu `wasRepped` thì gỡ ⚠️ và xoá rep, rồi thả ✅.
7. **`warns`** (935-963):
   - Thả ⚠️.
   - `!BOOKS[book]` → chỉ log.
   - `reasonChanged = nenRep(w)`.
   - `nhacLai = !reasonChanged && !noReport && wasRepped && repMsgId`.
   - Cả hai đều sai → im.
   - Ngược lại: xoá rep cũ, `reply(repText(authorId, reason))`, rồi `markRepped({msgId, repMsgId, reason})`.

**Trạng thái nạp một lần mỗi lượt.** Chế độ per-message phải nạp lại mỗi tin:
- `seen` (loadProcessed) và `repped` (loadRepped): mỗi book, trong `buildWorklist`.
- `PAYERS`, `PERSONS`, `BOOKS`, `CHANS`: lúc import, từ `channels.json`. Tĩnh, giữ được.
- `_sepCache` (theo sheet), `_sheets`, `_drive`: cache client, giữ được.

### A.3 Cách tách thành `duKien(msg, ctx)` (thuần) và `thucHien(plan)` (ghi)

**Đầu vào per-message**
- GET `/channels/{chat_id}/messages/{id}`. Payload có `referenced_message`, `pinned`, `attachments`, `message_snapshots`.
- `c = CHANS[chat_id]`, phải qua `laKenh`.
- `ctx = { seen: await loadProcessed(sheetId), repped: await loadRepped(sheetId), payers: PAYERS, noReport: true, now }`, nạp **lại mỗi tin**. Mỗi tin tốn 2 lần đọc Sheet.

**`duKien`** chép đúng thứ tự 228-237 rồi 755-785:
1. Bot / ghim → `im`.
2. `seen.has(id)` → `da_xu_ly`.
3. `dungItem(m, chat_id, c, {expired: false, rep: repped.get(id)})`. Tin mới không bao giờ hết hạn. Lệnh cũ `tin_chua_xu_ly` mới cần `expired`.
4. Nhánh reply → `phanLoaiReply`.
   - `dinh` → plan `reply_chung_tu`. Cần `parseEntry(refItem)` + `route` của tin gốc. Tin gốc skip → `im` (chờ).
5. `parseEntry` → `thieu_anh` / `im` (kèm cờ `donBaoSai = wasRepped`) / `nhac{reason}`.
6. `route` → `nhac{reason}` / `ghi{p, rt: {book, quy, tab, loai, summary}}`.

Plan nên trả kèm: `reason` gốc của bộ máy, `repText` mẫu, `nenRep`, và dòng dự kiến `rt.row`.

**`thucHien(plan)`** chép theo từng nhánh:
- `ghi`:
  - Nếu có ảnh: `fetchImageBuffer` → `archiveTransaction` (787-799) → `route(item, p, link)`.
  - `books.commit({sheetId, tab, rows: [row], msgIds: [id]})`.
  - Nếu `wasRepped`: gỡ ⚠️ và xoá `repMsgId`. Thả ✅ (918-933).
  - Tiếp theo `mirror()` (spec §6).
- `nhac`:
  - Thả ⚠️.
  - Xoá rep cũ nếu `wasRepped && repMsgId`.
  - `reply(<lời Claude>)`.
  - `markRepped({msgId, repMsgId, reason: <ĐÚNG chuỗi lý do của bộ máy>})` (950-960). Không thì lượt 20:30 thấy "lý do đổi".
- `thieu_anh`: chép 870-880 (gỡ ⚠️, xoá rep, gỡ ❌, thả 📷).
- `im` + `donBaoSai`: chép 855-859.
- `reply_chung_tu`: chép 825-845.

**Coupling ẩn phải gỡ**
- `react` / `unreact` không export (124, 136). Cần export, hoặc chuyển sang `chung/discord.mjs`.
- `dungItem` không export.
- `noReport` / `dry` là biến module, phải nhận qua tham số.
- `die()` và `chdir` lúc import.
- `logLine` ghi đường dẫn cứng.

**Nới không dấu** (`ghi_tin(…, quy | loai)`)
- `route` không có tham số đè quỹ (642-647 gọi `detectQuy(item.content)`). Cần thêm `route(item, p, link, {quy})`.
- Để biết "bản dự kiến báo không khai quỹ", cần hàm thuần mới. `detectQuy` hiện trả `quy: "tienmat"` cho cả "không khai" lẫn "khai tiền mặt". Thêm `khai: A || B`.
- Đè `loai` (kênh Trang) thì gán `p.loai` sau `parseEntry`. Chú ý `parseEntry` chỉ cắt tiền tố khi regex khớp (533). Đè loai thì toàn bộ chữ vẫn nằm trong Diễn giải.
- `Bot đọc: …` nối vào `p.ghiChu` bằng `; `.

### A.4 Các pha định kỳ: cờ và giờ

- **Không có kiểm giờ trong code.** Mọi pha (⌛ hết hạn, dọn báo sai, 📷, nhắc lại) chạy ở **mọi** lượt `scanPhase`.
- Chỉ `nhacLai` phụ thuộc `!noReport` (948).
- Report chạy khi `!dry && !noReport` (1120). Ngày báo cáo lấy từ giờ máy và lùi nếu trước 06:00 (`books.mjs:48-54`).
- Mirror chạy mọi lượt khi không `dry`.
- Hệ quả: job launchd 20:30 chỉ cần `node <bo-may>/scanner.mjs --days=7` (không `--no-report`), y như `wf/bots-so-tien.yml:47-48`. Cần:
  - `TZ=Asia/Ho_Chi_Minh` (máy đang +07)
  - env `DISCORD_BOT_TOKEN`, `REPORT_RECIPIENTS`, `GOOGLE_OAUTH_*`, `SUPABASE_SERVICE_ROLE_KEY`
  - sửa đường dẫn report ở 1122
- **Exit code luôn là 0** trừ `die` thiếu token. Report thiếu `REPORT_RECIPIENTS` thì chỉ log `✗ report lỗi`.
- Muốn "lỗi → 1 dòng DM anh Dũng" thì wrapper phải grep log tìm `✗` / `LỖI`, hoặc sửa bộ máy trả mã lỗi.

### A.5 Chỗ sinh NGÀY (lỗi UTC) và mọi chỗ dùng sau đó

- **Nguồn:**
  - `scanner.mjs:188` `date: String(m.timestamp).slice(0, 10)` (tin thường)
  - `:177` cùng cách cho `refItem` (reply chứng từ)
- **Cách sửa:** đổi 2 dòng thành ngày VN, ví dụ `Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'})` → `YYYY-MM-DD`. Có thể chép `ngayVN` của chấm công (`cc/chamcong.mjs:181-184`).
- **Chỗ dùng sau đó** (đều đi qua `p.ngay`):
  1. `parseEntry:513` `ngay = books.toDMY(item.date)` (mặc định), và `:519` `ngayTuTin(…, item.date)` (năm của tin, chặn tương lai).
  2. Sheet cột B: `route:651` → `books.buildFundRow` → `toDMY(ngay)` (`books.mjs:100`).
  3. Thư mục Drive `YYYY.MM`: `archiveTransaction(… dmy: p.ngay)` (`scanner:794`); reply chứng từ `dmy: gp.ngay` từ `refItem.date` (`:829`); `drive.mjs:144-149`.
  4. Mirror: đọc lại cột B → `entry_date` (`mirror-map.mjs:207`). Không tự tính ngày.
  5. Báo cáo: so cột B với `reportDayDMY` (`report.mjs:88`). Lỗi UTC làm khoản 00:00-06:59 rơi vào báo cáo của **hôm trước**, mà báo cáo đó đã gửi rồi.
  6. `--suadong` đối chiếu `expectDMY: p.ngay` với ô B (`:1095`). Sau khi sửa, các dòng cũ ghi buổi sáng sớm theo UTC sẽ **lệch ngày** và `suaDongSo` từ chối. Chấp nhận được, nhưng phải ghi rõ.
  7. Log `requetPhase:1025`.
- **Test hiện có không chạm chỗ này:** test truyền thẳng `date: "2026-07-15"`. Ca test mới (tin 06:30 VN ngày 12) phải export `dungItem` hoặc một helper `ngayTin(ts)`.

### A.6 Test

**`test-parser.mjs`**
- Chạy: `node xet-duyet-chi-phi/test-parser.mjs`. Script thuần với `process.exit(fails ? 1 : 0)`, không dùng `node:test`.
- In `pass/total`.
- **Tổng 220 ca**: CASES 29 · HD 54 · QUY 20 · ROUTE 18 · REP 5 · DAY 11 · TIENTO 4 · DATE 8 · REPLY 8 · IMLANG 31 · USD 9 · ANH 10 · NENREP 4 · ca rời 9.
- Import từ `./scanner.mjs`: `parseEntry, detectHoaDon, detectQuy, route, repText, laReplyDinhAnh, phanLoaiReply, nenRep`. Import từ `./books.mjs`: `reportDayDMY`.
- Import scanner nghĩa là phải có `DISCORD_BOT_TOKEN` (giá trị giả cũng được), nếu không `die`. Phải có `googleapis` trong node_modules (máy local hiện chưa có `bots/node_modules`).
- `route` đọc `_books` thật từ `channels.json` (không gọi mạng).
- **Không workflow nào chạy test này.**

**`mirror-map.test.mjs`**: `node --test`, 5 test, import `rowToEntry, toISODate, toNum`. Đã chạy và xanh 5/5.

**Tên export phải giữ nguyên:**
- scanner: 8 tên ở trên. Thêm `parseMoney`, `extractUsd`, `reply`, `deleteMessage` nếu chế độ per-message dùng tới.
- books: `reportDayDMY`, `buildFundRow`, `loadProcessed`, `loadRepped`, `markRepped`, `commit`, `toDMY`.
- mirror-map: 3 tên.
- drive: `archiveTransaction`, `getDrive`.
- mirror: `mirror`.

### A.7 `lib/discord.mjs` và `lib/google-auth.mjs`

**`lib/discord.mjs`**
- Là CLI, không phải module: top-level `switch` ở 229-245. Import nó là chạy nó.
- Env: `DISCORD_BOT_TOKEN`, `CHANNEL_ID || EXPENSE_CHANNEL_ID`. **Không nạp `.env`.**
- Các lệnh:
  - `fetch-new <after|none|all>`: none = 7 ngày, all = toàn bộ. Lọc bot. Gộp content của mọi snapshot. Lọc *có ảnh hoặc có từ in/out* (156).
  - `download`, `reply` (→ `{id}`), `react`, `unreact`, `delete`, `dm`, `send`.
- `IMAGE_TYPES` có heic.
- **Sổ quỹ không spawn nó.** Scanner tự gọi REST qua `fetch`.
- **Chấm công spawn nó** bằng `execFileSync("node", ["lib/discord.mjs", …], {env: {...process.env, CHANNEL_ID}})` (`cc:778-788`). Lời gọi đồng bộ, chặn event loop, đường dẫn tương đối cwd.
- Scanner chỉ spawn `report.mjs` (1122).

**`lib/google-auth.mjs`**
- Scope: `spreadsheets` + `drive`.
- `loadJson(envName, file)`: env (JSON hoặc base64) thắng; không có thì file **tương đối cwd**.
- `getAuthClient()` cần **cả** `GOOGLE_OAUTH_CREDENTIALS_JSON` (client) **và** `GOOGLE_OAUTH_TOKEN_JSON`.
- NP đã có bản thích nghi: thêm `tuFileAuthorizedUser()` đọc `~/Bots/.secrets/np-google-token.json` (dạng `authorized_user`, có sẵn `client_id/secret/refresh_token`).

**Trên Mac mini:**
- Cách gọn nhất: wrapper `set -a; source ~/Bots/.secrets/admin.env` (chứa `GOOGLE_OAUTH_CREDENTIALS_JSON`, `GOOGLE_OAUTH_TOKEN_JSON`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `REPORT_RECIPIENTS`, `ATTENDANCE_CHANNEL_ID`).
- `DISCORD_BOT_TOKEN` đọc từ `~/.claude/channels/discord-admin/.env`.
- MCP server tự parse cả 2 file rồi gán `process.env` **trước** `import()` bộ máy.

### A.8 `channels.json` và `.env`

- Các khoá: `_help`, `guildId` (chuỗi, bị `laKenh` loại), `_persons` (userId → tên), `_payers` (mảng 1 id), `_payers_help`, `_books`, và 3 khoá kênh toàn số.
- `_books.trang`: `{label, sheetId, folderId, tabs: {default: "Sổ quỹ"}}`.
- `_books.hien`: `{label, sheetId, folderId, tabs: {tienmat: "Sổ tiền mặt", tamung: "Sổ tạm ứng"}}`.
- Mỗi kênh có `{name, route: "fund", book, loai? / loaiTuTienTo?, splitQuy?}`:
  - kênh thu Hiền: `book=hien, loai=thu, splitQuy`
  - kênh chi Hiền: `book=hien, loai=chi, splitQuy`
  - kênh Trang: `book=trang, loaiTuTienTo`
- Nơi đọc:
  - scanner 146-151, 157 (`laKenh`), 628 (`BOOKS[c.book]`), 648 (`b.tabs[tabKey]`), 788 (`folderId`), 910 (`sheetId`, `label`)
  - report 30-31, 63-67, 108-109
  - mirror 151-156
- `.env`: mỗi file tự `loadEnv(ROOT/.env)`. Biến env có sẵn thắng. `bots/.gitignore` có `.env`, `tmp/`, `logs/`.

---

## B. CHẤM CÔNG (`cc/chamcong.mjs`, 1571 dòng)

### B.1 Symbol

**Lúc import**
- Import `googleapis`, `../lib/google-auth.mjs`, `./sb.mjs`.
- `CHANNEL_ID = process.env.ATTENDANCE_CHANNEL_ID` (48), đọc lúc import.
- **Không `loadEnv`, không `chdir`.**
- Biến module `let RATE` (146): bị gán lại trong mọi lệnh, thực tế không dùng.

**Hằng**
- `TAB = "Sheet1"`, `OFFICIAL_FULL_HOURS = 9`, `REPORT_CUTOFF_HOUR = 20`, `MOC_BAT_DAU_NHAC = 20260718`, `NGUONG_BU_LUI = 7`, `LATE_HOURS = 4`, `NGUONG_LUI_NAM = 180`.
- `COL`, `strideOf`.
- Các nhãn footer: `SUMMARY_*`, `FOOTER_LABELS`, `isFooter`.

**Hàm thuần**

| Dòng | Hàm |
|---|---|
| 70 | `export schemaFor(type)` |
| 84 | `export parseDetail` |
| 94 | `export addDetail` |
| 104 | `msgMs(id)` |
| 107 | `lateFlag(rec, postMs)` |
| 118 | `computedFormulas` |
| 181 | `ngayVN(ts)` |
| 185 | `mocNgay` |
| 194-226 | `export parseLine(content, msgTs)` |
| 231 | `boDau` |
| 235 | `tenRieng(cfg)` |
| 239-251 | `export chamHoNhieuNguoi(content, cfg)` |
| 254-266 | `export parseRecords(content, msgTs)` |
| 271-282 | `export dongNgayTuongLai(content, msgTs)` |
| 332 | `noteFor` |
| 338-340 | `toMin`, `earlier`, `later` |
| 670 | `dkey` |
| 1031 | `vnDateStr(ts)` |
| 1299-1324 | `parseDateVN`, `isoDate`, `toTimeOrNull`, `toNumOrNull`, `monthsToSync` |

**Hàm I/O — Sheets**
- 159 `retry`; các wrapper `vGet`, `vUpdate`, `vAppend`, `bUpdate`, `ssGet`, `dList`, `dCreate` (retry 429/403/5xx).
- 285 `export getSheets`, 286 `getDrive`, 288 `export getGid(sheets, sheetId, tab)`, 298 `ensureCols`.
- 343 `writeDataRow`, 356 `setEvidenceLink`.
- 367-433 `export upsert(sheets, sheetId, tab, gid, schema, rec, evidenceUrl)`: 3 nhánh tạo tháng / cập nhật / thêm dòng. Nhánh thêm dòng ghi đè footer.
- 672 `sortSheet(sheets, sheetId, tab, gid, schema)` và 726 `recomputeSummary(...)`: **đã là hàm cho một tab**, nhưng **không export**.
- 708 `sortAll()`, 764 `totalsAll()`: lặp qua `cfg.members`.
- 791-794 state: `getCursor`, `setCursor` (`Sheet1!A1:B2`), `getProcessed` (`Sheet1!D2:D`), `markProcessed` (append `D:D`, INSERT_ROWS).
- 798 `loadReps(sheets, stateId)` → `Map<key, {repMsgId, type, date, name}>` (`_rep!A2:E`).
- 806 `saveReps`: **clear cả tab rồi ghi lại**.
- 815 `readMemberDays`, 1326 `readMemberRowsForMonths`.

**Hàm I/O — Drive** (436-479): `cleanName`, `ensureFolder`, `dayFolderId`, `uploadEvidence(drive, folderId, date, msgId, atts)` (tải qua `discord("download")` vào `tmp/chamcong/`), `uploadLocal`.

**Hàm I/O — Discord** (778-788): `discord(cmd, …args)` là subprocess, `fail` nếu thiếu `CHANNEL_ID`. Các wrapper: `readChannel`, `react`, `unreact`, `reply`, `replyGetId`, `deleteMsg`. Tất cả nuốt lỗi.

**Lệnh (dispatcher ở 1545-1571)**

| Lệnh | Hàm (dòng) |
|---|---|
| `read` | `readChannel` |
| `parse` | `parseRecords` |
| `run` | `run` (858-1015) |
| `apply-batch` | `applyBatch` (483) |
| `sort` | `sortAll` |
| `totals` | `totalsAll` |
| `prep` | `prep` (512) |
| `prep-images` | `prepImages` (542) |
| `setup-drive` | `setupDrive` (630) |
| `migrate-legacy` | `migrateLegacy` (1518) |
| `fill-absent` | `fillAbsent` (579) |
| `rename-days` | `renameDays` |
| `relink` | `relink` |
| `set-cursor` | (inline) |
| `report` | `report` (1033) |
| `nhac` | `nhac` (1153-1293) |
| `sync-supabase` | `syncSupabase` (1354) |

`fail()` gọi `process.exit(1)`. `out()` in JSON ra stdout. Workflow không parse output đó.

### B.2 Luồng `run(args)` cho từng tin (858-1015)

**Nạp một lần mỗi lượt**
- `parseFlags`, `loadConfig()` (`members.json`), `byId` theo `userId` (864).
- `after = --all-history ? "all" : (getCursor || "none")` (873-875). `readChannel(after)` spawn `fetch-new` (876).
- `processed = getProcessed` (877).
- **Mượn ảnh** (880-887): `imgByKey["authorId|vnDateStr(ts)"]` gom ảnh của **mọi tin trong lô**, đặt tên `<msgId nguồn>-<i><ext>`.
- Cache: `evCache`, `gidCache`.

**Mỗi tin** (895-972):

| Bước | Dòng | Xử lý |
|---|---|---|
| 1 | 896 | `processed.has` → bỏ |
| 2 | 897-898 | không phải member intern/official → im, **không** đánh dấu đã xử lý |
| 3 | 903 | lọc `--only` |
| 4 | 904-905 | thiếu sheet/tab → bỏ |
| 5 | 908-915 | `chamHoNhieuNguoi` → ⚠️, `newly.push` (sẽ thành đã xử lý), "chấm hộ" |
| 6 | 917-918 | `parseRecords(content, timestamp)` (+ lọc tháng) |
| 7 | 923-924 | `dongNgayTuongLai` → ⚠️ (**cả khi có dòng hợp lệ khác**, nên tin mang cả ⚠️ lẫn ✅) |
| 8a | 928-933 | không có bản ghi, chỉ có ngày tương lai → đã xử lý |
| 8b | 935-936 | không có bản ghi vì khác tháng → bỏ, **không** đánh dấu |
| 8c | 937-941 | không có bản ghi, nội dung rỗng (chỉ ảnh) → đã xử lý, im |
| 8d | 942-947 | còn lại → ⚠️, đã xử lý, "sai cú pháp" |
| 9 | 950-963 | có bản ghi: `getGid` (cache), mỗi ngày duy nhất của bản ghi: `atts = imgByKey[author\|d] ?? m.attachments` → `uploadEvidence` (lỗi → link trống) |
| 10 | 964-969 | mỗi bản ghi: `rec.postMs = msgMs(id)` → `upsert` |
| 11 | 970-971 | ✅ và `newly.push` |

**Quét lại tin đã sửa** (979-1008)
- `readChannel("none")` (7 ngày), chỉ tin có `editedAt` trong 7 ngày.
- Bỏ tin chấm hộ. `upsert` với evidence `""`. Gỡ ⚠️, thả ✅.
- **Không** đánh dấu đã xử lý.

**Cuối lượt** (1010-1013): `markProcessed(newly)` rồi `setCursor(<id tin cuối của lô>)`.

**Điểm quan trọng: `run` không bao giờ reply.** Lời nhắc chỉ do `nhac` (00:30) làm:
- Khoá: `msg|<id>` cho SYNTAX / NGAY_SAI / BU_XA / IMG, và `day|<uid>|<date>` cho PARTIAL.
- `date = vnDateStr(m.timestamp)` (ngày gửi, không phải ngày gõ).
- Xoá lời nhắc khi khoá không còn trong `issues` **và** `s.date` nằm trong `recentDates` (4+1 ngày).
- Ghi `saveReps(active)`, ghi đè toàn bộ tab.

### B.3 Cách tách per-message (`duKien` / `thucHien`)

**`duKien(m, ctx)`**
- `ctx = {cfg, byId, processed: await getProcessed()}`. Đọc lại mỗi tin.
- Đầu vào: GET tin qua REST (thay cho `fetch-new`), rồi áp **đúng bộ lọc của `fetch-new`**:
  - bỏ bot
  - `content = messageContent` (gộp mọi snapshot)
  - chỉ ảnh `pickImageAttachments` (gồm heic)
  - tin không có ảnh **và** không có từ in/out → im (`lib/discord.mjs:133-156`)
- Rồi chạy bước 1-9 ở trên, ra một trong:
  - `da_xu_ly`
  - `im` (không phải member, hoặc chỉ ảnh)
  - `nhac{loai: syntax | ngay-sai, ...}` + ⚠️
  - `ghi{recs, member, schema, sheetId, evidenceSources}`, kèm `nhac{bu-xa}` nếu `buLui > 7` (khớp `nhac` 1220-1225)
- **Mượn ảnh:** phải tự tải các tin cùng người, gửi cùng ngày VN (cửa sổ ~1-2 ngày, REST), để dựng `imgByKey`. Lô cũ chỉ thấy tin sau con trỏ, nên kết quả vốn đã không tất định.

**`thucHien(plan)`**
1. `getGid`.
2. `uploadEvidence`. Lưu ý subprocess `discord download` và thư mục `tmp/` tương đối cwd. Nên thay bằng `fetch`.
3. `upsert` cho từng bản ghi.
4. `react ✅` (hoặc ⚠️).
5. `markProcessed(sheets, stateId, [id])`. **Không `setCursor`** (xem mục 0.5).
6. `sortSheet(sheets, sheetId, member.tab, gid, schemaFor(type))` rồi `recomputeSummary(...)` **cho riêng tab đó**. Chỉ cần export 2 hàm này; hàm `*All` chỉ là vòng lặp qua members.
7. Nếu `nhac`: `replyGetId` rồi thêm khoá `msg|<id>` vào `_rep`, giá trị `{repMsgId, type: "syntax" | "ngay-sai" | "bu-xa", date: vnDateStr(ts), name: member.name}`.
   - Có thể dùng append một dòng `A:E` vì `loadReps` lấy dòng cuối thắng.
   - Nhưng lượt 00:30 `saveReps` clear rồi ghi lại, nên **phải khoá**.

**Đồng bộ Portal**
- `syncSupabase` chỉ chạy lúc 00:30.
- Màn Chấm công của Portal đọc `cham_cong`. Sau khi nút "Chạy chấm công" thành no-op, Portal sẽ **trễ tới 00:30**; hôm nay bấm nút là thấy ngay.
- Gợi ý: sau `ghi`, đồng bộ riêng người đó bằng `readMemberRowsForMonths` + `upsertChamCong`.

**Coupling ẩn**
- `CHANNEL_ID` đọc lúc import.
- `discord()` là subprocess đồng bộ, tương đối cwd.
- `fail()` gọi `process.exit` ở `loadConfig` (155), `discord()` (779), `run` (863), `nhac` (1159). Trong MCP phải bọc hoặc sửa thành throw.
- `RATE` vô hại.
- Ngày "hôm nay" trong `nhac` / `fillAbsent` / `report` / `monthsToSync` dùng giờ máy, nên **cần TZ là VN**.

### B.4 `sb.mjs`, `members.json`, `test-ngay.mjs`

**`cc/sb.mjs`**
- `URL` / `KEY` đọc lúc import, **không có URL mặc định**.
- `upsertChamCong` merge theo `user_id,ngay`. `upsertNguoi` ignore-duplicates theo `user_id`.

**`members.json`**
- Các khoá: `_huongdan`, `rate {interns_per_hour, vat_divisor}`, `driveRootIntern`, `driveRootOfficial`, `roots {intern|official: {folderId, sheetId, imageRootId}}`, `stateSheetId`, `reportRecipients[2]`, `members[8]`.
- Mỗi member: `{userId, name, type, tab, imageFolderId, email, hop_dong, trang_thai, legacy}`.
- Hiện có 2 intern và 6 official.

**`test-ngay.mjs`**
- Chạy: `node cham-cong/test-ngay.mjs`. Script thuần, `process.exit(hong ? 1 : 0)`.
- **22 ca `ok()`.** Import `parseLine, parseRecords, dongNgayTuongLai`.
- Import chamcong nên cần `googleapis`. Không cần env (`CHANNEL_ID` chỉ kiểm khi gọi).

**Tên export phải giữ:** `parseLine`, `parseRecords`, `dongNgayTuongLai`, `chamHoNhieuNguoi`, `schemaFor`, `upsert`, `getGid`, `getSheets`, `parseDetail`, `addDetail`.

### B.5 Định kỳ 00:30 giữ CLI nguyên

- Chuỗi lệnh: `run` → `fill-absent` → `sort` → `totals` → `sync-supabase` (lỗi bỏ qua) → `nhac`.
- Chạy với `cwd` = thư mục chứa `lib/`. Env có `ATTENDANCE_CHANNEL_ID`, `DISCORD_BOT_TOKEN`, Google, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- `fill-absent` lấy ngày đích = hôm qua (vì chạy lúc 00:30, trước 20h).

---

## C. Mô hình phiên Claude trên Mac mini

### C.1 NP (`~/Bots/NP-Bot-Chi-Phi`)

**`mac/env.sh`**
- PATH đủ cho Homebrew, `~/.local/bin`, bun. `LANG` UTF-8.
- `ENABLE_CLAUDEAI_MCP_SERVERS=false`. **Không** dùng `--strict-mcp-config`, vì cờ đó tắt luôn plugin Discord.

**`mac/start-bot.sh`** — chạy trong tmux `np`. Không chạy được qua SSH vì không mở được Keychain.
1. `unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE`.
2. `DISCORD_STATE_DIR=~/.claude/channels/discord-np`, `INBOX=$DISCORD_STATE_DIR/inbox`.
3. Mỗi lần khởi động sinh `bot/mcp.json`: `{"mcpServers":{"npso":{"command":"node","args":["<abs>/mcp/npso.mjs"],"env":{"DISCORD_STATE_DIR":"…"}}}}`.
4. `cd bot`.
5. `gui_quet_bu &`: chờ tối đa 5 phút tới khi `claude` có con `npso.mjs` **và** `bun`, chờ thêm 15s, rồi `tmux send-keys -t np -l "<prompt Quét bù>"`, chờ 1s, `C-m`.
6. Vòng `while true`:

   ```
   claude --channels plugin:discord@claude-plugins-official --model claude-sonnet-5-5 \
     --tools "Read" --add-dir "$INBOX" --settings bot/bot-settings.json \
     --mcp-config bot/mcp.json --permission-mode dontAsk
   ```

   Thoát thì `sleep 15` rồi chạy lại.

**`watchdog.sh`** (launchd `com.gwt.np.watchdog`, 600s, `RunAtLoad`)
- Dọn `inbox` quá 7 ngày.
- Chưa có tmux → `tmux new-session -d -s np -c DIR start-bot.sh`.
- Có `claude` mà sau 120s vẫn chưa có `bun` → chỉ ghi log "KẸT" (cần `tmux attach`).

**`stop-bot.sh`**: `launchctl bootout` watchdog rồi `tmux kill-session`.

**`cai-launchd.sh`**: ghi 1 plist (`StartInterval 600`, log `logs/<label>.log`), `plutil -lint`, `launchctl bootstrap gui/$UID`.

**`bot/bot-settings.json`**
- `defaultMode: dontAsk`.
- `allow`:
  - plugin `reply`, `react`, `fetch_messages`, `download_attachment`
  - 5 lệnh `mcp__npso__*`
  - `Read(//Users/*/.claude/channels/discord-np/inbox/**)`
- `deny`:
  - `edit_message`, Web*, Bash, Edit, Write, Agent, Skill, Glob, Grep…
  - `Read(**/.env*)`, `token.json`, `credentials.json`, `Bots/.secrets/**`, `.ssh/**`, `channels/discord/**`, `.claude/.credentials.json`, `Bots/gwt-discord-bot/**`
  - các MCP khác
- `enabledPlugins`: chỉ bật discord. `syncClaudeAi*: false`. `deniedMcpServers` theo danh sách.
- Hooks:
  - `PreToolUse`, matcher `mcp__plugin_discord_discord__.*` → `node "$CLAUDE_PROJECT_DIR/hooks/chan-discord.mjs"`
  - `PostToolUse` và `PostToolUseFailure` → `hooks/nhat-ky.mjs`

**Hooks**
- `chan-discord.mjs` (fail-closed, exit 2) chặn: `edit_message`, `reply` có `files`, `reply` có mention `<@` / `@everyone` / `@here`.
- `nhat-ky.mjs` ghi JSONL vào `bot/logs/cong-cu-<ngày>.jsonl`, chỉ ghi mã, không ghi nội dung.

**`mcp/npso.mjs`**
- `McpServer` (`@modelcontextprotocol/sdk`) + `zod`.
- `taoServer(core)` đăng ký `kiem_tin`, `ghi_khoan`, `sua_khoan`, `doc_so`, `tin_chua_xu_ly`. Wrapper `boc()` → `isError` và che bí mật trong thông báo lỗi.
- Token đọc **mỗi lần gọi** bằng regex `^DISCORD_BOT_TOKEN=(.+)$` trên `${DISCORD_STATE_DIR}/.env` (`tokenDiscord()` 48-53).
- `discordGoi` gọi REST, retry 429. Core thật là `taoCoreThat()` (đã có DI để test).
- Khoá Drive: `voiKhoa(KHOA_DRIVE = ~/.claude/channels/np-drive.lock)`.
- Google: `lib/google-auth.mjs` bản NP đọc `~/Bots/.secrets/np-google-token.json` (dạng `authorized_user`).

**Hình dạng `access.json`**

```
{ dmPolicy: "allowlist", allowFrom: [],
  groups: { "<channelId>": { requireMention: false, allowFrom: [] }, ... } }
```

Hiện có 2 kênh. README ghi rõ không dùng `dmPolicy: "disabled"`, vì plugin hiểu là bỏ mọi tin.

**README "Vận hành trên Mac mini"**
- Thứ tự cài: app Discord + Message Content Intent → token bằng `read -rs` vào `discord-np/.env` (600) → `access.json` → đăng nhập Google → `npm ci && npm test` → `cai-launchd.sh`.
- Lần đầu: `tmux attach`, trả lời "trust folder", rồi Ctrl+B D để thoát.
- `git pull` phải làm **trên màn hình** Mac mini.

### C.2 Bắp (`gwt-discord-bot`)

**Package**
- **Không có package.json ở gốc repo.** Có `shopee/package.json` (`@modelcontextprotocol/sdk`, `zod`, `exceljs`, `pg`; `"test": "node --test"`) và `tro-ly/package.json`.
- `node_modules` riêng từng thư mục, đã có trong `.gitignore`.

**`mac/start-bot.sh`**
- `cd DIR`. Sinh `shopee/mcp.json` (`bap` → `shopee/mcp.mjs`).
- Vòng lặp: `node mac/va-plugin.mjs` (vá plugin) rồi `claude --channels … --tools "WebSearch,Read,Glob,Grep" --settings bot-settings.json --mcp-config shopee/mcp.json --permission-mode dontAsk`.
- Thư mục Discord mặc định `~/.claude/channels/discord`. Không có `DISCORD_STATE_DIR`.

**`mac/watchdog.sh`**: như NP, tmux `bap`.

**`mac/cai-launchd.sh`**
- Hàm `lich()`: `600` → StartInterval; `lich:7,18` → danh sách giờ **Minute 0 cố định**; `thu:1:8`.
- Hàm `viet <label> <chu kỳ> <true|false RunAtLoad> <argv...>`.
- Nhãn cũ được bootout trong vòng `for` (danh sách cứng).
- Lịch hiện có: `com.gwt.bap.watchdog`, `khuyenmai`, `shopee`, `wiki.dongbo`, `ton`, `tuan`, `com.gwt.troly`. Lịch theo giờ đều gọi `/bin/zsh mac/chay-dinh-ky.sh <job>`.

**`mac/chay-dinh-ky.sh`**: `source env.sh; cd DIR; case $1 in … exec node …`. Không nạp secrets; job nào cần thì tự đọc env file.

**`mac/cau-hinh.test.mjs`** (`node --test`) kiểm:
- Không còn đường dẫn `D:\`.
- Hook dùng `$CLAUDE_PROJECT_DIR/hooks/*.mjs` và file tồn tại.
- `deny` có các mục `.ssh`, `Bots/.secrets`, `Bots/NP-Bot-Chi-Phi`, `token.json`, `credentials.json`, `.env*`.
- Allow `mcp__bap__*` khớp đúng danh sách.
- Regex trên `cai-launchd.sh` / `chay-dinh-ky.sh` khớp từng lịch, ví dụ `viet com\.gwt\.troly\s+60\s+true\s`.
- Nội dung `CLAUDE.md`.

**`mac/va-plugin.mjs`**: vá `~/.claude/plugins/cache/claude-plugins-official/discord/*/server.ts` theo chỗ neo:
1. Thread do bot tạo thì không cần tag.
2. Đọc embed.

Không khớp chỗ neo thì chỉ cảnh báo. Admin **không cần** vá này. Tuy nhiên plugin dùng chung cache, nên vá của Bắp cũng áp lên phiên Admin; vô hại.

**Root `bot-settings.json`** (Bắp)
- Allow: `WebSearch`, plugin `reply`, `fetch_messages`, `react`, 19 lệnh `mcp__bap__*`.
- Deny: rộng, gồm `Read(//Users/*/.claude/**)`, `download_attachment`.

**`hooks/chan-discord.mjs`** (Bắp) chặn:
- `edit_message`, `download_attachment`
- `files` trừ phiếu vận đơn / file xuất
- mention
- khuôn câu trả lời ERP

**`shopee/mcp.mjs`** (router)
- `TINH_NANG = { ten: module }`. Mỗi module export `dangKy(s, ctx)` và trả `{thaoTac, truong}` (tuỳ chọn).
- `taoServer(khach, tuyChon)` dựng `ctx = {khach, tuyChon, discord, kenhCha, chatId: z.string()}` rồi gọi `TINH_NANG.map(dangKy)`.
- Có guard CLI rồi mới `connect(StdioServerTransport)`.

**`shopee/tinh-nang.test.mjs`** kiểm:
- Mỗi tính năng có `dangKy` và `<ten>.test.mjs`.
- Tên `thaoTac` không trùng.
- Trường trùng tên thì cùng kiểu.
- Dùng `InMemoryTransport` để `listTools` → **khớp chính xác** với allow `mcp__bap__*` trong `bot-settings.json`, và mỗi lệnh có trong `CLAUDE.md`.

**`.gitignore`** có `logs/` (mọi cấp), `**/.env`, `shopee/node_modules/`, `shopee/mcp.json`. Admin cần thêm:
- `admin/node_modules/`
- `admin/bot/mcp.json`
- `admin/**/tmp/`
- `token.json` / `credentials.json` nếu có

### C.3 Thêm phiên thứ ba "admin" theo khuôn NP

**1. Discord**
- Dùng token GWT Admin Bot. Bật **Message Content Intent**. Cấp View / Read History / Send / Add Reactions trên 4 kênh.
- `mkdir -p ~/.claude/channels/discord-admin`, rồi `read -rs` vào `.env` (`DISCORD_BOT_TOKEN=…`, chmod 600).
- `access.json`: `{"dmPolicy":"allowlist","allowFrom":[],"groups":{"<chấm-công>":{"requireMention":false,"allowFrom":[]},"<sổ-thu>":{…},"<sổ-chi>":{…},"<sổ-trang>":{…}}}`.

**2. Bí mật** ở `~/Bots/.secrets/admin.env` (600):
- `GOOGLE_OAUTH_CREDENTIALS_JSON`, `GOOGLE_OAUTH_TOKEN_JSON` (hoặc theo khuôn NP `admin-google-token.json` dạng `authorized_user`)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `REPORT_RECIPIENTS`, `ATTENDANCE_CHANNEL_ID`
- `DUNG_USER_ID`, dùng cho DM ở chế độ nháp và DM báo lỗi

**3. Cây file trong repo**
- `admin/package.json`: `googleapis`, `@modelcontextprotocol/sdk`, `zod`; `"test": "node --test"` cộng 2 script test cũ.
- `admin/mcp.mjs`, `admin/tinh-nang.test.mjs`.
- `admin/chung/*`, `admin/so-quy/{bo-may/, lenh.mjs, dinh-ky.mjs, huong-dan.md, *.test.mjs, channels.json}`, `admin/cham-cong/{…, members.json}`.
- Giữ cặp `bo-may/` + `lib/` cùng cấp, để `ROOT` của bộ máy (= cha của `bo-may`) chứa `lib/discord.mjs`. Nếu không thì phải sửa đường dẫn ở `scanner:1122` và `chamcong:780`.

**4. `admin/bot/`**
- `CLAUDE.md`: phần chung, cộng `@../so-quy/huong-dan.md` và `@../cham-cong/huong-dan.md`.
- `bot-settings.json`, chép NP:
  - allow plugin `reply`, `react`, `fetch_messages`, `download_attachment` (nếu cần xem ảnh)
  - allow `mcp__admin__*`
  - allow `Read(//Users/*/.claude/channels/discord-admin/inbox/**)`
  - deny như NP, thêm `Read(//Users/*/.claude/channels/discord/**)`, `…/discord-np/**`, `Read(//Users/*/Bots/NP-Bot-Chi-Phi/**)`
  - **Đừng deny `.claude/**` nguyên cụm** như Bắp, vì deny thắng allow nên sẽ chặn luôn inbox.
- `hooks/chan-discord.mjs` + `nhat-ky.mjs`, chép NP.
  - Hook chặn mention `<@`. Lời nhắc ping `<@tác giả>` phải đi qua lệnh MCP `nhac_sua` (REST `allowed_mentions: users`), không qua plugin `reply`.
- `mcp.json`: sinh lúc khởi động, gitignore.

**5. `admin/mac/`** (khuôn NP, đặt riêng để khỏi vướng danh sách bootout cứng của Bắp)
- `env.sh`: source `../../mac/env.sh` hoặc chép lại.
- `start-bot.sh`:
  - `DISCORD_STATE_DIR=~/.claude/channels/discord-admin`
  - `unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE`
  - sinh `admin/bot/mcp.json` = `{"mcpServers":{"admin":{"command":"node","args":["<abs>/admin/mcp.mjs"],"env":{"DISCORD_STATE_DIR":"…","ADMIN_ENV":"~/Bots/.secrets/admin.env","CHE_DO":"nhap"}}}}`
  - `cd admin/bot`
  - `gui_quet_bu` với tmux `admin`, chờ tới khi thấy con `admin/mcp.mjs` và `bun`
  - `claude --channels plugin:discord@claude-plugins-official --model … --tools "Read" --add-dir "$INBOX" --settings … --mcp-config … --permission-mode dontAsk`
- `stop-bot.sh`, `watchdog.sh` (tmux `admin`, dọn inbox).
- `chay-dinh-ky.sh soquy|chamcong`:
  - `set -a; source ~/Bots/.secrets/admin.env`
  - lấy `DISCORD_BOT_TOKEN` từ `discord-admin/.env`
  - `TZ=Asia/Ho_Chi_Minh`
  - **khoá chung với MCP**
  - `node bo-may/scanner.mjs --days=7`, hoặc chuỗi 6 lệnh chamcong
  - grep `✗|LỖI` hoặc dựa exit≠0 → DM anh Dũng
- `cai-launchd.sh`:
  - `com.gwt.admin.watchdog` 600 true
  - `com.gwt.admin.soquy` lúc 20:30
  - `com.gwt.admin.chamcong` lúc 00:30
  - Hàm `lich()` phải nhận phút.

**6. Lần đầu chạy**
- `npm ci && npm test` trong `admin/`, rồi `zsh admin/mac/cai-launchd.sh`.
- `tmux attach -t admin`, trust thư mục `admin/bot`, rồi Ctrl+B D.

**7. Sửa ngoài `admin/`**
- `NP bot/bot-settings.json` thêm deny `Read(//Users/*/.claude/channels/discord-admin/**)`.
- Bắp đã deny `.claude/**` và `.secrets/**`, đủ an toàn.
- `cau-hinh.test.mjs` hoặc test admin kiểm các deny trên và các lịch 20:30 / 00:30.

---

## D. Edge Function cần vô hiệu hoá khi chuyển

### D.1 Hình dạng JSON hiện tại

`fn/chay-so-quy/index.ts` và `fn/chay-cham-cong/index.ts` giống hệt nhau, chỉ khác `WF` và `VAI`.

| Ca | HTTP | Body |
|---|---|---|
| `OPTIONS` | 200 | `'ok'` + CORS |
| Thiếu JWT | 401 | `{loi}` |
| Sai email hoặc sai vai | 403 | `{loi}` (vai `finance_manager` / `attendance_manager`) |
| Thiếu PAT | 500 | `{loi}` |
| GitHub lỗi | 502 | `{loi}` |
| `GET` | 200 | `{dang_chay: bool, runs: [{id, status, conclusion, created_at, url, event}]}` |
| `POST` khi đang có run | 200 | `{da_kich: false, dang_chay: true, runs}` |
| `POST` kích thành công | 200 | `{da_kich: true, dang_chay: true, runs}` |

`supabase/config.toml` đặt `verify_jwt = true` cho cả hai.

### D.2 Frontend đang chờ gì

**`SoTien.kichChay`** (`SoTien.jsx:130-145`)
- Gọi `POST`. Có lỗi → hiện `body.loi`.
- `da_kich || dang_chay` → hiện `cauHinh.thongBaoKich` (`App.jsx:43`). Ngược lại thì **im**. Không đọc lại dữ liệu.
- Nút "Đồng bộ" dùng `chay-so-quy-dong-bo`, function khác, giữ nguyên.

**`ChamCong`** (`ChamCong.jsx:84-127`)
- Lúc mount gọi `GET` → `setDangChay(dang_chay)`. Nếu `dang_chay` thì poll `GET` mỗi 15s.
- `POST`:
  - `da_kich` → thông báo + `setDangChay(true)`
  - `dang_chay` → thông báo "đang chạy sẵn"
  - không cờ nào → im
- **Không đọc `runs`.**

**`PickerChungTu.napLai`** (`:78-115`) và **`PickerSoQuyTep.napLai`** (`:124-159`)
- `POST` có lỗi → hiện chữ lỗi rồi **vẫn** `tai()`.
- `da_kich || dang_chay` → `botChay = true`, poll `GET` mỗi 15s cho tới khi `!dang_chay`, rồi báo "Bot quét xong…" và `tai()`.
- Không cờ nào → `tai()` ngay.

`ManBot.jsx` (có đọc `runs` / `conclusion`) không còn màn nào render (`App.jsx:6`).

### D.3 Bản no-op tối thiểu (giữ CORS + `verify_jwt` ở gateway, bỏ gọi GitHub và bỏ kiểm vai)

```ts
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' }
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } })
// Bot Admin (Mac mini) ghi tức thì khi có tin — không còn workflow để kích. Giữ dạng JSON cũ để 4 màn không phải sửa.
Deno.serve((req) => req.method === 'OPTIONS' ? new Response('ok', { headers: CORS })
  : json(req.method === 'GET' ? { dang_chay: false, runs: [] } : { da_kich: false, dang_chay: false, runs: [] }))
```

- 2 picker DNTT: đọc lại sổ **ngay**, đúng ý vì sổ đã được ghi tức thì. Bỏ luôn câu lỗi 403 cho vai `dntt_user`.
- SoTien / ChamCong: bấm nút thì **im**, không lỗi, không treo poll.
- Muốn có chữ báo thì trả `da_kich: true`. Khi đó SoTien / ChamCong hiện `thongBaoKich` (chữ "đang quét… ~2 phút" là chữ cũ, sai), còn picker chờ 15s mới đọc lại.
- Lựa chọn sạch hơn (đụng frontend): sửa `App.jsx` `BOT_*.moTa` / `nhanTuDong` / `thongBaoKich` cho khớp mô hình mới.

**Triển khai**
- Mỗi function một file, nên MCP `deploy_edge_function` dùng được. CLI vẫn tốt hơn vì đọc `verify_jwt` từ `config.toml`.
- Sau khi deploy, đối chiếu bundle live theo luật CLAUDE.md.
- `chay-so-quy-dong-bo`, `bots-so-quy-mirror.yml`, `bots-cham-cong-backfill.yml` **giữ trên GitHub**. Chúng chạy **bản bộ máy ở GWT-Admin-Portal** nên sẽ có 2 bản code. Mirror không đổi gì. Backfill chấm công dùng parser cũ, hiện chưa có khác biệt. Nhưng sửa luật một phía thì phải sửa cả hai, hoặc ghi rõ ra.
