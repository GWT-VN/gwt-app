#!/bin/zsh
# Giữ phiên một agent Discord sống (khuôn admin/mac/watchdog.sh). launchd (com.gwt.agent.<tên>) gọi lúc đăng nhập + mỗi 10 phút.
#   zsh chay/phien/watchdog-agent.sh <tên>
#   - Chưa có tmux "agent-<tên>"    → mở mới trong server tmux của launchd, chạy start-agent.sh.
#   - claude đang chạy + plugin lên → không làm gì.
#   - claude chạy > 2 phút mà plugin Discord (bun) chưa lên → KẸT ở hộp thoại: KHÔNG tắt, chỉ ghi log
#     (người vận hành `tmux attach -t agent-<tên>`; Ctrl+B rồi D để thoát mà phiên vẫn chạy).
TEN=$1
[[ $TEN =~ ^[a-z]+$ ]] || { echo "dùng: watchdog-agent.sh <tên agent>" >&2; exit 2 }
DIR="${0:A:h:h:h}"
source "$DIR/mac/env.sh"
mkdir -p "$DIR/logs"
ghi() { print -r -- "$(date '+%F %T') $*" >> "$DIR/logs/watchdog-agent.log" }
giay() { local t=${1// /} d=0; [[ $t == *-* ]] && { d=${t%%-*}; t=${t#*-} }; local -a p=(${(s.:.)t})
  (( ${#p} == 2 )) && p=(0 $p); print $(( d*86400 + 10#${p[1]}*3600 + 10#${p[2]}*60 + 10#${p[3]} )) }

if ! tmux has-session -t "=agent-$TEN" 2>/dev/null; then
  if tmux new-session -d -s "agent-$TEN" -c "$DIR" "$DIR/chay/phien/start-agent.sh" "$TEN" 2>>"$DIR/logs/watchdog-agent.log"; then ghi "mở tmux agent-$TEN"; exit 0; fi
  ghi "LỖI: không mở được tmux agent-$TEN (chưa cài tmux? xem dòng lỗi ngay trên)"; exit 1
fi
pane=$(tmux list-panes -t "=agent-$TEN" -F '#{pane_pid}' | head -1)
cl=$(pgrep -P "$pane" -x claude | head -1)
[[ -z $cl ]] && exit 0                       # start-agent.sh đang chờ giữa hai lần chạy
pgrep -P "$cl" bun >/dev/null && exit 0      # plugin Discord đã lên
(( $(giay "$(ps -o etime= -p $cl)") < 120 )) && exit 0
ghi "KẸT: claude $cl chạy > 2 phút mà plugin Discord chưa lên — tmux attach -t agent-$TEN để xem/trả lời hộp thoại"
