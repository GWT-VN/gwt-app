#!/bin/zsh
# Tắt hẳn Bắp: gỡ watchdog trước (không thì 10 phút sau nó mở lại), rồi đóng tmux "bap".
# Bật lại: zsh mac/cai-launchd.sh
DIR="${0:A:h:h}"
source "$DIR/mac/env.sh"
launchctl bootout "gui/$(id -u)/com.gwt.bap.watchdog" 2>/dev/null
tmux kill-session -t bap 2>/dev/null
echo "Đã tắt Bắp (watchdog gỡ, tmux bap đóng)."
