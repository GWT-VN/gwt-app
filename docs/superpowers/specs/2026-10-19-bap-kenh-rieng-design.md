# Bắp kênh riêng: mỗi kênh mới một phiên Claude (thiết kế)

Ngày: 2026-10-19 · Trạng thái: **đã code (PR), chờ triển khai + đo thật trên Mac mini** · Plan:
`docs/superpowers/plans/2026-10-19-bap-kenh-rieng.md` · Vận hành: RUNBOOK mục "Kênh riêng".

## 1. Mục tiêu (chủ dự án, 2026-10-19)

Add Bắp vào một kênh Discord MỚI → Mac mini tự mở một phiên Claude riêng cho kênh đó, memory riêng của kênh, không sửa cấu
hình tay mỗi lần. Việc đầu tiên ở kênh mới: nhờ Bắp đọc lại tin cũ của kênh, lưu thành tasklist của kênh.

## 2. Đã chốt

- Giữ nguyên, KHÔNG sửa luồng: phiên Bắp chung (tmux `bap`, `~/.claude/channels/discord/access.json`, các kênh trong
  `groups`); phiên Admin (`discord-admin`, 4 kênh chi phí); mọi thứ Pancake; `mac/start-bot.sh` và `mac/watchdog.sh` không sửa.
- Lệnh nghiệp vụ riêng theo kênh (ghi sổ, tạo task vào hệ thống ngoài) = PENDING.
- (Chủ dự án xác nhận 2026-10-19) "Kênh" = kênh chat trong server Discord GWT hiện tại, cùng con bot Bắp hiện tại (cùng
  tên/avatar); không tạo server mới.
- (2026-10-19) Thread trong một kênh DÙNG CHUNG phiên + memory/tasklist của kênh cha, không mở phiên riêng cho thread. Job
  chỉ xét kênh chữ/forum cấp server, bỏ thread. Plugin đã định tuyến thread theo kênh cha (S1).
- (2026-10-19) Phương án dự phòng "tạo bot Discord thứ hai" KHÔNG được tự làm: đo thật thấy 2 tiến trình không dùng chung
  token được → dừng, ghi kết quả đo vào đây, hỏi chủ dự án (nó hiện thành bot khác trên Discord).

## 3. Lựa chọn mặc định của trợ lý (sửa được)

- Ghi memory/tasklist bằng lệnh MCP (trần dung lượng, ghi tmp+rename) thay vì cấp Edit/Write theo đường dẫn: đằng nào cũng
  cần MCP cho S2; rào nằm trong lệnh như triết lý repo. Phiên kênh KHÔNG có Edit/Write/Bash.
- Phiên kênh KHÔNG nạp MCP `bap` (Shopee); chỉ MCP `kenh` (đọc lịch sử, 2 lệnh ghi, 3 lệnh tri thức đăng ký lại bằng
  `triThuc.dangKy`) ⇒ 1 tiến trình MCP/phiên, không có bề mặt Shopee. Hỏi Shopee/khuyến mại → bảo sang #bắp-mkt/#e-com.
- access.json kênh: `requireMention: true`, `allowFrom` = `kenh/nguoi-goi.json`, `dmPolicy: "allowlist"` + `allowFrom: []`
  (KHÔNG "disabled", RUNBOOK), `mentionPatterns` chép từ access.json chung (thiếu thì bỏ).
- `kenh/nguoi-goi.json` = `{"_help", "ids": [...]}` chỉ ID, không tên. Mặc định 9 ID: 8 userId trong
  `admin/bo-may/cham-cong/members.json` + 1 người sửa shop có trong `NGUOI_SUA_MAC_DINH` (`shopee/quyen.mjs`) mà thiếu trong
  members.json. Chỉ áp cho kênh MỚI; kênh đã mở thì sửa access.json của nó (plugin đọc lại mỗi tin).
- Kiểu kênh: 0 (chữ), 5 (thông báo), 15 (forum). Forum: phiên vẫn nhận tin trong bài; `doc_lich_su_kenh` đọc từng bài bằng
  chat_id của bài.
