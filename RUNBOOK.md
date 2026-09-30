# RUNBOOK: Bắp (bot Discord, trước đây tên GWT Assistant)

Tên hiển thị đổi ở Discord Developer Portal (Bot → Username), không cần sửa cấu hình: bot nhận @ theo ID. Nhớ sửa dòng
"Tên bạn là" trong `CLAUDE.md` rồi khởi động lại bot. Task Windows vẫn giữ tên "GWT Assistant bot".

Repo: `GWT-VN/gwt-discord-bot` (private). Thiết kế đầy đủ: repo GWT-ERP nhánh `docs/discord-bot-erp-api`,
`docs/superpowers/specs/2026-09-30-bot-discord-erp-api-design.md` (§9, §10; quyết định đã chốt ở §13.1).
Cấu hình hiện tại = **GĐ0**: bot đọc kho tri thức chatbot ERP + Wiki ERP (bản sao chỉ đọc, xem cuối file) + khuyến mại
+ tìm web; không gọi ERP, không ghi gì.

## Bật / tắt / kiểm sống

| Việc | Lệnh |
| --- | --- |
| Tự bật | Task Windows "GWT Assistant bot" (lúc đăng nhập, rồi lặp mỗi 10 phút) + hook SessionStart trong `~/.claude/settings.json`; cả hai gọi `autostart.ps1`: bot đang chạy thì bỏ qua; chưa chạy thì mở ẨN; **kẹt** (claude chạy >2 phút mà plugin Discord chưa lên, thường là hộp thoại hỏi trust thư mục) thì tắt và mở lại bằng cửa sổ HIỆN để người dùng trả lời |
| Bot hỏi "trust this folder" | Chọn "Yes, I trust this folder". Hộp này hiện lại khi thư mục đổi danh tính (vd vừa `git init`) |
| Tắt hẳn | `powershell -ExecutionPolicy Bypass -File stop-bot.ps1` |
| Chạy tay để xem bot báo gì | tắt bản ẩn trước, rồi `.\start-bot.ps1` trong PowerShell ở thư mục này |
| Kiểm sống | có tiến trình `claude.exe` với `plugin:discord@claude-plugins-official` + con `bun.exe`; `logs/cong-cu-<ngày>.jsonl` có dòng mới sau khi có người @bot |
| Tắt khẩn cấp | `stop-bot.ps1`, rồi tắt task "GWT Assistant bot" trong Task Scheduler |

## Luật cứng (không đổi khi chưa sửa spec)

- `--permission-mode dontAsk` **vĩnh viễn**: plugin nhận chữ "yes xxxxx" trong kênh làm lệnh duyệt quyền; dontAsk khiến không có gì để duyệt.
- **Không** dùng `dmPolicy: "disabled"` trong `~/.claude/channels/discord/access.json`: plugin hiểu là bỏ MỌI tin, kể cả kênh (bot câm). Muốn chặn DM: `"allowlist"` + `allowFrom: []`.
- **Không** dùng `--strict-mcp-config`: tắt luôn plugin Discord.
- **Không** thêm WebFetch.
- Wiki ERP: BẬT từ 2026-09-30 theo quyết định chủ dự án (đè đề xuất Q2 của spec), biết rằng #training-nhân-sự-mới, #video-tham-khảo mở cho @everyone và kênh 1542078062810763274 mở cho role Editor: ai xem được kênh đều đọc được nội dung Wiki qua câu trả lời của bot. Thêm kênh mới thì xem lại điều này.
- Gọi bot: @Bắp, Reply vào tin của bot, hoặc tin BẮT ĐẦU bằng "Bắp"/"bap" (`mentionPatterns` trong `access.json`; plugin dựng regex cờ `i` KHÔNG có `u` nên không dùng `\p{L}`; thử bằng mô phỏng trước khi sửa).
- Quyền + hook nằm ở `bot-settings.json` (nạp bằng `--settings`), không trông vào `.claude/settings.json`.
- Hook `hooks/chan-discord.mjs` chặn đính kèm file, mention, giả khuôn câu trả lời ERP, sửa tin, tải tệp; lỗi gì cũng chặn. Sửa hook thì chạy `node --test hooks/chan-discord.test.mjs` (phải xanh hết).

## Thêm / bớt kênh hoặc người

- Kênh: thêm mục vào `groups` trong `access.json` (khuôn giống các kênh có sẵn: `requireMention: true`, `allowFrom` = ID người được gọi). Bot phải được thêm vào kênh trên Discord (View Channel, Send Messages, Send Messages in Threads, Read Message History, Add Reactions). Plugin đọc lại `access.json` mỗi tin, không cần khởi động lại.
- Người: thêm ID Discord (chuột phải tên → Copy User ID) vào `allowFrom` của từng kênh.
- Sửa cấu hình bot: mở phiên Claude Code ở thư mục CHA `10. Claude-workspace`, không mở trong thư mục bot (phiên trong thư mục bot bị chính khoá của bot chặn sửa file).

## Khuyến mại (du-lieu/khuyen-mai.md)

- Task Windows "Bap - xuat khuyen mai" chạy `scripts/xuat-khuyen-mai.py` mỗi 2 giờ (pythonw của venv GWT-Marketing-kit,
  token Google ai@gwt.vn ở `GWT-Marketing-kit/crawl-data/token.json`, bot KHÔNG đọc được token). Chạy tay:
  `<GWT-Marketing-kit>\crawl-data\.venv\Scripts\python.exe scripts\xuat-khuyen-mai.py`.
- Chỉ đọc tab "Tracking CTKM", 2 khối tháng mới nhất, cột theo DANH SÁCH TRẮNG (% giảm, giá sau KM, giá KH thấy, quà,
  tổng giá trị, %Saving + niêm yết/giá Shopee/kênh/chương trình/sản phẩm/loại CT). Phí sàn, thực nhận, hoa hồng và mọi
  cột lạ đều bị bỏ; `logs/xuat-khuyen-mai.jsonl` ghi cột đã bỏ. Lỗi thì giữ file cũ (đầu file có giờ cập nhật).
- Có gồm deal Hannah Olala (Shopee + FB). Muốn bỏ: lọc theo cột Chương trình trong script.

## Nhật ký

`logs/` (gitignore): mỗi lần gọi công cụ một dòng `{ts, pha, tool, chat_id, message_id, ok}` hoặc `{chan: lý do}` khi bị chặn. Không có nội dung tin.

## Nguồn tri thức ERP (bản sao chỉ đọc)

- Bot đọc `..\gwt-discord-bot-erp` (clone riêng GWT-ERP, sparse 3 thư mục: `docs/chatbot-knowledge`, `docs/chatbot-product-docs`,
  `lib/wiki/noi-dung`; depth 1). KHÔNG đọc repo GWT-ERP dùng chung (nhiều phiên đang làm, có `.env.local`).
- Task Windows "Bap - cap nhat ERP" chạy `scripts/cap-nhat-erp.py` mỗi giờ: fetch origin/main rồi reset --hard (bản sao chỉ đọc).
  Nhật ký `logs/cap-nhat-erp.jsonl` (file đổi). Wiki mới chỉ tới Bắp khi đã MERGE vào main trên GitHub.
