# Bắp — bot Discord của GWT (`gwt-app/apps/bap`)

Bắp là agent duy nhất (Dâu, Bơ, Nho đã bỏ ngày 21/12/2026). Thư mục này cũng chứa bot Admin (`admin/`: chấm công, sổ quỹ, kho).

- Vận hành trên Mac mini: [`RUNBOOK.md`](RUNBOOK.md) · Quy tắc phát triển: [`PHAT-TRIEN.md`](PHAT-TRIEN.md)
- Prompt hệ thống của Bắp là [`CLAUDE.md`](CLAUDE.md), không phải hướng dẫn cho dev. Đừng sửa nếu không có chủ ý đổi hành vi bot.
- Kiểm trên máy: `zsh tools/kiem.sh` (CI: `.github/workflows/bap.yml` ở gốc gwt-app, chạy khi PR đụng `apps/bap/**`).

## Lịch sử

`gwt-discord-bot` → `GWT-VN/GWT-Agent-Team` (18/11/2026) → `gwt-app/apps/bap` nhánh `rework/v2.0.0` (21/12/2026, nhập bằng
`git subtree`, giữ lịch sử). Hai repo cũ đã archive. Tài liệu cũ ghi `GWT-Agent-Team` hay `gwt-discord-bot` = thư mục này.

## Trên Mac mini

Bắp chạy từ `~/Bots/bap`: một bản clone **riêng** của gwt-app (origin = bare `~/Bots/gwt-app.git`), sparse-checkout chỉ `apps/bap/`.
Thư mục làm việc là `~/Bots/bap/apps/bap`. Bot Pancake có bản clone riêng của nó ở `~/Bots/gwt-app`, nên kéo code cho Bắp không đụng Pancake.

Sparse-checkout là bắt buộc: Claude Code đọc mọi `CLAUDE.md` từ thư mục làm việc ngược lên gốc. Nếu checkout đủ, phiên Bắp sẽ nạp
luôn `CLAUDE.md` dev của gwt-app ở gốc repo.

Cập nhật code (qua SSH được, không cần Keychain):

```
git push gwtai@bella-mac-mini.tail0de2dd.ts.net:Bots/gwt-app.git origin/rework/v2.0.0:refs/heads/rework/v2.0.0
ssh gwtai@bella-mac-mini.tail0de2dd.ts.net 'cd ~/Bots/bap && git pull --no-rebase --no-edit'
```
