#!/bin/zsh
# launchd gọi: zsh mac/chay-dinh-ky.sh erp|khuyenmai|shopee|wiki|ton|tuan|gia|troly|pancake|kenh|tondb|khonx|khohcm|saoluu|nhoquet|nhorasoat
#   erp       → scripts/cap-nhat-erp.py (mỗi giờ; python hệ thống, không cần thư viện ngoài)
#   khuyenmai → scripts/xuat-khuyen-mai.py (mỗi 2 giờ; venv .venv có gspread + google-auth)
#   shopee    → shopee/ban-tin.mjs (7h + 18h; bản tin đơn Shopee vào #e-com)
#   wiki      → mac/dong-bo-wiki.sh (mỗi giờ; đồng bộ wiki → kho tri thức chatbot trên Masterdata)
#   ton       → shopee/dinh-ky.mjs ton (8:00 mỗi ngày; cảnh báo tồn kho Shopee — đang thử ở #bắp-team)
#   tuan      → shopee/dinh-ky.mjs tuan (8:00 thứ Hai; báo cáo tuần trước — đang thử ở #bắp-team)
#   gia       → shopee/dinh-ky.mjs gia (mỗi ngày một lần; script tự lọc ngày sale rồi đăng giá Shopee 4 máy vào #bắp-team)
#   troly     → giữ tmux "troly" chạy tro-ly/worker.mjs (mỗi phút; trợ lý nội bộ ERP). Worker PHẢI chạy trong tmux như
#               Bắp: đo 2026-10-08, claude -p chạy thẳng dưới launchd (không TTY) treo ngay sau "MDM settings load".
#   pancake   → mac/pancake-doc-bao.sh (mỗi phút; đọc/báo Pancake → Discord)
#   kenh      → kenh/phat-hien.mjs (mỗi 2 phút; Bắp vào kênh mới → mở phiên riêng tmux kenh-bap-<id>, giữ sống các phiên đó)
#   tondb     → shopee/ton-db.mjs (mỗi 15 phút; ảnh tồn Shopee → Masterdata sales.shopee_stocks cho chatbot GWT-ERP)
#   nhomcv    → giữ tmux "nhomcv" (phiên Bắp nhóm công việc, kenh/start-nhom.sh) + "nhomcv-bao" (tin riêng 8h/17h,
#               kenh/nhom-cv.mjs bao --lich mỗi phút; claude -p phải chạy trong tmux như troly). Gọi kèm sau "kenh".
#   nhoquet   → chay/api/quet-kenh.mjs (8h, 17h; Nho đọc tin mới các kênh nhóm công việc (Haiku 5.5 lọc, Sonnet 5.5 phân loại), báo #bắp-team)
#               rồi riêng 8h: chay/api/nhac-viec.mjs (Bắp nhắc việc từng nhóm, tag người được giao)
#   saoluu    → mac/sao-luu.sh (02:30 mỗi ngày; tar bộ nhớ kênh + trạng thái → ~/Bots/.sao-luu-dem, giữ 14 bản)
#   khonx     → admin/kho/nx-chay.mjs theo-doi (launchd mỗi 5 phút; bên trong lặp mỗi 20 giây: kênh kho → sổ + ✅/⏳/❌ → Sheet, chỉ ghi tab đổi)
#   khohcm    → admin/kho/hcm-chay.mjs luot (mỗi 15 phút; lượt đọc Eton → sổ HCM → tin thông báo, báo lỗi qua Bắp)
DIR="${0:A:h:h}"
source "$DIR/mac/env.sh"
cd "$DIR"
case "$1" in
  erp)       exec /usr/bin/python3 scripts/cap-nhat-erp.py ;;
  khuyenmai) exec "$DIR/.venv/bin/python" scripts/xuat-khuyen-mai.py ;;
  shopee)    exec node shopee/ban-tin.mjs ;;
  wiki)      exec /bin/zsh mac/dong-bo-wiki.sh ;;
  ton)       exec node shopee/dinh-ky.mjs ton ;;
  tuan)      exec node shopee/dinh-ky.mjs tuan ;;
  gia)       exec node shopee/dinh-ky.mjs gia ;;
  troly)     tmux has-session -t troly 2>/dev/null || exec tmux new-session -d -s troly -c "$DIR" \
               ". mac/env.sh; while true; do node tro-ly/worker.mjs >> logs/com.gwt.troly.log 2>&1; sleep 5; done" ;;
  pancake)   exec /bin/zsh mac/pancake-doc-bao.sh ;;
  kenh)      node kenh/phat-hien.mjs; exec /bin/zsh mac/chay-dinh-ky.sh nhomcv ;;
  nhomcv)    if node kenh/nhom-cv.mjs nghe-bat; then
               tmux has-session -t '=nhomcv' 2>/dev/null || tmux new-session -d -s nhomcv -c "$DIR" "/bin/zsh '$DIR/kenh/start-nhom.sh'"
             else tmux kill-session -t '=nhomcv' 2>/dev/null; fi
             tmux has-session -t '=nhomcv-bao' 2>/dev/null || tmux new-session -d -s nhomcv-bao -c "$DIR" \
               ". mac/env.sh; while true; do node kenh/nhom-cv.mjs bao --lich >> logs/nhomcv-bao.log 2>&1; sleep 60; done" ;;
  tondb)     exec node shopee/ton-db.mjs ;;
  nhoquet)   node chay/api/quet-kenh.mjs; exec node chay/api/nhac-viec.mjs ;;   # Bắp nhắc việc SAU khi Nho quét xong; nhac-viec tự bỏ lượt chiều + chỉ một lần/ngày
  nhorasoat) exec node chay/api/quet-kenh.mjs --ra-soat ;;   # 7h thứ Hai: Nho rà soát sổ tuần
  saoluu)    exec /bin/zsh mac/sao-luu.sh ;;
  khonx)     exec node admin/kho/nx-chay.mjs theo-doi --trong 3600 ;;   # thường trực (KeepAlive): vòng 1 giờ, lượt 20 giây; thoát thì launchd chạy lại sau 10 giây
  khohcm)    exec node admin/kho/hcm-chay.mjs luot ;;
  *)         echo "dùng: chay-dinh-ky.sh erp|khuyenmai|shopee|wiki|ton|tuan|gia|troly|pancake|kenh|nhomcv|tondb|khonx|khohcm|saoluu|nhoquet|nhorasoat" >&2; exit 2 ;;
esac
