#!/bin/zsh
# Vòng lặp chạy Bắp (Claude Code + plugin Discord) trên Mac mini. Chạy BÊN TRONG tmux "bap" do watchdog.sh mở —
# đừng chạy tay từ phiên SSH: SSH không mở được Keychain nên claude không đăng nhập được (đo 2026-10-05).
# Khoá quyền y như bản Windows (RUNBOOK "Luật cứng"): --tools chỉ WebSearch+Read/Glob/Grep, thư mục đọc thêm DUY NHẤT là inbox ảnh Discord tải về (từ 2026-10-06 tri
# thức chỉ đọc qua MCP bap → Masterdata, role bap_doc; Read chỉ còn thư mục bot cho du-lieu/khuyen-mai.md),
# --settings bot-settings.json (allow/deny + hook), --permission-mode dontAsk VĨNH VIỄN.
DIR="${0:A:h:h}"
source "$DIR/mac/env.sh"
cd "$DIR"
INBOX="$HOME/.claude/channels/discord/inbox"; mkdir -p "$INBOX"
# MCP "bap" (tra đơn Shopee CHỈ ĐỌC + làm mới khuyến mại theo yêu cầu, spec docs/superpowers/specs/2026-10-05-bap-shopee-design.md). Sinh file mỗi lần
# start để đường dẫn tuyệt đối luôn đúng máy (file gitignore). Không cần --strict-mcp-config (cờ đó tắt plugin Discord).
print -r -- "{\"mcpServers\":{\"bap\":{\"command\":\"node\",\"args\":[\"$DIR/shopee/mcp.mjs\"]}}}" > "$DIR/shopee/mcp.json"
while true; do
  # Vá plugin Discord: thread do chính Bắp tạo không cần tag (mac/va-plugin.mjs). Trong vòng lặp vì plugin tự cập nhật
  # sẽ ghi đè bản vá; không vá được thì Bắp vẫn chạy, chỉ là trong thread phải tag như cũ.
  node "$DIR/mac/va-plugin.mjs" >> "$DIR/logs/va-plugin.log" 2>&1
  claude --channels plugin:discord@claude-plugins-official --model claude-sonnet-5-6 \
    --tools "WebSearch,Read,Glob,Grep" \
    --settings "$DIR/bot-settings.json" --add-dir "$INBOX" \
    --mcp-config "$DIR/shopee/mcp.json" \
    --permission-mode dontAsk
  echo "$(date '+%F %T') bot thoát (mã $?), chạy lại sau 15s..."
  sleep 15
done
