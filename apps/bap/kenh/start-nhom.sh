#!/bin/zsh
# Vòng lặp chạy phiên Bắp NHÓM công việc (một phiên, nhiều kênh — kenh/nhom-cv.json) BÊN TRONG tmux "nhomcv" do
# mac/chay-dinh-ky.sh nhomcv mở. Khuôn kenh/start-kenh.sh: cùng token Bắp, DISCORD_STATE_DIR riêng (discord-nhom-cv), cùng
# khoá quyền (--tools WebSearch+Read trong thư mục phiên, kenh/bot-settings.json, dontAsk VĨNH VIỄN). Đừng chạy tay từ SSH.
REPO="${0:A:h:h}"
source "$REPO/mac/env.sh"
unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE
export DISCORD_STATE_DIR="$HOME/.claude/channels/discord-nhom-cv" BAP_REPO="$REPO"
KD="$HOME/Bots/bap-kenh/nhom-cv"
mkdir -p "$REPO/logs" "$DISCORD_STATE_DIR/inbox"
cho=15
while true; do
  # Dựng lại state + thư mục mỗi lần (đổi nhom-cv.json là lần chạy sau có hiệu lực); không xoá nhớ/tasklist cũ.
  node "$REPO/kenh/nhom-cv.mjs" mo || { sleep 60; continue }
  IDS=$(node "$REPO/kenh/nhom-cv.mjs" kenh-ids)
  print -r -- "{\"mcpServers\":{\"kenh\":{\"command\":\"node\",\"args\":[\"$REPO/shopee/mcp-kenh.mjs\"],\"env\":{\"KENH_IDS\":\"$IDS\",\"KENH_DIR\":\"$KD\"}}}}" > "$DISCORD_STATE_DIR/mcp.json"
  cp "$REPO/kenh/huong-dan-nhom.md" "$KD/huong-dan.md"
  cd "$KD"
  node "$REPO/mac/va-plugin.mjs" >> "$REPO/logs/va-plugin.log" 2>&1
  bd=$SECONDS
  claude --channels plugin:discord@claude-plugins-official --model claude-sonnet-5-6 \
    --tools "WebSearch,Read" \
    --settings "$REPO/kenh/bot-settings.json" --add-dir "$DISCORD_STATE_DIR/inbox" \
    --mcp-config "$DISCORD_STATE_DIR/mcp.json" \
    --permission-mode dontAsk
  ma=$?
  # Giãn chờ như start-kenh.sh: mỗi lần chạy = 1 IDENTIFY gateway, Discord ~1000 lần/24h/TOKEN dùng chung mọi phiên Bắp.
  if (( SECONDS - bd >= 600 )); then cho=15; else (( cho = cho * 2 > 3600 ? 3600 : cho * 2 )); fi
  echo "$(date '+%F %T') phiên nhóm thoát (mã $ma), chạy lại sau ${cho}s..."
  sleep $cho
done
