#!/bin/zsh
# Đọc/báo Pancake → Discord (spec GWT-ERP 2026-10-14-chatbot-pancake-doc-bao-design.md). launchd com.gwt.pancake mỗi phút.
# Dùng chung checkout ERP ~/Bots/GWT-ERP-dong-bo với job Wiki — KHÔNG git pull ở đây (job Wiki pull mỗi giờ; hai job
# cùng pull đụng khoá git). Bí mật ở ~/Bots/.secrets/erp-pancake.env (600, Bắp bị deny đọc).
ERP="$HOME/Bots/GWT-ERP-dong-bo"
cd "$ERP" || { echo "{\"viec\":\"loi\",\"loi\":\"thiếu $ERP\"}"; exit 1 }
export ENV_FILE="$HOME/Bots/.secrets/erp-pancake.env"
exec node --import tsx --import ./scripts/chatbot/_no-server-only.mjs scripts/chatbot/pancake-doc-bao.mjs "$@"
