#!/bin/zsh
# launchd gọi: zsh admin/mac/chay-dinh-ky.sh soquy|soquy-bu|chamcong|soquy-app — thay 2 workflow GitHub của GWT-Admin-Portal:
#   soquy    (20:30)          → node xet-duyet-chi-phi/scanner.mjs --days=7              (bots-so-tien.yml lịch "30 13 * * *")
#   soquy-bu (mỗi giờ 8..20)  → node xet-duyet-chi-phi/scanner.mjs --days=7 --no-report  (bots-so-tien.yml các lịch còn lại)
#                               (cả hai chạy chung/kiem-quyen.mjs trước: kênh mất quyền đọc → ✗)
#   chamcong (00:30)          → chamcong.mjs run → fill-absent → sort → totals → sync-supabase → nhac (bots-cham-cong.yml:32-44;
#                               sync-supabase lỗi KHÔNG chặn nhac, như continue-on-error cũ — nhưng vẫn báo lỗi)
#   soquy-app (mỗi 60 giây)   → node so-quy/tu-app.mjs — khoản chị Hiền nhập trên Portal (cashbook.requests) → sổ; chế độ
#                               nháp/thật ở so-quy/tu-app.json. Cũng trong khoá chung bên dưới (tu-app.mjs KHÔNG tự lấy khoá).
# Bí mật: admin.env đọc ĐÚNG luật napBiMat (KHÔNG `source`: shell bỏ nháy, vỡ JSON, chạy chữ sau dấu cách) + CHỈ khoá
# DISCORD_BOT_TOKEN của discord-admin/.env. Không in env/token ra log.
# Lỗi = mã thoát ≠ 0, HOẶC đoạn log của lượt NÀY có ✗ / LỖI (scanner luôn thoát 0, chỉ log "✗ …") → DM anh Dũng 1 dòng
# SAU khi đã nhả khoá. Cùng một dòng lỗi lặp lại ở lượt sau thì không DM lại (~/Bots/.khoa/admin-loi-<job>; lượt sạch xoá).
# Log: admin/logs/com.gwt.admin.<job>.log (launchd ghi stdout/stderr vào cùng file).
#
# Khoá ghi CHUNG với phiên MCP (admin/chung/khoa.mjs, R3): thư mục ~/Bots/.khoa/admin-ghi, mkdir nguyên tử. Trong thư mục
# khoá KHÔNG bao giờ có file (rmdirSync bên Node cần thư mục rỗng). Cả chuỗi chấm công giữ khoá MỘT lần: saveReps ghi đè
# nguyên tab _rep, MCP xen giữa run và nhac là mất dòng.
# GIẢ ĐỊNH: một lượt giữ khoá < 20 phút. Khoá cũ hơn 20 phút (= CHET_MS trong khoa.mjs) coi như bỏ quên (process chết
# giữa chừng) → gỡ. Giả định này được ÉP: từ lúc lấy khoá, cả lượt có HẠN 15 phút (như timeout-minutes: 15 của workflow cũ);
# mỗi bước node chỉ được phần giờ còn lại (perl alarm → SIGALRM, mã 142) → quá hạn = lỗi, DM "<job>: quá 15 phút".
# Hai biến chỉ để test/chạy tay rút ngắn thời gian:
#   ADMIN_KHOA_LUOT (mặc định 300 lượt × 5s = 25 phút chờ khoá, > 20 phút nên khoá bỏ quên luôn kịp bị gỡ trước khi bỏ cuộc)
#   ADMIN_HAN_GIAY  (mặc định 900 = 15 phút hạn chạy)
ADMIN="${0:A:h:h}"
source "$ADMIN/mac/env.sh"
job=$1
case $job in
  soquy|soquy-bu|chamcong|soquy-app) ;;
  *) echo "dùng: chay-dinh-ky.sh soquy|soquy-bu|chamcong|soquy-app" >&2; exit 2 ;;
esac
mkdir -p "$ADMIN/logs"
LOG="$ADMIN/logs/com.gwt.admin.$job.log"
DAU=$(stat -f %z "$LOG" 2>/dev/null || print 0)   # cỡ log trước lượt này → chỉ soi lỗi của lượt này
exec >>"$LOG" 2>&1
print -r -- "=== $(date '+%F %T') $job bắt đầu ==="

