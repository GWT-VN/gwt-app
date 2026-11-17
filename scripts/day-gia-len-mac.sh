#!/bin/sh
# Đẩy shopee/gia-plan.json (plan giá từ artifact "Bảng giá Shopee – Facebook") lên Mac mini, rồi xuất lại
# du-lieu/khuyen-mai.md ngay để Bắp trả lời theo bản mới (không chờ lịch 2 giờ). Bản tin đơn đọc file mới từ lượt sau.
# Chạy trên máy Windows (Git Bash) sau `node shopee/xuat-plan.mjs …`. Cần SSH bằng khoá vào Mac mini qua Tailscale.
# gia-plan.json không nằm trong git nên KHÔNG cần git pull trên Mac mini cho việc đổi giá.
set -e
MAC=${BAP_MAC:-gwtai@100.124.102.125}
cd "$(dirname "$0")/.."
node -e "const p=JSON.parse(require('fs').readFileSync('shopee/gia-plan.json','utf8')); if(!p.may?.length||!p.loi?.length||!p.may[0].trang_thai) throw new Error('gia-plan.json thiếu dòng hoặc bản cũ: chạy lại xuat-plan.mjs')"
scp -q shopee/gia-plan.json "$MAC:Bots/gwt-discord-bot/shopee/gia-plan.json.tmp"
ssh "$MAC" 'cd ~/Bots/gwt-discord-bot && mv shopee/gia-plan.json.tmp shopee/gia-plan.json && .venv/bin/python scripts/xuat-khuyen-mai.py'
