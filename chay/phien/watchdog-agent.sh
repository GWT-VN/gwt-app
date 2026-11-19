#!/bin/zsh
# Giữ phiên một agent Discord sống (khuôn admin/mac/watchdog.sh). launchd (com.gwt.agent.<tên>) gọi lúc đăng nhập + mỗi 10 phút.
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
# Một token = một kết nối Gateway: đổi đường thì tắt HẲN phiên cũ, chờ tiến trình cũ chết, rồi mới mở loại mới.
# Rào chung: TRƯỚC MỌI lần mở phiên, conTienTrinh liệt kê tiến trình còn sống của agent này TOÀN MÁY (kể cả mồ côi sau kill-session/kickstart) → còn thì không mở gì.
DU=$(node "$DIR/chay/api/agent.mjs" --duong "$TEN" 2>>"$DIR/logs/watchdog-agent.log")
if [[ $DU == phien ]]; then   # agent không có cấu hình phiên (vd Dâu) thì không có đường lùi: ở lại api
  node "$DIR/chay/phien/agent.mjs" cau-hinh-phien "$TEN" >/dev/null 2>&1; (( $? == 3 )) && { ghi "agent $TEN chưa có cấu hình phiên — bỏ đường phien, giữ api"; DU=api }
fi
STATE=$(node "$DIR/chay/phien/agent.mjs" state "$TEN" 2>/dev/null)
LOCK="$HOME/Bots/agent-$TEN/api.lock"
song() { local s; s=$(ps -o stat= -p "$1" 2>/dev/null); [[ -n $s && $s != Z* ]] }
# pid sống của agent này: (a) env có DISCORD_STATE_DIR=<state> đúng nguyên giá trị (claude/bun, kể cả mồ côi) (b) args có "chay/api/agent.mjs <tên>" (c) pid trong api.lock
conTienTrinh() {
  local l p v="$HOME/.claude/channels/$STATE"
  { ps -Eww -axo pid=,command= 2>/dev/null | while IFS= read -r l; do
      p=${${l## #}%% *}; [[ $p == <-> && $p != $$ ]] || continue
      [[ -n $STATE && $l == *"DISCORD_STATE_DIR=$v"( *|) ]] && print $p
      [[ $l == *" "*"chay/api/agent.mjs $TEN"( *|) && $l != *"agent.mjs --duong"* ]] && print $p
    done
    [[ -f $LOCK ]] && p=$(<"$LOCK") && [[ $p == <-> ]] && print $p
  } | sort -un | while read -r p; do song $p && print $p; done
}
mo() {   # mo api|phien — KẸT (còn tiến trình cũ) cũng trả 0: không mở gì, nhịp sau thử lại
  local -a cmd pids; [[ $1 == api ]] && cmd=("$DIR/chay/api/chay-api.sh" "$TEN") || cmd=("$DIR/chay/phien/start-agent.sh" "$TEN")
  pids=($(conTienTrinh))
  if (( ${#pids} )); then ghi "KẸT: còn tiến trình của agent $TEN: ${pids}"; return 0; fi
  [[ -f $LOCK ]] && rm -f "$LOCK"   # khoá mồ côi (pid chết — conTienTrinh đã lọc người sống)
  if tmux new-session -d -s "agent-$TEN" -c "$DIR" -e "GWT_DUONG=$1" $cmd 2>>"$DIR/logs/watchdog-agent.log"; then ghi "mở tmux agent-$TEN (đường $1)"; return 0; fi
  ghi "LỖI: không mở được tmux agent-$TEN (chưa cài tmux? xem dòng lỗi ngay trên)"; return 1
}

if ! tmux has-session -t "=agent-$TEN" 2>/dev/null; then
  [[ $DU == api ]] && K=api || K=phien   # đường rỗng/lạ: mở phien, start-agent.sh tự từ chối + ghi log
  mo $K; exit $?
fi
KD=$(tmux show-environment -t "=agent-$TEN" GWT_DUONG 2>/dev/null); KD=${KD#GWT_DUONG=}
[[ $KD == api ]] || KD=phien
if [[ $DU != api && $DU != phien ]]; then
  ghi "đường hiệu lực không đọc được/lạ ('${DU:-?}') — giữ nguyên phiên agent-$TEN ($KD)"; exit 0
fi
if [[ $DU != $KD ]]; then
  ghi "đổi đường agent-$TEN: $KD → $DU"
  tmux kill-session -t "=agent-$TEN"
  for ((i = 0; i < 60; i++)); do
    [[ -z $(conTienTrinh) ]] && break
    sleep 1
  done
  pids=($(conTienTrinh))
  if (( ${#pids} )); then ghi "KẸT đổi đường agent-$TEN: còn tiến trình của agent $TEN: ${pids} sau 60s — không mở $DU (nhịp sau vẫn chặn tới khi chúng hết)"; exit 0; fi
  mo $DU; exit $?
fi
[[ $KD == api ]] && exit 0                  # chay-api.sh tự giữ vòng; watchdog chỉ canh loại
pane=$(tmux list-panes -t "=agent-$TEN" -F '#{pane_pid}' | head -1)
cl=$(pgrep -P "$pane" -x claude | head -1)
[[ -z $cl ]] && exit 0                       # start-agent.sh đang chờ giữa hai lần chạy
pgrep -P "$cl" bun >/dev/null && exit 0      # plugin Discord đã lên
(( $(giay "$(ps -o etime= -p $cl)") < 120 )) && exit 0
ghi "KẸT: claude $cl chạy > 2 phút mà plugin Discord chưa lên — tmux attach -t agent-$TEN để xem/trả lời hộp thoại"
