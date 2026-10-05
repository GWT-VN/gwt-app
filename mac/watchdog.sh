#!/bin/zsh
# Giữ Bắp sống — thay autostart.ps1. launchd (com.gwt.bap.watchdog) gọi lúc đăng nhập + mỗi 10 phút.
#   - Chưa có tmux "bap"            → mở mới, chạy start-bot.sh.
#   - claude đang chạy + plugin lên → không làm gì.
#   - claude chạy > 2 phút mà plugin Discord (bun) chưa lên → KẸT ở hộp thoại (thường là hỏi trust thư mục).
#     Windows mở lại bằng cửa sổ HIỆN cho người trả lời; Mac không có cửa sổ cho tmux nền, mở lại cũng kẹt y vậy →
#     KHÔNG tắt, chỉ ghi log: người vận hành `tmux attach -t bap` để trả lời (Ctrl+B rồi D để thoát mà bot vẫn chạy).
DIR="${0:A:h:h}"
source "$DIR/mac/env.sh"
mkdir -p "$DIR/logs"
ghi() { print -r -- "$(date '+%F %T') $*" >> "$DIR/logs/watchdog.log" }
giay() { local t=${1// /} d=0; [[ $t == *-* ]] && { d=${t%%-*}; t=${t#*-} }; local -a p=(${(s.:.)t})
  (( ${#p} == 2 )) && p=(0 $p); print $(( d*86400 + 10#${p[1]}*3600 + 10#${p[2]}*60 + 10#${p[3]} )) }

if ! tmux has-session -t bap 2>/dev/null; then
  if tmux new-session -d -s bap -c "$DIR" "$DIR/mac/start-bot.sh" 2>>"$DIR/logs/watchdog.log"; then ghi "mở tmux bap"; exit 0; fi
  ghi "LỖI: không mở được tmux bap (chưa cài tmux? xem dòng lỗi ngay trên)"; exit 1
fi
pane=$(tmux list-panes -t bap -F '#{pane_pid}' | head -1)
cl=$(pgrep -P "$pane" -x claude | head -1)
[[ -z $cl ]] && exit 0                       # start-bot.sh đang chờ 15s giữa hai lần chạy
pgrep -P "$cl" bun >/dev/null && exit 0      # plugin Discord đã lên
(( $(giay "$(ps -o etime= -p $cl)") < 120 )) && exit 0
ghi "KẸT: claude $cl chạy > 2 phút mà plugin Discord chưa lên — tmux attach -t bap để xem/trả lời hộp thoại"