SEC="$HOME/Bots/.secrets/admin.env"
nap_env() { # luật admin/chung/bi-mat.mjs: ^\s*([A-Z0-9_]+)\s*=\s*(.*)$, giá trị nguyên văn đã trim, biến env có sẵn thì giữ
  local l k v n=0
  while IFS= read -r l || [[ -n $l ]]; do
    (( ++n )); l=${l%$'\r'}
    [[ $l =~ '^[[:space:]]*(#|$)' ]] && continue
    if [[ $l =~ '^[[:space:]]*([A-Z0-9_]+)[[:space:]]*=[[:space:]]*(.*)$' ]]; then
      k=${match[1]} v=${match[2]}
      v=${v%"${v##*[![:space:]]}"}
      if (( ${+parameters[$k]} )) || [[ $k == ADMIN_* ]]; then :; else export "$k=$v"; fi   # không đè biến shell/script (UID, SEC, ADMIN_* hook test)
    else print -r -- "✗ admin.env dòng $n không hợp lệ"; fi   # KHÔNG in giá trị
  done < "$SEC"
}
[[ -r $SEC ]] && nap_env
t=$(sed -n '/^[[:space:]]*DISCORD_BOT_TOKEN[[:space:]]*=/{s/^[^=]*=[[:space:]]*//;s/[[:space:]]*$//;p;q;}' \
  "$HOME/.claude/channels/discord-admin/.env" 2>/dev/null)
[[ -n $t ]] && export DISCORD_BOT_TOKEN=$t
unset t
export TZ=Asia/Ho_Chi_Minh

KHOA="$HOME/Bots/.khoa/admin-ghi"
DA_BAO="$HOME/Bots/.khoa/admin-loi-$job"   # dòng lỗi đã DM lượt trước — NGOÀI thư mục khoá (khoá phải rỗng)
mkdir -p "${KHOA:h}"
LUOT=${ADMIN_KHOA_LUOT:-300}
lay_khoa() {
  local n=0 m
  while ! mkdir "$KHOA" 2>/dev/null; do
    if m=$(stat -f %m "$KHOA" 2>/dev/null) && (( $(date +%s) - m > 1200 )) && rmdir "$KHOA" 2>/dev/null; then
      print -r -- "gỡ khoá bỏ quên (> 20 phút)"; continue
    fi
    (( ++n >= LUOT )) && return 1
    sleep 5
  done
}

HET_GIO=
buoc() { # in tên bước rồi chạy với phần hạn còn lại; hỏng → một dòng ✗ (để DM) và trả nguyên mã lỗi
  local con=$(( HAN - $(date +%s) )) ma
  print -r -- "$(date '+%F %T') ▶ $*"
  if (( con > 0 )); then perl -e 'alarm shift; exec @ARGV' $con node "$@"; ma=$?; else ma=142; fi
  if (( ma == 142 )); then HET_GIO=1; print -r -- "✗ quá 15 phút: $* bị dừng"
  elif (( ma )); then print -r -- "✗ $* thoát mã $ma"; fi
  return $ma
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
  HAN=$(( $(date +%s) + ${ADMIN_HAN_GIAY:-900} ))
  cd "$ADMIN/bo-may"
  case $job in
    # kiem-quyen trước (nhanh): Bắp mất quyền đọc kênh → dòng ✗ → DM anh Dũng trong giờ. Hỏng cũng không chặn quét (mã = bước quét).
    soquy)    buoc ../chung/kiem-quyen.mjs; buoc xet-duyet-chi-phi/scanner.mjs --days=7 ;;
    soquy-bu) buoc ../chung/kiem-quyen.mjs; buoc xet-duyet-chi-phi/scanner.mjs --days=7 --no-report ;;
    chamcong) chamcong ;;
    soquy-app) buoc ../so-quy/tu-app.mjs ;;
  esac
  ma=$?
  rmdir "$KHOA" 2>/dev/null; trap - EXIT   # nhả khoá NGAY sau thân job: DM (mạng, không timeout) không được giữ khoá
fi

dong=$(tail -c +$(( DAU + 1 )) "$LOG" | grep -m1 -E '✗|LỖI')
[[ -n $HET_GIO ]] && dong="quá 15 phút"
(( ma != 0 )) && [[ -z $dong ]] && dong="thoát mã $ma"
if [[ -z $dong ]]; then
  rm -f "$DA_BAO"   # lượt sạch: lỗi sau này (kể cả trùng chữ lỗi cũ) lại được DM
else
  # Che mọi chuỗi giống token/khoá/ID sổ (≥ 20 ký tự liền không dấu cách), rồi cắt 300 ký tự.
  dong=$(print -r -- "$dong" | sed -E 's/[A-Za-z0-9._+=-]{20,}/***/g')
  tin="$job: ${dong[1,300]}"
  if [[ -r $DA_BAO && "$(<"$DA_BAO")" == "$tin" ]]; then
    print -r -- "(lỗi y lượt trước — không DM lại)"
  else
    print -r -- "$tin" > "$DA_BAO"
    node "$ADMIN/chung/dm-loi.mjs" "$tin"
  fi
fi
print -r -- "=== $(date '+%F %T') $job xong (mã $ma) ==="
exit $ma
