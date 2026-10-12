#!/bin/zsh
# Giữ phiên Admin sống (khuôn NP). launchd (com.gwt.admin.watchdog) gọi lúc đăng nhập + mỗi 10 phút.
#   - Chưa có tmux "admin"          → mở mới, chạy start-bot.sh.
#   - claude đang chạy + plugin lên → không làm gì.
#   - claude chạy > 2 phút mà plugin Discord (bun) chưa lên → KẸT ở hộp thoại (thường là hỏi trust thư mục).
#     Mở lại cũng kẹt y vậy → KHÔNG tắt, chỉ ghi log: người vận hành `tmux attach -t admin` để trả lời
#     (Ctrl+B rồi D để thoát mà bot vẫn chạy).
ADMIN="${0:A:h:h}"
source "$ADMIN/mac/env.sh"
mkdir -p "$ADMIN/logs"
ghi() { print -r -- "$(date '+%F %T') $*" >> "$ADMIN/logs/watchdog.log" }
giay() { local t=${1// /} d=0; [[ $t == *-* ]] && { d=${t%%-*}; t=${t#*-} }; local -a p=(${(s.:.)t})
  (( ${#p} == 2 )) && p=(0 $p); print $(( d*86400 + 10#${p[1]}*3600 + 10#${p[2]}*60 + 10#${p[3]} )) }

# Dọn ảnh plugin tải về inbox quá 7 ngày — chứng từ chính thức đã nằm trên Drive. Ổ Mac mini còn ít chỗ.
find "$HOME/.claude/channels/discord-admin/inbox" -type f -mtime +7 -delete 2>/dev/null
if ! tmux has-session -t admin 2>/dev/null; then
  if tmux new-session -d -s admin -c "$ADMIN" "$ADMIN/mac/start-bot.sh" 2>>"$ADMIN/logs/watchdog.log"; then ghi "mở tmux admin"; exit 0; fi
  ghi "LỖI: không mở được tmux admin (chưa cài tmux? xem dòng lỗi ngay trên)"; exit 1
fi
pane=$(tmux list-panes -t admin -F '#{pane_pid}' | head -1)
cl=$(pgrep -P "$pane" -x claude | head -1)
[[ -z $cl ]] && exit 0                       # start-bot.sh đang chờ 15s giữa hai lần chạy
pgrep -P "$cl" bun >/dev/null && exit 0      # plugin Discord đã lên
(( $(giay "$(ps -o etime= -p $cl)") < 120 )) && exit 0
ghi "KẸT: claude $cl chạy > 2 phút mà plugin Discord chưa lên — tmux attach -t admin để xem/trả lời hộp thoại"
