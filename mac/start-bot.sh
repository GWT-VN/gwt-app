#!/bin/zsh
# Vòng lặp chạy Bắp (Claude Code + plugin Discord) trên Mac mini. Chạy BÊN TRONG tmux "bap" do watchdog.sh mở —
# đừng chạy tay từ phiên SSH: SSH không mở được Keychain nên claude không đăng nhập được (đo 2026-10-05).
# Khoá quyền y như bản Windows (RUNBOOK "Luật cứng"): --tools chỉ WebSearch+Read/Glob/Grep, --add-dir đúng 3 thư mục
# tri thức, --settings bot-settings.json (allow/deny + hook), --permission-mode dontAsk VĨNH VIỄN.
DIR="${0:A:h:h}"
source "$DIR/mac/env.sh"
ERP="${DIR:h}/gwt-discord-bot-erp"
cd "$DIR"
while true; do
  claude --channels plugin:discord@claude-plugins-official --model claude-sonnet-5-5 \
    --tools "WebSearch,Read,Glob,Grep" \
    --add-dir "$ERP/docs/chatbot-knowledge" "$ERP/docs/chatbot-product-docs" "$ERP/lib/wiki/noi-dung" \
    --settings "$DIR/bot-settings.json" \
    --permission-mode dontAsk
  echo "$(date '+%F %T') bot thoát (mã $?), chạy lại sau 15s..."
  sleep 15
done
