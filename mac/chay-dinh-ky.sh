#!/bin/zsh
# launchd gọi: zsh mac/chay-dinh-ky.sh erp|khuyenmai|shopee|wiki
#   erp       → scripts/cap-nhat-erp.py (mỗi giờ; python hệ thống, không cần thư viện ngoài)
#   khuyenmai → scripts/xuat-khuyen-mai.py (mỗi 2 giờ; venv .venv có gspread + google-auth)
#   shopee    → shopee/ban-tin.mjs (7h + 18h; bản tin đơn Shopee vào #e-com)
#   wiki      → mac/dong-bo-wiki.sh (mỗi giờ; đồng bộ wiki → kho tri thức chatbot trên Masterdata)
DIR="${0:A:h:h}"
source "$DIR/mac/env.sh"
cd "$DIR"
case "$1" in
  erp)       exec /usr/bin/python3 scripts/cap-nhat-erp.py ;;
  khuyenmai) exec "$DIR/.venv/bin/python" scripts/xuat-khuyen-mai.py ;;
  shopee)    exec node shopee/ban-tin.mjs ;;
  wiki)      exec /bin/zsh mac/dong-bo-wiki.sh ;;
  *)         echo "dùng: chay-dinh-ky.sh erp|khuyenmai|shopee|wiki" >&2; exit 2 ;;
esac
