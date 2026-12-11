#!/usr/bin/env bash
# Rào bot Pancake: file của bot chỉ được sửa trên nhánh có chữ "chatbot" hoặc "pancake".
# Dùng: <danh sách file, mỗi dòng một file> | bash tools/scripts/rao-bot.sh <tên nhánh>
# Gọi từ .githooks/pre-commit (máy dev) và .github/workflows/rao-bot.yml (PR lên GitHub).
# Lý do: Mac mini chạy bot thật từ rework/v2.0.0 — phiên khác sửa nhầm là bot trả lời khách sai (anh Dũng chốt 11/12/2026).
set -euo pipefail
NHANH="${1:-}"
if [[ "$NHANH" =~ [Cc]hatbot|[Pp]ancake ]]; then exit 0; fi
DUNG=$(grep -E '^apps/web/lib/chatbot/pancake/|^apps/web/scripts/pancake-' || true)
[ -z "$DUNG" ] && exit 0
echo "🚫 RÀO BOT PANCAKE — nhánh '${NHANH:-?}' đang sửa file của bot đang chạy thật:"
echo "$DUNG" | sed 's/^/   /'
echo "Bot chỉ sửa trên nhánh tên có 'chatbot' hoặc 'pancake' (vd feat/chatbot-<việc>), cắt từ rework/v2.0.0."
echo "Không phải việc bot → bỏ các file trên khỏi commit. Đọc apps/web/lib/chatbot/pancake/CLAUDE.md."
exit 1