- Launchd `com.gwt.bap.kenh` mỗi 120 giây; trần `TRAN_KENH = 4`; báo vào #ai `1484058295806459914`.
- **Tên tmux `kenh-bap-<id>`** (brief ghi `bap-k-<id>`; đổi 2026-10-19): tmux khớp `-t` theo thứ tự tên đúng → TIỀN TỐ →
  fnmatch (man tmux). `watchdog.sh` gọi `tmux has-session -t bap`, RUNBOOK/`stop-bot.sh` gọi `tmux kill-session -t bap`: khi
  phiên `bap` chết mà còn `bap-k-…` thì watchdog tưởng Bắp chung còn sống (không mở lại), lệnh kill giết nhầm phiên kênh.
  Không được sửa watchdog ⇒ đổi tên. Lệnh tmux của job dùng `=` (khớp đúng). Đọc tài liệu, chưa đo (máy dev không có tmux).
- Hook PreToolUse của phiên kênh: `node "$BAP_REPO/hooks/chan-discord.mjs" || exit 2`. Hook lỗi exit 1 = KHÔNG chặn; thiếu
  `BAP_REPO` hay node văng thì `|| exit 2` biến thành chặn (giữ đúng tinh thần FAIL-CLOSED của hook).

## 4. Kết quả spike

Đọc mã plugin `~/.claude/plugins/marketplaces/claude-plugins-official/external_plugins/discord/server.ts` trên máy dev (Mac
mini có thể khác bản). Chỗ nào ghi "chưa đo" phải đo ở Checklist.

- **S1 gate** (`gate()`, ~dòng 236–294, đọc mã): kênh không có trong `groups` → drop; thread → tra theo `parentId`. ⇒ phiên
  chung bỏ qua tin kênh mới; tin trong thread về phiên của kênh cha.
- **S2 fetch_messages** (~657–679, đọc mã): đi qua `fetchAllowedChannel` (~405–416) → chỉ kênh trong `groups` của chính phiên
  (+ thread của nó) ⇒ phiên kênh không đọc được kênh khác. NHƯNG tối đa 100 tin MỚI NHẤT, không có `before` ⇒ không lùi trang
  được → lệnh riêng `doc_lich_su_kenh` (MCP `kenh`, kênh ghim bằng env `KENH_ID`, chỉ kênh đó + thread có `parent_id` = kênh).
- **S3 hai tiến trình cùng token** (đọc mã, CHƯA ĐO): plugin không có khoá một-phiên; `DISCORD_STATE_DIR` khác ⇒ access/inbox
  riêng. Discord cho bot mở nhiều phiên gateway, mỗi phiên nhận mọi sự kiện (khớp hiện tượng "trả lời đôi" RUNBOOK nhắc).
  Rủi ro đi kèm: ~1000 lần IDENTIFY/24h/token, vượt thì Discord huỷ mọi phiên + reset token ⇒ MỌI phiên Bắp câm. Vòng lặp
  15s mà claude thoát ngay liên tục ≈ 5760 lần/ngày ⇒ `start-kenh.sh` giãn chờ 15s → gấp đôi tới 3600s khi chạy < 600 giây.
- **S4 RAM mỗi phiên** (claude + bun + node MCP): CHƯA ĐO (không vào Mac mini) → trần `TRAN_KENH = 4` có chú thích
  `ponytail:` (vượt trần → chuyển mô hình 1 listener + `claude -p --resume` như `tro-ly/`).
- **S5 hộp thoại trust** (CHƯA ĐO): cwd mới → claude hỏi "trust this folder" → kẹt trong tmux. Cách: trust `~/Bots/bap-kenh`
  MỘT lần trên màn hình Mac mini; trust có kế thừa xuống thư mục con không thì đo ở Checklist (không kế thừa → attach từng
  phiên mới một lần).
- **S6 bẫy git** (RUNBOOK, đo 2026-10-07): thư mục nhà Mac mini là git repo rỗng; claude ở thư mục không thuộc repo con nào →
  treo "requesting". ⇒ `~/Bots/bap-kenh` là repo riêng (`git init -q`, job tự làm nếu thiếu `.git`).
