#!/bin/zsh
# Đồng bộ WIKI (bản chuẩn) → kho tri thức chatbot trên Masterdata. Plan GWT-ERP 2026-10-05-wiki-ban-chuan-tri-thuc (Task 7).
#   zsh mac/dong-bo-wiki.sh           CHỮ: mọi bài vào knowledge_docs (Bắp đọc) + gỡ chunk bài không còn cho khách.
#                                     Không nhúng, không cần Ollama. launchd com.gwt.wiki.dongbo chạy kiểu này mỗi giờ.
#   zsh mac/dong-bo-wiki.sh --nhung   ĐẦY ĐỦ: tự bật `ollama serve`, nhúng bài hạng A khu cho khách đã đổi, xong TẮT Ollama.
#                                     Chạy tay khi log giờ báo "cho_nhung" (chủ dự án 2026-10-06: Ollama không chạy thường trực).
# Checkout ERP riêng ~/Bots/GWT-ERP-dong-bo; khoá service_role ở ~/Bots/.secrets/erp-dong-bo.env (600, Bắp bị deny đọc).
ERP="$HOME/Bots/GWT-ERP-dong-bo"
cd "$ERP" || { echo "{\"viec\":\"loi\",\"loi\":\"thiếu $ERP\"}"; exit 1 }
git pull --ff-only -q || echo '{"viec":"canh_bao","loi":"git pull lỗi — chạy với code hiện có"}'
# package-lock đổi → cài lại thư viện (npm ci chậm, chỉ chạy khi cần)
if [[ package-lock.json -nt node_modules/.package-lock.json ]]; then npm ci --silent || exit 1; fi
export ENV_FILE="$HOME/Bots/.secrets/erp-dong-bo.env"

if [[ $1 != --nhung ]]; then
  npm run --silent dong-bo-wiki -- --chi-chu
  exit $?
fi

# --nhung: Ollama đang chạy sẵn (ai đó bật tay) thì dùng luôn và KHÔNG tắt; tự bật thì tự tắt, kể cả khi lỗi.
OLLAMA_PID=""
if ! curl -s -m 2 -o /dev/null http://127.0.0.1:11434/api/version; then
  ollama serve > /tmp/ollama-dong-bo.log 2>&1 &
  OLLAMA_PID=$!
  trap '[[ -n $OLLAMA_PID ]] && kill $OLLAMA_PID 2>/dev/null' EXIT INT TERM
  for i in {1..30}; do curl -s -m 2 -o /dev/null http://127.0.0.1:11434/api/version && break; sleep 1; done
fi
npm run --silent dong-bo-wiki
