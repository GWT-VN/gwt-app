# GWT-Agent-Team

Đội agent GWT: Bắp (điều phối) và các agent con, tách từ `gwt-discord-bot` ngày 18/11/2026 (giữ nguyên lịch sử git). Bước 1: bố cục cũ chạy như cũ, khung mới (`agents/`, `ket-noi/`, `chay/`...) chưa dùng.

- Thiết kế: [`../gwt-app/docs/rework/2026-11-18-gwt-agent-team-design.md`](../gwt-app/docs/rework/2026-11-18-gwt-agent-team-design.md)
- Quy tắc phát triển (bắt buộc Superpowers, luật DB, bí mật): [`PHAT-TRIEN.md`](PHAT-TRIEN.md)
- Prompt hệ thống của Bắp vẫn là [`CLAUDE.md`](CLAUDE.md) — không sửa nếu không có chủ ý đổi hành vi bot.

## ⚠️ Repo cũ `gwt-discord-bot` đã NGỪNG — mọi việc làm ở đây

Từ 18/11 đến 20/11/2026 vẫn có người làm tiếp trên `gwt-discord-bot` (bot Hannah Olala, kho NX "dấu vân tay" giảm egress
Supabase) → hai repo lệch nhau. Ngày 23/11/2026 toàn bộ `gwt-discord-bot/main` (đến `4478888`) đã được gộp vào đây, và
`GWT-VN/gwt-discord-bot` được **archive** (chỉ đọc, không push được). Tài liệu cũ nào còn ghi `gwt-discord-bot` = đọc là repo này.

Còn nhánh đang dở trong bản clone cũ → chuyển sang đây (chung lịch sử git, không phải viết lại):

```
git remote set-url origin https://github.com/GWT-VN/GWT-Agent-Team.git
git fetch origin
git checkout <nhánh> && git rebase origin/main
git push -u origin <nhánh>          # rồi mở PR vào main của repo này
```

**Bẫy trên Mac mini:** `mac/cai-launchd.sh` của repo cũ và repo này dùng CÙNG tên lịch (`com.gwt.bap.*`) và cùng token
Bắp — chạy ở thư mục nào thì lịch trỏ về thư mục đó, thay luôn bên kia. Đến 25/11/2026 kho NX và phiên Admin vẫn chạy
từ thư mục repo cũ; từ 25/11 mọi lịch `com.gwt.*` chạy từ `~/Bots/GWT-Agent-Team`. Trước khi cài lịch: xem lịch đang trỏ đâu
(`for f in ~/Library/LaunchAgents/com.gwt.*.plist; do print "${f:t:r} → $(grep -o 'Bots/[^/<]*' $f | head -1)"; done`),
cài từng nhãn bằng `--chi <nhãn>`, và chỉ cài cả bộ khi chủ dự án chốt chuyển hẳn.
