#!/bin/zsh
# Cài (hoặc cài lại) 5 lịch launchd của phiên Admin cho user đang đăng nhập. Chạy lại nhiều lần vô hại.
#   com.gwt.admin.watchdog — lúc đăng nhập + mỗi 10 phút: giữ tmux "admin" sống (admin/mac/watchdog.sh)
#   com.gwt.admin.soquy    — 20:30: quét sổ quỹ 7 ngày + báo cáo cuối ngày
#   com.gwt.admin.soquy-bu — mỗi giờ 08:00..20:00: quét sổ quỹ 7 ngày, không báo cáo (lưới an toàn cho phiên)
#   com.gwt.admin.chamcong — 00:30: chuỗi chấm công run → … → nhac
#   com.gwt.admin.soquy-app — mỗi 60 giây: khoản chị Hiền nhập trên Portal → sổ (so-quy/tu-app.mjs; nháp/thật ở tu-app.json)
# Danh sách nhãn RIÊNG (không đụng danh sách bootout cứng của Bắp/NP). LaunchAgent chạy TRONG phiên đăng nhập màn hình →
# mở được Keychain (claude). Máy phải tự đăng nhập user này.
#   Gỡ hết: zsh admin/mac/cai-launchd.sh go
#   Xem trước: zsh admin/mac/cai-launchd.sh --in   (in 5 plist ra stdout; không ghi file, không đụng launchctl)
#   Chỉ phiên: zsh admin/mac/cai-launchd.sh --chi-phien  (giai đoạn NHÁP: chỉ watchdog, gỡ các job định kỳ nếu đã cài — GitHub vẫn
#              chạy job; cài 3 job CHỈ sau khi đã `gh workflow disable` bots-so-tien + bots-cham-cong). Ghép được với --in.
#   Chỉ một nhãn: zsh admin/mac/cai-launchd.sh --chi com.gwt.admin.soquy   (bootout + ghi plist + bootstrap đúng nhãn đó; ghép được với --in)
ADMIN="${0:A:h:h}"
LA="$HOME/Library/LaunchAgents"; U="gui/$(id -u)"
NHAN=(com.gwt.admin.watchdog com.gwt.admin.soquy com.gwt.admin.soquy-bu com.gwt.admin.chamcong com.gwt.admin.soquy-app)
lich() { # "600" → StartInterval 600 giây; "lich:20:30" → 20:30 mỗi ngày; "lich:8-20:00" → mỗi giờ 8..20, phút 00
  if [[ $1 == lich:* ]]; then
    local p=(${(s.:.)${1#lich:}}) g o="  <key>StartCalendarInterval</key><array>"
    for g in {${p[1]%-*}..${p[1]#*-}}; do
      o+="<dict><key>Hour</key><integer>$g</integer><key>Minute</key><integer>$(( 10#${p[2]} ))</integer></dict>"
    done
    print -r -- "$o</array>"
  else print -r -- "  <key>StartInterval</key><integer>$1</integer>"; fi
}
viet() { # nhãn, chu-kỳ (giây | lich:giờ:phút | lich:giờ-giờ:phút), chạy-lúc-nạp, đối số... → plist ra stdout (--in) hoặc file
  local nhan=$1 ky=$2 luonnap=$3; shift 3
  [[ -z $CHI_NHAN || $nhan == $CHI_NHAN ]] || return 0
  local args="" a; for a in "$@"; do args+="    <string>$a</string>\n"; done
  local ra=/dev/stdout; [[ $IN ]] || ra="$LA/$nhan.plist"
  print -r -- "<?xml version=\"1.0\" encoding=\"UTF-8\"?>
<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">
<plist version=\"1.0\"><dict>
  <key>Label</key><string>$nhan</string>
  <key>ProgramArguments</key><array>
$(print -n -- $args)  </array>
$(lich "$ky")
  <key>RunAtLoad</key><$luonnap/>
  <key>StandardOutPath</key><string>$ADMIN/logs/$nhan.log</string>
  <key>StandardErrorPath</key><string>$ADMIN/logs/$nhan.log</string>
</dict></plist>" > "$ra"
}
IN=; CHI=; (( ${@[(Ie)--in]} )) && IN=1; (( ${@[(Ie)--chi-phien]} )) && CHI=1
GO=; [[ $1 == go ]] && GO=1
CHI_NHAN=; i=${@[(Ie)--chi]}; (( i )) && CHI_NHAN=${@[i+1]}
(( i )) && [[ -z $CHI_NHAN || $CHI_NHAN == -* ]] && { echo "--chi cần nhãn (vd --chi com.gwt.admin.soquy)" >&2; exit 2 }
if [[ $CHI_NHAN ]]; then
  (( ${NHAN[(Ie)$CHI_NHAN]} )) || { echo "nhãn không cài được: $CHI_NHAN" >&2; exit 2 }
  NHAN=($CHI_NHAN)
fi
if [[ -z $IN ]]; then
  mkdir -p "$LA" "$ADMIN/logs"
  for n in $NHAN; do
    launchctl bootout "$U/$n" 2>/dev/null
    [[ $GO || ( $CHI && $n != com.gwt.admin.watchdog ) ]] && rm -f "$LA/$n.plist"
  done
  if [[ $GO ]]; then echo "Đã gỡ các lịch của phiên Admin."; exit 0; fi
fi
viet com.gwt.admin.watchdog 600          true  /bin/zsh "$ADMIN/mac/watchdog.sh"
if [[ $CHI ]]; then [[ $CHI_NHAN ]] || NHAN=(com.gwt.admin.watchdog)
else
viet com.gwt.admin.soquy    lich:20:30   false /bin/zsh "$ADMIN/mac/chay-dinh-ky.sh" soquy
viet com.gwt.admin.soquy-bu lich:8-20:00 false /bin/zsh "$ADMIN/mac/chay-dinh-ky.sh" soquy-bu
viet com.gwt.admin.chamcong lich:0:30    false /bin/zsh "$ADMIN/mac/chay-dinh-ky.sh" chamcong
viet com.gwt.admin.soquy-app 60         false /bin/zsh "$ADMIN/mac/chay-dinh-ky.sh" soquy-app
fi
[[ $IN ]] && exit 0
for n in $NHAN; do
  plutil -lint "$LA/$n.plist" >/dev/null || { echo "plist hỏng: $n"; exit 1 }
  launchctl bootstrap "$U" "$LA/$n.plist" && echo "đã nạp $n"
done
