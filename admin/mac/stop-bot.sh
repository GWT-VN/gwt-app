#!/bin/zsh
# Tắt hẳn phiên Admin: gỡ watchdog trước (không thì 10 phút sau nó mở lại), rồi đóng tmux "admin".
# Job định kỳ (sổ quỹ, chấm công) KHÔNG tắt theo — chúng không cần phiên. Gỡ hết lịch: zsh admin/mac/cai-launchd.sh go
# Bật lại: zsh admin/mac/cai-launchd.sh
ADMIN="${0:A:h:h}"
source "$ADMIN/mac/env.sh"
launchctl bootout "gui/$(id -u)/com.gwt.admin.watchdog" 2>/dev/null
tmux kill-session -t admin 2>/dev/null
echo "Đã tắt phiên Admin (watchdog gỡ, tmux admin đóng)."
