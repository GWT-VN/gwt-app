#!/bin/zsh
# Vòng lặp chạy bộ chạy API của một agent Discord BÊN TRONG tmux "agent-<tên>" do watchdog-agent.sh mở (khuôn start-agent.sh).
#   zsh chay/api/chay-api.sh <tên>
# Mã thoát của agent.mjs: 0/1 → đọc lại đường hiệu lực, hết là 'api' thì DỪNG (watchdog mở loại đúng ở nhịp sau); 3 → bản khác giữ api.lock, DỪNG;
# 4 → Gateway đóng hẳn, lùi nhịp gấp đôi (trần 3600s); khác → lùi nhịp như start-agent (chạy ≥600s thì về 15s).
TEN=$1
[[ $TEN =~ ^[a-z]+$ ]] || { echo "dùng: chay-api.sh <tên agent>" >&2; exit 2 }
REPO="${0:A:h:h:h}"
source "$REPO/mac/env.sh"
AGM="$REPO/chay/api/agent.mjs"
mkdir -p "$REPO/logs"
ghi() { print -r -- "$(date '+%F %T') $*" >> "$REPO/logs/agent-$TEN.log" }
cd "$REPO"
cho=15
while true; do
  bd=$SECONDS
  node "$AGM" "$TEN"
  ma=$?
  case $ma in
    3) ghi "chay-api $TEN: đã có bản khác giữ api.lock — dừng vòng, không chạy lại"; exit 0 ;;
    0|1) DU=$(node "$AGM" --duong "$TEN" 2>/dev/null)
         if [[ $DU == phien ]]; then   # agent không có cấu hình phiên (vd Dâu) thì không có đường lùi: bỏ file duong phien|…, thử lại API
           if ! node "$REPO/chay/phien/agent.mjs" cau-hinh-phien "$TEN" >/dev/null 2>&1; then   # khác 0 (không có HOẶC không đọc được) = không lùi: fail closed
             rm -f "$HOME/Bots/agent-$TEN/duong"; ghi "chay-api $TEN: chưa có cấu hình phiên — bỏ đường phien, thử lại API"; DU=api; fi
         fi
         [[ $DU == api ]] || { ghi "chay-api $TEN: thoát mã $ma, đường hiệu lực '${DU:-?}' ≠ api — dừng vòng"; exit 0 } ;;
  esac
  if (( ma == 4 )); then (( cho = cho * 2 > 3600 ? 3600 : cho * 2 ))
  elif (( SECONDS - bd >= 600 )); then cho=15
  else (( cho = cho * 2 > 3600 ? 3600 : cho * 2 )); fi
  ghi "chay-api $TEN: thoát (mã $ma), chạy lại sau ${cho}s"
  sleep $cho
done
