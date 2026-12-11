#!/usr/bin/env bash
# Deploy bot Pancake lên Mac mini — LUÔN từ rework/v2.0.0 (anh Dũng chốt 11/12/2026).
# Chạy ở máy dev, trong một checkout đang đứng đúng origin/rework/v2.0.0 (có node_modules):
#   git fetch origin && git checkout --detach origin/rework/v2.0.0 && bash apps/web/scripts/pancake-deploy.sh
# Test bot phải xanh mới đẩy. Mac mini không có quyền GitHub → đẩy qua repo trần ~/Bots/gwt-app.git.
set -euo pipefail
MAY=gwtai@bella-mac-mini.tail0de2dd.ts.net
NHANH=rework/v2.0.0
cd "$(git rev-parse --show-toplevel)"

git fetch -q origin "$NHANH"
MOI=$(git rev-parse "origin/$NHANH")
[ "$(git rev-parse HEAD)" = "$MOI" ] || { echo "❌ HEAD không phải origin/$NHANH ($MOI). Chạy: git checkout --detach origin/$NHANH"; exit 1; }

echo "▶ Test bot…"
(cd apps/web && npx vitest run lib/chatbot/pancake --reporter=dot)

git push -q "ssh://$MAY/Users/gwtai/Bots/gwt-app.git" "$MOI:refs/heads/$NHANH"
# Mac mini chỉ cài @supabase/supabase-js — đổi phiên bản thì dừng, cài tay trước (npm i --no-save @supabase/supabase-js@<bản>).
ssh "$MAY" "set -e; export PATH=/opt/homebrew/bin:\$PATH; cd ~/Bots/gwt-app
  [ -z \"\$(git status --porcelain --untracked-files=no)\" ] || { echo '❌ Mac mini có file sửa tay — dừng'; exit 1; }
  git fetch -q origin
  CU=\$(git rev-parse HEAD)
  if git diff \$CU $MOI -- apps/web/package.json | grep -q supabase-js; then echo '❌ supabase-js đổi phiên bản — cài trên Mac mini trước'; exit 1; fi
  git checkout -q -B $NHANH $MOI
  echo \"✅ Mac mini: \$CU → \$(git log --oneline -1)\"
  echo \"   Lùi: ssh $MAY 'cd ~/Bots/gwt-app && git checkout -q -B $NHANH \$CU'\""
