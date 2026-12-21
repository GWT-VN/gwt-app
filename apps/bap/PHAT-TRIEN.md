# Quy tắc phát triển GWT-Agent-Team

> File này thay cho "CLAUDE.md của dev". `CLAUDE.md` ở gốc là **system prompt của Bắp** (phiên `bap` chạy với repo này làm cwd) — sửa nó là đổi hành vi bot production. Vì vậy cũng không thêm `.claude/CLAUDE.md`. Quy tắc cho người/Claude làm repo nằm ở đây.

## Mục đích
Đội agent GWT: Bắp + agent con, tách từ `gwt-discord-bot` ngày 18/11/2026 (giữ lịch sử). Thiết kế: `../gwt-app/docs/rework/2026-11-18-gwt-agent-team-design.md`.

## Nguyên tắc (thiết kế §1b)
- Agent nhận việc như người: giao bằng lời trên Discord hoặc trên gwt-app (agent là "người" loại `agent`, việc là việc Work bình thường).
- Code chỉ làm 2 thứ: **công cụ** (năng lực có kiểm soát) và **rào an toàn** (quyền, xác nhận 2 bước, nhật ký, hạn mức). Tính năng mới mà công cụ đủ → giao việc / sửa lời dặn, không viết code.
- Luồng D1–D9 là việc mẫu (lời dặn khởi đầu), không phải tính năng viết cứng.

## Bắt buộc dùng Superpowers (thiết kế §10)
| Lúc | Skill |
| --- | --- |
| Bắt đầu một bước | `superpowers:writing-plans` |
| Chỗ làm | `superpowers:using-git-worktrees` — mỗi bước một nhánh + worktree riêng |
| Thực hiện | `superpowers:subagent-driven-development` (việc tách được) hoặc `superpowers:executing-plans` (tuần tự) |
| Mỗi công cụ / endpoint mới | `superpowers:test-driven-development` |
| Gặp lỗi | `superpowers:systematic-debugging`; chập chờn (Gateway rớt, tin trùng) → `diagnosing-bugs` |
| Trước khi báo xong | `superpowers:verification-before-completion` |
| Trước khi merge | `superpowers:requesting-code-review` → `superpowers:finishing-a-development-branch` |
| Nhiều việc độc lập | `superpowers:dispatching-parallel-agents` |
| DB | luật DB GWT 6 bước |
Đổi vai trò / thêm agent / thêm kết nối = việc mới → `brainstorming` → `writing-plans`, không sửa thẳng trên Mac mini.

## DB
Luật: `~/.claude/gwt-rules/supabase-mcp.md`. Migration nằm ở GWT-Masterdata. **Masterdata chỉ bổ sung** (mục "BẢO VỆ GWT-MASTERDATA"): không sửa/xoá dữ liệu hay object đang có.

## Bí mật
Không commit: `~/Bots/.secrets/*`, `~/.claude/channels/*/.env`, `admin/bo-may/credentials.json`, `admin/bo-may/token*.json`, `admin/bot/mcp.json`. Bật hook quét bí mật/PII:
```
git config core.hooksPath .githooks
```
CI cũng chạy `tools/scripts/scan_pii_secrets.py` trên file thay đổi.

## Bước 1
Bố cục cũ giữ nguyên (`shopee/`, `admin/`, `tro-ly/`, `kenh/`, `bot-settings.json`...); khung mới (`agents/`, `ket-noi/`, `chay/`, `dieu-phoi/`, `thu-vien/`) chưa dùng. Không sửa file mà phiên bot đang chạy đọc (`CLAUDE.md`, `bot-settings.json`, `kenh/`, `admin/bot/`, `.claude/`).

## Triển khai
Mac mini không đăng nhập được GitHub: đẩy code qua máy anh Dũng, hoặc deploy key chỉ đọc.

## Repo liên kết
`../gwt-app` và `../GWT-Masterdata`, mở chung bằng `gwt.code-workspace`.

## Kiểm trên máy (không cần GitHub)

- `zsh tools/kiem.sh` — chạy đủ bộ kiểm như CI (cài sạch `npm ci` từng gói → test shopee/admin/tro-ly/repo/chay-api → kiểm bản SDK khoá → quét bí mật/PII toàn cây). `--nhanh` bỏ bước cài. Thoát khác 0 = đỏ.
- Hook `.githooks/pre-push` tự chạy `tools/kiem.sh --nhanh` trước mỗi lần `git push`; đỏ thì không đẩy. Khẩn cấp: `KHONG_KIEM=1 git push …` (ghi lý do vào PR).
- CI GitHub vẫn giữ (máy sạch, bắt thiếu thư viện) nhưng không bắt buộc khi GitHub Actions bị chặn (vd thanh toán) — khi đó dán kết quả `tools/kiem.sh` (không `--nhanh`) vào PR.
