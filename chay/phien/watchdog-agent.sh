#!/bin/zsh
# Giữ phiên một agent Discord con_song (khuôn admin/mac/watchdog.sh). launchd (com.gwt.agent.<tên>) gọi lúc đăng nhập + mỗi 10 phút.
#   zsh chay/phien/watchdog-agent.sh <tên>
#   - Chưa có tmux "agent-<tên>"    → mở mới trong server tmux của launchd: đường api → chay/api/chay-api.sh, phien → start-agent.sh.
#   - Đường hiệu lực khác loại đang chạy → đổi đường an toàn (xem dưới).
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

# Đường hiệu lực do chay/api/agent.mjs --duong tính (file ~/Bots/agent-<tên>/duong → duong_chay); KHÔNG tự đọc file duong ở đây.
# Loại phiên đang chạy ghi ở biến môi trường phiên tmux GWT_DUONG (tmux ≥ 3.2: new-session -e). Phiên mở từ trước bản này không có biến = phien.
# Một token = một kết nối Gateway: đổi đường thì tắt HẲN phiên cũ, chờ tiến trình cũ chết, rồi mới mở loại mới. Không bao giờ hai loại cùng con_song.
DU=$(node "$DIR/chay/api/agent.mjs" --duong "$TEN" 2>>"$DIR/logs/watchdog-agent.log")
LOCK="$HOME/Bots/agent-$TEN/api.lock"
song() { local s; s=$(ps -o stat= -p "$1" 2>/dev/null); [[ -n $s && $s != Z* ]] }
con() { local p; for p in $(pgrep -P "$1" 2>/dev/null); do print $p; con $p; done }
khoa_song() { local p; [[ -f $LOCK ]] && p=$(<"$LOCK") && [[ $p == <-> ]] && song "$p" && print $p }
mo() {   # mo api|phien
  local -a cmd; [[ $1 == api ]] && cmd=("$DIR/chay/api/chay-api.sh" "$TEN") || cmd=("$DIR/chay/phien/start-agent.sh" "$TEN")
  if [[ $1 == phien ]] && [[ -n $(khoa_song) ]]; then ghi "KẸT đổi đường: api.lock còn pid con_song $(khoa_song) — không mở phiên agent-$TEN"; return 1; fi
  if tmux new-session -d -s "agent-$TEN" -c "$DIR" -e "GWT_DUONG=$1" $cmd 2>>"$DIR/logs/watchdog-agent.log"; then ghi "mở tmux agent-$TEN (đường $1)"; return 0; fi
  ghi "LỖI: không mở được tmux agent-$TEN (chưa cài tmux? xem dòng lỗi ngay trên)"; return 1
}

if ! tmux has-session -t "=agent-$TEN" 2>/dev/null; then
  [[ $DU == api ]] && K=api || K=phien   # đường rỗng/lạ: mở phien, start-agent.sh tự từ chối + ghi log
  mo $K && exit 0 || exit 1
fi
KD=$(tmux show-environment -t "=agent-$TEN" GWT_DUONG 2>/dev/null); KD=${KD#GWT_DUONG=}
[[ $KD == api ]] || KD=phien
if [[ $DU != api && $DU != phien ]]; then
  ghi "đường hiệu lực không đọc được/lạ ('${DU:-?}') — giữ nguyên phiên agent-$TEN ($KD)"; exit 0
fi
if [[ $DU != $KD ]]; then
  ghi "đổi đường agent-$TEN: $KD → $DU"
  pane=$(tmux list-panes -t "=agent-$TEN" -F '#{pane_pid}' | head -1)
  pids=(${pane:+$pane $(con $pane)} $(khoa_song))   # cả tiến trình giữ api.lock còn con_song: chưa chết thì chưa được mở loại kia
  tmux kill-session -t "=agent-$TEN"
  for ((i = 0; i < 60; i++)); do
    con_song=0; for p in $pids; do song $p && con_song=1; done
    (( con_song )) || break
    sleep 1
  done
  con_song=0; for p in $pids; do song $p && con_song=1; done
  if (( con_song )); then ghi "KẸT đổi đường agent-$TEN: tiến trình cũ còn con_song sau 60s — không mở $DU (xem ps; tắt tay rồi chờ nhịp sau)"; exit 0; fi
  p=$(<"$LOCK" 2>/dev/null); [[ -f $LOCK ]] && ! song "$p" && rm -f "$LOCK"   # khoá mồ côi
  mo $DU && exit 0 || exit 1
fi
[[ $KD == api ]] && exit 0                  # chay-api.sh tự giữ vòng; watchdog chỉ canh loại
pane=$(tmux list-panes -t "=agent-$TEN" -F '#{pane_pid}' | head -1)
cl=$(pgrep -P "$pane" -x claude | head -1)
[[ -z $cl ]] && exit 0                       # start-agent.sh đang chờ giữa hai lần chạy
pgrep -P "$cl" bun >/dev/null && exit 0      # plugin Discord đã lên
(( $(giay "$(ps -o etime= -p $cl)") < 120 )) && exit 0
ghi "KẸT: claude $cl chạy > 2 phút mà plugin Discord chưa lên — tmux attach -t agent-$TEN để xem/trả lời hộp thoại"