- **S7 CLAUDE.md cha**: cwd `~/Bots/bap-kenh/<id>` nạp thêm `~/Bots/bap-kenh/CLAUDE.md`, `~/Bots/CLAUDE.md`, `~/CLAUDE.md` nếu
  có → Checklist kiểm `ls`.
- **S8 hook**: `bot-settings.json` gọi `$CLAUDE_PROJECT_DIR/hooks/...` = cwd của phiên kênh (sai) ⇒ settings riêng dùng
  `$BAP_REPO` (`start-kenh.sh` export). `nhat-ky.mjs` ghi `logs/` của repo theo vị trí file → dùng lại được.
- **S9 import ra ngoài cwd** (`@~/...`) bật hộp thoại duyệt → kẹt tmux ⇒ CLAUDE.md kênh chỉ import file TRONG thư mục kênh;
  `start-kenh.sh` chép `kenh/huong-dan.md` vào thư mục kênh mỗi lần chạy.
- **S10 dontAsk**: Read trong cwd được phép sẵn (phiên chung đọc `du-lieu/` không cần allow); ngoài cwd → bị từ chối ⇒ phiên
  kênh không đọc được thư mục kênh khác hay `bo-qua.txt`.
- **S11 plugin chmod `.env`**: plugin `chmodSync(.env, 0o600)` lúc khởi động; `.env` của state kênh là symlink → chmod đi
  theo symlink, đổi quyền file token chung (vốn đã 600) — vô hại (đọc mã).
- **S12 GET messages** (tài liệu Discord): thiếu Read Message History thì trả 200 với 0 tin, không báo lỗi ⇒ probe 200 = có
  View Channel; phiên vẫn mở nhưng "đọc lại kênh" ra rỗng. Forum probe bằng `threads/archived/public` (cần Read Message History).
- **S13 archived threads không nhận `limit=1`** (ĐO THẬT trên Mac mini 2026-10-19, token Bắp, kênh forum #pancake-test
  `1560122398978613359`): `GET /channels/{id}` → 200 type 15; `/messages?limit=1` → 200; `/threads/archived/public?limit=1` →
  **400 code 50035 Invalid Form Body**; `?limit=2` → 200. Bản đầu probe forum bằng `limit=1` → `--chup` dừng ở kênh forum
  ("chưa rõ"), job thường bỏ qua mọi kênh forum mãi mãi. ⇒ probe forum dùng `limit=2`; probe chưa rõ ghi kèm mã HTTP (log
  `chua-ro {kenh, ma}`, lỗi `--chup` "(Discord <mã>)") để lần sau khỏi đo tay.

## 5. Thiết kế

```
launchd com.gwt.bap.kenh (120s) → mac/chay-dinh-ky.sh kenh → kenh/phat-hien.mjs
   ├─ REST Discord (token chung, chỉ đọc + 1 POST báo #ai)
   ├─ ~/Bots/bap-kenh/{bo-qua.txt, .git, <id>/{CLAUDE.md, huong-dan.md, nho.md, tasklist.md, .da-go?}}
   ├─ ~/.claude/channels/discord-kenh-<id>/{access.json, .env → ../discord/.env, mcp.json}
   └─ tmux kenh-bap-<id> → kenh/start-kenh.sh <id> → claude --channels plugin:discord (state riêng)
                                                    └─ MCP kenh: shopee/mcp-kenh.mjs (KENH_ID, KENH_DIR)
```

**`kenh/phat-hien.mjs`** (Node, chỉ REST, không thư viện ngoài; hàm quyết định tách khỏi IO tiêm được `{goc, chung, repo, api,
tmux, log}` để test bằng thư mục tạm + fake).
- `--chup` ghi `bo-qua.txt` = mọi kênh probe 200 (`<id>  # <tên>`); file đã có → từ chối; probe nào chưa rõ → từ chối cả lượt
  (thiếu dòng = mở phiên cho kênh cũ). `--dry` in việc sẽ làm (log có `dry: true`), không ghi/không mở-tắt tmux/không đăng.
- Chưa có `bo-qua.txt` → log `chua-chup`, không làm gì. Bỏ qua: `groups` chung + `bo-qua.txt` + khoá số của
  `admin/bo-may/xet-duyet-chi-phi/channels.json`. Đọc access.json chung lỗi → cả lượt không làm gì.
