#!/bin/zsh
# Vòng lặp chạy phiên Claude "Admin" (sổ quỹ + chấm công, plugin Discord + MCP admin) trên Mac mini, BÊN TRONG tmux "admin"
# do watchdog.sh mở (khuôn NP). Đừng chạy tay từ SSH: SSH không mở được Keychain nên claude không đăng nhập được.
# Khoá quyền: --tools Read (chỉ để xem ảnh trong inbox), --settings bot-settings.json (allow đúng Discord + 8 lệnh admin,
# deny Bash/Write/Web…, hook chặn mention/file), --permission-mode dontAsk VĨNH VIỄN.
#   zsh admin/mac/start-bot.sh --in-mcp   → chỉ in mcp.json ra stdout rồi thoát (test + kiểm tay; không chạy claude)
ADMIN="${0:A:h:h}"   # :A = realpath (gỡ symlink) — guard main của mcp.mjs im lặng không chạy nếu gọi qua đường symlink
source "$ADMIN/mac/env.sh"
# Plugin Discord ưu tiên biến môi trường thật hơn file .env → biến sót (vd ~/.zshenv) sẽ đè token/access của Admin.
unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE
export DISCORD_STATE_DIR="$HOME/.claude/channels/discord-admin"
INBOX="$DISCORD_STATE_DIR/inbox"

# MCP admin: sinh mỗi lần start để đường dẫn tuyệt đối luôn đúng máy (file gitignore). CHỈ mang DISCORD_STATE_DIR + CHE_DO —
# bí mật do mcp.mjs tự nạp (napBiMat: ~/Bots/.secrets/admin.env + $DISCORD_STATE_DIR/.env), không bao giờ ghi vào đây.
# CHE_DO: ~/Bots/.secrets/admin.che-do, chỉ "nhap" | "that"; thiếu file / gõ khác → nhap (an toàn hơn ghi thật nhầm).
sinh_mcp() {
  local che_do f="$HOME/Bots/.secrets/admin.che-do"
  [[ -r $f ]] && che_do=$(<"$f")
  che_do=${che_do//[[:space:]]/}
  [[ $che_do == (nhap|that) ]] || che_do=nhap
  print -r -- "{\"mcpServers\":{\"admin\":{\"command\":\"node\",\"args\":[\"$ADMIN/mcp.mjs\"],\"env\":{\"DISCORD_STATE_DIR\":\"$DISCORD_STATE_DIR\",\"CHE_DO\":\"$che_do\"}}}}"
}
if [[ $1 == --in-mcp ]]; then sinh_mcp; exit 0; fi

mkdir -p "$INBOX"
sinh_mcp > "$ADMIN/bot/mcp.json"
export MCP_TOOL_TIMEOUT=360000   # lệnh ghi có thể chờ khoá chung (tối đa 5 phút trong khoa.mjs) — đừng để Claude cắt giữa chừng
cd "$ADMIN/bot"
# Chữ "Quét bù" phải khớp bot/CLAUDE.md ("Khi nhận prompt "Quét bù"…") — mac.test.mjs kiểm.
QUET_BU="Quét bù: gọi tin_chua_xu_ly_quy và tin_chua_xu_ly_cham_cong rồi xử lý từng tin theo CLAUDE.md. Sau đó chờ tin mới."
# Gửi "Quét bù" khi MCP admin + plugin Discord (bun) của claude này ĐÃ chạy. Truyền thẳng làm prompt đầu thì tới trước
# lúc MCP kết nối → bot báo "chưa có công cụ" và bỏ quét (NP đo 2026-10-06). Chờ tối đa 5 phút; +15s cho công cụ đăng ký.
gui_quet_bu() {
  local cl i
  for i in {1..60}; do
    sleep 5
    cl=$(pgrep -P $$ -x claude | head -1)   # $$ = shell chính (zsh giữ nguyên trong subshell) → claude của vòng này
    [[ -n $cl ]] && pgrep -P "$cl" -f "admin/mcp.mjs" >/dev/null && pgrep -P "$cl" bun >/dev/null || continue
    # Gõ chữ (-l: nguyên văn) rồi MỚI gửi Enter (C-m) sau 1s — gửi chung một lệnh thì Claude coi Enter là xuống dòng (NP đo).
    sleep 15; tmux send-keys -t admin -l "$QUET_BU"; sleep 1; tmux send-keys -t admin C-m; return
  done
}
while true; do
  gui_quet_bu &
  claude --channels plugin:discord@claude-plugins-official --model claude-sonnet-5-5 \
    --tools "Read" \
    --add-dir "$INBOX" \
    --settings bot-settings.json \
    --mcp-config mcp.json \
    --permission-mode dontAsk
  echo "$(date '+%F %T') phiên Admin thoát (mã $?), chạy lại sau 15s..."
  sleep 15
done
