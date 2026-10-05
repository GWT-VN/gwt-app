#!/bin/zsh
# Đồng bộ WIKI (bản chuẩn) → kho tri thức chatbot trên Masterdata. launchd com.gwt.wiki.dongbo gọi mỗi giờ qua chay-dinh-ky.sh.
# Plan GWT-ERP docs/superpowers/plans/2026-10-05-wiki-ban-chuan-tri-thuc.md (Task 7).
#   - Checkout ERP RIÊNG ~/Bots/GWT-ERP-dong-bo (bản sao gwt-discord-bot-erp của Bắp chỉ có 3 thư mục tài liệu).
#   - Chạy LUÔN mỗi giờ, không chờ "có commit mới": bài không đổi là no-op; lần trước lỗi (Ollama tắt…) thì lần này thử lại.
#   - Khoá service_role nằm ở ~/Bots/.secrets/erp-dong-bo.env (600) — Bắp bị deny đọc thư mục đó.
#   - Ollama (bge-m3) chạy nền bằng `brew services` (sh.brew.ollama). Cập nhật Ollama xong → chạy kiem-embed.mjs trước.
ERP="$HOME/Bots/GWT-ERP-dong-bo"
cd "$ERP" || { echo "{\"viec\":\"loi\",\"loi\":\"thiếu $ERP\"}"; exit 1 }
git pull --ff-only -q || echo '{"viec":"canh_bao","loi":"git pull lỗi — chạy với code hiện có"}'
# package-lock đổi → cài lại thư viện (npm ci chậm, chỉ chạy khi cần)
if [[ package-lock.json -nt node_modules/.package-lock.json ]]; then npm ci --silent || exit 1; fi
ENV_FILE="$HOME/Bots/.secrets/erp-dong-bo.env" exec npm run --silent dong-bo-wiki