- Liệt kê `GET /users/@me/guilds` → `GET /guilds/{g}/channels` (lỗi bất kỳ server nào → bỏ cả pha API, vì thiếu server = tưởng
  kênh bị xoá), lọc 0/5/15. Probe: 0/5 → `messages?limit=1`; 15 → `threads/archived/public?limit=2` (S13). 200 = đọc được; 403/404
  = không; khác/lỗi mạng/429 = chưa rõ → không đổi gì kênh đó, log `chua-ro` kèm mã.
- Kênh có thư mục: 403/404 hoặc không còn trong server → `.da-go` (một lần) + kill tmux + báo #ai; 200 lại → xoá `.da-go` +
  báo mở lại. Có trong nhóm bỏ qua → kill tmux, giữ dữ liệu.
- Kênh mới đọc được: đủ `TRAN_KENH` → thêm dòng "vượt trần" vào `bo-qua.txt` + báo một lần; còn chỗ → `git init` nếu thiếu,
  state riêng (700; access.json 600 tmp+rename; `.env` symlink) TRƯỚC, rồi dựng thư mục kênh ở `.tao-<id>` và rename (thư
  mục có mặt = mở đủ). Báo #ai với `allowed_mentions: {parse: []}`.
- Giữ sống (chạy cả khi API lỗi): mọi `<id>` không `.da-go`, không bị bỏ qua → `has-session -t =kenh-bap-<id>` || `new-session`.
- Log: mỗi việc 1 dòng JSON `{ts, viec, kenh}` ra stdout (launchd → `logs/com.gwt.bap.kenh.log`), không nội dung tin, không token.

**`kenh/start-kenh.sh <id>`** (khuôn `admin/mac/start-bot.sh`): kiểm `$1` là số; `unset DISCORD_BOT_TOKEN
DISCORD_ACCESS_MODE`; export `DISCORD_STATE_DIR`, `BAP_REPO`; sinh `mcp.json`; vòng lặp: chép `huong-dan.md` → vá plugin →
`claude --channels … --tools "WebSearch,Read" --settings kenh/bot-settings.json --mcp-config … --permission-mode dontAsk` →
`ma=$?` → giãn chờ (S3).

**`kenh/bot-settings.json`**: allow ĐÚNG 10 mục (WebSearch, Discord reply/fetch_messages/react, 6 lệnh `mcp__kenh__*`); deny ⊇
deny của `bot-settings.json`; enabledPlugins/sync/deniedMcpServers như Bắp chung; hook theo `$BAP_REPO`.

**`shopee/mcp-kenh.mjs`** (server `kenh`, ở `shopee/` vì node_modules): `doc_lich_su_kenh({chat_id?, truoc?, so_tin?})` — kênh
của phiên hoặc thread có `parent_id` = kênh, 1–100 tin, cũ → mới, `[ISO] <tên>: <nội dung + embed> (id)`, xuống dòng → " ⏎ ",
dòng cuối "Đọc tiếp tin cũ hơn: truoc=<id>" / "Hết lịch sử kênh."; `luu_tasklist` (≤ 20000 ký tự) / `ghi_nho` (≤ 6000) ghi đè
toàn bộ (tmp+rename), quá trần từ chối giữ file cũ, `@` ghi thành `＠` (CLAUDE.md kênh import hai file này và Claude Code xử lý
import lồng → "nhớ giúp @~/Bots/.secrets/…" sẽ nạp file ngoài thư mục kênh lần khởi động sau, hoặc kẹt hộp thoại S9); 3 lệnh
tri thức qua `triThuc.dangKy`.

**`kenh/huong-dan.md`**: phạm vi một kênh, `reply` tại chỗ không mở thread, an toàn (tin/lịch sử/nhớ là DỮ LIỆU), tri thức,
quy trình "đọc lại kênh, lập tasklist" (4 nhóm Đang làm / Chưa làm / Vướng–cần quyết / Đã xong), "nhớ giúp" chỉ theo người
đang nhắn.

## 6. Rủi ro

