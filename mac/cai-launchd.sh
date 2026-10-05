#!/bin/zsh
# Cài (hoặc cài lại) 3 lịch launchd của Bắp cho user đang đăng nhập. Chạy lại nhiều lần vô hại.
#   com.gwt.bap.watchdog  — lúc đăng nhập + mỗi 10 phút: giữ tmux "bap" sống (mac/watchdog.sh)
#   com.gwt.bap.erp       — mỗi giờ: cập nhật bản sao chỉ đọc GWT-ERP
#   com.gwt.bap.khuyenmai — mỗi 2 giờ: xuất bảng khuyến mại ra du-lieu/khuyen-mai.md
# LaunchAgent chạy TRONG phiên đăng nhập màn hình → mở được Keychain (claude, git). Máy phải tự đăng nhập user này.
#   Gỡ hết: zsh mac/cai-launchd.sh go
DIR="${0:A:h:h}"
LA="$HOME/Library/LaunchAgents"; U="gui/$(id -u)"
mkdir -p "$LA" "$DIR/logs"
viet() { # nhãn, chu-kỳ-giây, chạy-lúc-nạp, đối số...
  local nhan=$1 ky=$2 luonnap=$3; shift 3
  local args="" a; for a in "$@"; do args+="    <string>$a</string>\n"; done
  print -r -- "<?xml version=\"1.0\" encoding=\"UTF-8\"?>
<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">
<plist version=\"1.0\"><dict>
  <key>Label</key><string>$nhan</string>
  <key>ProgramArguments</key><array>
$(print -n -- $args)  </array>
  <key>StartInterval</key><integer>$ky</integer>
  <key>RunAtLoad</key><$luonnap/>
  <key>StandardOutPath</key><string>$DIR/logs/$nhan.log</string>
  <key>StandardErrorPath</key><string>$DIR/logs/$nhan.log</string>
</dict></plist>" > "$LA/$nhan.plist"
}
for n in com.gwt.bap.watchdog com.gwt.bap.erp com.gwt.bap.khuyenmai; do
  launchctl bootout "$U/$n" 2>/dev/null
  [[ $1 == go ]] && rm -f "$LA/$n.plist"
done
if [[ $1 == go ]]; then echo "Đã gỡ 3 lịch của Bắp."; exit 0; fi
viet com.gwt.bap.watchdog  600  true  /bin/zsh "$DIR/mac/watchdog.sh"
viet com.gwt.bap.erp       3600 true  /bin/zsh "$DIR/mac/chay-dinh-ky.sh" erp
viet com.gwt.bap.khuyenmai 7200 true  /bin/zsh "$DIR/mac/chay-dinh-ky.sh" khuyenmai
for n in com.gwt.bap.watchdog com.gwt.bap.erp com.gwt.bap.khuyenmai; do
  plutil -lint "$LA/$n.plist" >/dev/null || { echo "plist hỏng: $n"; exit 1 }
  launchctl bootstrap "$U" "$LA/$n.plist" && echo "đã nạp $n"
done
