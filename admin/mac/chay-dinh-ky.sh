#!/bin/zsh
# launchd gọi: zsh admin/mac/chay-dinh-ky.sh soquy|soquy-bu|chamcong — thay 2 workflow GitHub của GWT-Admin-Portal:
#   soquy    (20:30)          → node xet-duyet-chi-phi/scanner.mjs --days=7              (bots-so-tien.yml lịch "30 13 * * *")
#   soquy-bu (mỗi giờ 8..20)  → node xet-duyet-chi-phi/scanner.mjs --days=7 --no-report  (bots-so-tien.yml các lịch còn lại)
#   chamcong (00:30)          → chamcong.mjs run → fill-absent → sort → totals → sync-supabase → nhac (bots-cham-cong.yml:32-44;
#                               sync-supabase lỗi KHÔNG chặn nhac, như continue-on-error cũ — nhưng vẫn báo lỗi)
# Bí mật: admin.env (set -a; source) + CHỈ khoá DISCORD_BOT_TOKEN của discord-admin/.env. Không in env/token ra log.
# Lỗi = mã thoát ≠ 0, HOẶC đoạn log của lượt NÀY có ✗ / LỖI (scanner luôn thoát 0, chỉ log "✗ …") → DM anh Dũng 1 dòng.
# Log: admin/logs/com.gwt.admin.<job>.log (launchd ghi stdout/stderr vào cùng file).
#
# Khoá ghi CHUNG với phiên MCP (admin/chung/khoa.mjs, R3): thư mục ~/Bots/.khoa/admin-ghi, mkdir nguyên tử. Trong thư mục
# khoá KHÔNG bao giờ có file (rmdirSync bên Node cần thư mục rỗng). Cả chuỗi chấm công giữ khoá MỘT lần: saveReps ghi đè
# nguyên tab _rep, MCP xen giữa run và nhac là mất dòng.
# GIẢ ĐỊNH: một lượt job < 20 phút. Khoá cũ hơn 20 phút (= CHET_MS trong khoa.mjs) coi như bỏ quên (process chết giữa
# chừng) → gỡ. Lượt thật mà dài hơn sẽ bị gỡ khoá giữa chừng → ghi xen: đo thấy dài thì nâng cả hai con số cùng lúc.
# ADMIN_KHOA_LUOT (mặc định 300 lượt × 5s = 25 phút, > 20 phút nên khoá bỏ quên luôn kịp bị gỡ trước khi bỏ cuộc) chỉ để
# test/chạy tay rút ngắn thời gian chờ.
ADMIN="${0:A:h:h}"
source "$ADMIN/mac/env.sh"
job=$1
case $job in
  soquy|soquy-bu|chamcong) ;;
  *) echo "dùng: chay-dinh-ky.sh soquy|soquy-bu|chamcong" >&2; exit 2 ;;
esac
mkdir -p "$ADMIN/logs"
LOG="$ADMIN/logs/com.gwt.admin.$job.log"
DAU=$(stat -f %z "$LOG" 2>/dev/null || print 0)   # cỡ log trước lượt này → chỉ soi lỗi của lượt này
exec >>"$LOG" 2>&1
print -r -- "=== $(date '+%F %T') $job bắt đầu ==="

SEC="$HOME/Bots/.secrets/admin.env"
[[ -r $SEC ]] && { set -a; source "$HOME/Bots/.secrets/admin.env"; set +a }
t=$(sed -n '/^[[:space:]]*DISCORD_BOT_TOKEN[[:space:]]*=/{s/^[^=]*=[[:space:]]*//;s/[[:space:]]*$//;p;q;}' \
  "$HOME/.claude/channels/discord-admin/.env" 2>/dev/null)
[[ -n $t ]] && export DISCORD_BOT_TOKEN=$t
unset t
export TZ=Asia/Ho_Chi_Minh

KHOA="$HOME/Bots/.khoa/admin-ghi"
LUOT=${ADMIN_KHOA_LUOT:-300}
lay_khoa() {
  local n=0 m
  mkdir -p "${KHOA:h}"
  while ! mkdir "$KHOA" 2>/dev/null; do
    if m=$(stat -f %m "$KHOA" 2>/dev/null) && (( $(date +%s) - m > 1200 )) && rmdir "$KHOA" 2>/dev/null; then
      print -r -- "gỡ khoá bỏ quên (> 20 phút)"; continue
    fi
    (( ++n >= LUOT )) && return 1
    sleep 5
  done
}

buoc() { # in tên bước rồi chạy; hỏng → một dòng ✗ (để DM) và trả nguyên mã lỗi
  print -r -- "$(date '+%F %T') ▶ $*"
  node "$@" || { local ma=$?; print -r -- "✗ $* thoát mã $ma"; return $ma }
}
chamcong() {
  local b s=0
  for b in run fill-absent sort totals; do buoc cham-cong/chamcong.mjs $b || return; done
  buoc cham-cong/chamcong.mjs sync-supabase || s=$?
  buoc cham-cong/chamcong.mjs nhac || return
  return $s
}

ma=0
if [[ ! -r $SEC ]]; then
  print -r -- "✗ thiếu ~/Bots/.secrets/admin.env — không chạy"; ma=1
elif ! lay_khoa; then
  print -r -- "✗ chờ khoá ghi chung quá $(( LUOT * 5 / 60 )) phút (phiên MCP hoặc job khác đang ghi) — lượt này bỏ"; ma=1
else
  trap 'rmdir "$KHOA" 2>/dev/null' EXIT   # chỉ đặt SAU khi chính lượt này lấy được khoá
  trap 'exit 1' INT TERM HUP              # bị dừng giữa chừng vẫn đi qua EXIT → nhả khoá
  cd "$ADMIN/bo-may"
  case $job in
    soquy)    buoc xet-duyet-chi-phi/scanner.mjs --days=7 ;;
    soquy-bu) buoc xet-duyet-chi-phi/scanner.mjs --days=7 --no-report ;;
    chamcong) chamcong ;;
  esac
  ma=$?
fi

dong=$(tail -c +$(( DAU + 1 )) "$LOG" | grep -m1 -E '✗|LỖI')
(( ma != 0 )) && [[ -z $dong ]] && dong="thoát mã $ma"
if [[ -n $dong ]]; then
  # Che mọi chuỗi giống token/khoá/ID sổ (≥ 20 ký tự liền không dấu cách), rồi cắt 300 ký tự.
  dong=$(print -r -- "$dong" | sed -E 's/[A-Za-z0-9._+=-]{20,}/***/g')
  node "$ADMIN/chung/dm-loi.mjs" "$job: ${dong[1,300]}"
fi
print -r -- "=== $(date '+%F %T') $job xong (mã $ma) ==="
exit $ma