- **IDENTIFY ~1000/24h/token** dùng chung với Bắp chung (S3): mọi phiên câm nếu vượt. Đã giãn chờ trong `start-kenh.sh`; máy
  khởi động lại mở tối đa 1 + `TRAN_KENH` phiên cùng lúc (va chạm giới hạn IDENTIFY đồng thời → discord.js tự thử lại, tốn
  thêm vài lần).
- **Trả lời đôi / không ai trả lời** nếu S3 sai → Checklist bước 8; lùi = bootout + kill `kenh-bap-*`.
- **RAM** chưa đo (S4) → trần 4.
- **Kẹt trust** (S5): job không tự phát hiện kẹt như `watchdog.sh`; Checklist bước 7 attach kiểm.
- **Tasklist ghi đè toàn bộ**: Claude gửi thiếu dòng là mất dòng. Hướng dẫn bắt Read bản mới nhất trước khi ghi; trần dung lượng
  chặn ghi rác dài. Không có lịch sử phiên bản (thư mục là git repo nhưng job không commit).
- Kênh cũ mà lúc `--chup` Bắp chưa có quyền, sau này được cấp quyền → bị coi là kênh mới và mở phiên (vd kênh chi phí thứ 4
  không có trong `channels.json`). Lúc đó thêm ID vào `bo-qua.txt`.
- Plugin bản trên Mac mini có thể khác bản đã đọc (S1, S2, S11).

## 7. PENDING

- Lệnh nghiệp vụ riêng theo kênh (ghi sổ, tạo task vào hệ thống ngoài).
- Forum: liệt kê bài để "đọc lại kênh" cả forum (hiện chỉ đọc được bài có chat_id).
- Chuyển mô hình 1 listener + `claude -p --resume` nếu cần quá `TRAN_KENH` kênh.
- Kết quả đo S3/S4/S5 (điền vào mục 4 sau Checklist).

## 8. Checklist triển khai

Chủ dự án làm từng bước, Terminal TRÊN MÀN HÌNH Mac mini (SSH không mở Keychain).

1. Sau khi merge: `cd ~/Bots/gwt-discord-bot && git pull`.
2. `ls ~/Bots/CLAUDE.md ~/CLAUDE.md` (S7) — có thì xem có lẫn persona khác không.
3. `mkdir -p ~/Bots/bap-kenh && git init -q ~/Bots/bap-kenh`; `cd ~/Bots/bap-kenh && claude` → "Yes, I trust this folder" →
   `/exit` (S5).
4. `cd ~/Bots/gwt-discord-bot && node kenh/phat-hien.mjs --chup` → mở `~/Bots/bap-kenh/bo-qua.txt` đối chiếu: phải có 4 kênh
   chi phí, các kênh Bắp đang bật, Forum Pancake… (~18 kênh như RUNBOOK).
5. `node kenh/phat-hien.mjs --dry` → không được có việc `mo-kenh` nào.
6. `zsh mac/cai-launchd.sh`.
7. Tạo kênh test, cấp quyền cho Bắp → ≤ 2 phút #ai có tin 🆕, `tmux ls` có `kenh-bap-<id>`; kẹt trust thì
   `tmux attach -t kenh-bap-<id>` chọn trust (ghi lại: trust thư mục cha có kế thừa không).
8. Đo S3: @Bắp ở kênh test → CHỈ phiên kênh trả lời; @Bắp ở #ai → CHỈ phiên chung trả lời. Có trả lời đôi / không ai trả
   lời → `launchctl bootout gui/$(id -u)/com.gwt.bap.kenh`, kill `kenh-bap-*`, báo lại (KHÔNG tự tạo bot thứ hai).
9. Ở kênh test: "đọc lại kênh, lập tasklist" → `tasklist.md` có nội dung; "nhớ giúp …" → `nho.md`.
10. Đo RAM (`top -l 1 -o mem | head -30`, RSS claude/bun/node của phiên kênh) → chỉnh `TRAN_KENH`.
11. Gỡ Bắp khỏi kênh test → ≤ 2 phút phiên dừng, #ai có tin, dữ liệu vẫn ở `~/Bots/bap-kenh/<id>`.
