# Nạp bằng `source`. Cần: HOME, TEN, STATE (state Discord của agent, rỗng = bỏ kiểm a), LOCK (đường api.lock).
# Chỉ macOS: dùng `ps -Eww` (in biến môi trường sau lệnh). Linux không có -E → cần đọc /proc/<pid>/environ (chưa làm; chạy thật trên Mac mini).
song() { local s; s=$(ps -o stat= -p "$1" 2>/dev/null); [[ -n $s && $s != Z* ]] }
# pid sống của agent này: (a) env có DISCORD_STATE_DIR=<state> đúng nguyên giá trị (claude/bun, kể cả mồ côi) (b) args có "chay/api/agent.mjs <tên>"
# (không tính `--duong`) (c) pid trong api.lock. `ps` đệm pid bằng dấu cách đầu dòng → tách bằng read, KHÔNG dựa extendedglob.
conTienTrinh() {
  local l p rest v="$HOME/.claude/channels/$STATE"
  { ps -Eww -axo pid=,command= 2>/dev/null | while IFS= read -r l; do
      read -r p rest <<< "$l"
      [[ $p == <-> && $p != $$ ]] || continue
      [[ -n $STATE && $rest == *"DISCORD_STATE_DIR=$v"( *|) ]] && print $p
      [[ $rest == *" "*"chay/api/agent.mjs $TEN"( *|) || $rest == "chay/api/agent.mjs $TEN"( *|) ]] && print $p
    done
    [[ -f $LOCK ]] && p=$(<"$LOCK") && [[ $p == <-> ]] && print $p
  } | sort -un | while read -r p; do song $p && print $p; done
}
