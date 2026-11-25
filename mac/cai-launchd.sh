#!/bin/zsh
# Cài (hoặc cài lại) các lịch launchd của Bắp cho user đang đăng nhập. Chạy lại nhiều lần vô hại.
#   com.gwt.bap.watchdog  — lúc đăng nhập + mỗi 10 phút: giữ tmux "bap" sống (mac/watchdog.sh)
#   (com.gwt.bap.erp — bản sao file ERP — đã bỏ 2026-10-06: tri thức đọc thẳng Masterdata; script gỡ lịch cũ nếu còn)
#   com.gwt.bap.khuyenmai — mỗi 2 giờ: xuất bảng khuyến mại ra du-lieu/khuyen-mai.md
#   com.gwt.bap.shopee    — mỗi giờ: bản tin đơn Shopee vào #e-com (shopee/ban-tin.mjs tự lọc theo lịch, mặc định 7h/18h)
#   com.gwt.wiki.dongbo   — mỗi giờ: đồng bộ wiki → kho tri thức chatbot Masterdata (mac/dong-bo-wiki.sh)
#   com.gwt.bap.ton       — 8:00 mỗi ngày: cảnh báo tồn kho Shopee (shopee/dinh-ky.mjs ton; thử ở #bắp-team)
#   com.gwt.bap.tuan      — 8:00 thứ Hai: báo cáo tuần Shopee (shopee/dinh-ky.mjs tuan; thử ở #bắp-team)
#   com.gwt.bap.gia       — GIO_GIA_SALE giờ mỗi ngày: giá Shopee 4 máy ngày sale (shopee/dinh-ky.mjs gia tự lọc ngày sale; #e-com)
#   com.gwt.troly         — lúc đăng nhập + mỗi phút: giữ tmux "troly" chạy trợ lý nội bộ ERP (tro-ly/worker.mjs)
#   com.gwt.pancake       — mỗi phút: đọc/báo Pancake → Discord (mac/pancake-doc-bao.sh)
#   com.gwt.bap.kenh      — lúc đăng nhập + mỗi 2 phút: Bắp vào kênh mới → mở phiên riêng, giữ sống tmux kenh-bap-* (kenh/phat-hien.mjs)
#   com.gwt.bap.tondb     — mỗi 15 phút: ảnh tồn Shopee → Masterdata sales.shopee_stocks cho chatbot GWT-ERP (shopee/ton-db.mjs)
#   com.gwt.bap.khonx     — THƯỜNG TRỰC (KeepAlive): bot đọc kênh kho ~20 giây/lượt → sổ kho v2 + Sheet (admin/kho/nx-chay.mjs theo-doi)
#   com.gwt.agent.bo|nho|dau — lúc đăng nhập + mỗi 10 phút: giữ tmux "agent-<tên>" sống, phiên Claude của Bơ/Nho/Dâu (chay/phien/watchdog-agent.sh)
#   com.gwt.agent.nho.rasoat — 7:00 thứ Hai: Nho rà soát sổ tuần (việc cũ hỏi lại, ghi nhớ/wiki cũ bỏ, bối cảnh rút gọn)
#   com.gwt.agent.nho.quet — 8:00 và 17:00: Nho đọc tin mới các kênh nhóm công việc, ghi sổ việc/nhớ, báo #bắp-team (chay/api/quet-kenh.mjs)
#   com.gwt.bap.saoluu    — 02:30 mỗi ngày: sao lưu bộ nhớ kênh + trạng thái ra ~/Bots/.sao-luu-dem (mac/sao-luu.sh)
#   com.gwt.bap.khohcm    — 15 phút: lượt đọc Eton → sổ kho HCM → tin thông báo, báo lỗi qua Bắp (admin/kho/hcm-chay.mjs luot)
# LaunchAgent chạy TRONG phiên đăng nhập màn hình → mở được Keychain (claude, git). Máy phải tự đăng nhập user này.
#   Gỡ hết: zsh mac/cai-launchd.sh go
#   Xem trước: zsh mac/cai-launchd.sh --in   (in plist ra stdout; không ghi file, không đụng launchctl)
#   Chỉ một nhãn: zsh mac/cai-launchd.sh --chi com.gwt.bap.ton   (bootout + ghi plist + bootstrap đúng nhãn đó; ghép được với --in)
DIR="${0:A:h:h}"
LA="$HOME/Library/LaunchAgents"; U="gui/$(id -u)"
IN=; CHI=; (( ${@[(Ie)--in]} )) && IN=1; i=${@[(Ie)--chi]}; (( i )) && CHI=${@[i+1]}
(( i )) && [[ -z $CHI || $CHI == -* ]] && { echo "--chi cần nhãn (vd --chi com.gwt.bap.ton)" >&2; exit 2 }
[[ $IN ]] || mkdir -p "$LA" "$DIR/logs"
GIO_GIA_SALE=7 # giờ đăng giá ngày sale (chốt 7h 2026-11-17; trước 9h) — chỉ đặt ở đây; đổi xong chạy lại script này
lich() { # "600" → StartInterval 600 giây; "lich:7,18" → 7:00 và 18:00 mỗi ngày; "ngay:2:30" → 2:30 mỗi ngày; "thu:1:8" → 8:00 thứ Hai (1=T2 … 7=CN); "giu" → chạy THƯỜNG TRỰC (KeepAlive, thoát thì 10 giây sau chạy lại)
  if [[ $1 == giu ]]; then
    print -r -- "  <key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>10</integer>"
  elif [[ $1 == ngay:* ]]; then
    local p=(${(s.:.)1})
    print -r -- "  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>${p[2]}</integer><key>Minute</key><integer>${p[3]}</integer></dict>"
  elif [[ $1 == thu:* ]]; then
    local p=(${(s.:.)1})
    print -r -- "  <key>StartCalendarInterval</key><dict><key>Weekday</key><integer>${p[2]}</integer><key>Hour</key><integer>${p[3]}</integer><key>Minute</key><integer>0</integer></dict>"
  elif [[ $1 == lich:* ]]; then
    local g o="  <key>StartCalendarInterval</key><array>"
    for g in ${(s:,:)${1#lich:}}; do o+="<dict><key>Hour</key><integer>$g</integer><key>Minute</key><integer>0</integer></dict>"; done
    print -r -- "$o</array>"
  else print -r -- "  <key>StartInterval</key><integer>$1</integer>"; fi
}
viet() { # nhãn, chu-kỳ (giây hoặc lich:giờ,giờ), chạy-lúc-nạp, đối số...
  local nhan=$1 ky=$2 luonnap=$3; shift 3
  [[ -z $CHI || $nhan == $CHI ]] || return 0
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
  <key>StandardOutPath</key><string>$DIR/logs/$nhan.log</string>
  <key>StandardErrorPath</key><string>$DIR/logs/$nhan.log</string>
</dict></plist>" > "$ra"
}
if [[ $CHI ]]; then
  [[ $CHI != com.gwt.bap.erp && $CHI == (com.gwt.bap.(watchdog|khuyenmai|shopee|ton|tuan|gia|kenh|tondb|khonx|khohcm|saoluu)|com.gwt.agent.(bo|nho|dau)|com.gwt.agent.nho.quet|com.gwt.agent.nho.rasoat|com.gwt.wiki.dongbo|com.gwt.troly|com.gwt.pancake) ]] || { echo "nhãn không cài được: $CHI" >&2; exit 2 }
fi
for n in com.gwt.bap.watchdog com.gwt.bap.erp com.gwt.bap.khuyenmai com.gwt.bap.shopee com.gwt.wiki.dongbo com.gwt.bap.ton com.gwt.bap.tuan com.gwt.bap.gia com.gwt.troly com.gwt.pancake com.gwt.bap.kenh com.gwt.bap.tondb com.gwt.bap.khonx com.gwt.bap.khohcm com.gwt.bap.saoluu com.gwt.agent.bo com.gwt.agent.nho com.gwt.agent.dau com.gwt.agent.nho.quet com.gwt.agent.nho.rasoat; do
  [[ $IN || ( $CHI && $n != $CHI ) ]] && continue
  launchctl bootout "$U/$n" 2>/dev/null
  [[ $1 == go ]] && rm -f "$LA/$n.plist"
done
if [[ $1 == go ]]; then echo "Đã gỡ các lịch của Bắp."; exit 0; fi
viet com.gwt.bap.watchdog  600  true  /bin/zsh "$DIR/mac/watchdog.sh"
viet com.gwt.bap.khuyenmai 7200 true  /bin/zsh "$DIR/mac/chay-dinh-ky.sh" khuyenmai
viet com.gwt.bap.shopee    lich:0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" shopee
viet com.gwt.wiki.dongbo   3600 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" wiki
viet com.gwt.bap.ton       lich:8 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" ton
viet com.gwt.bap.tuan      thu:1:8 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" tuan
viet com.gwt.bap.gia       lich:$GIO_GIA_SALE false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" gia
viet com.gwt.troly       60 true /bin/zsh "$DIR/mac/chay-dinh-ky.sh" troly
viet com.gwt.pancake 60 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" pancake
viet com.gwt.bap.kenh 120 true /bin/zsh "$DIR/mac/chay-dinh-ky.sh" kenh
viet com.gwt.bap.tondb 900 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" tondb
viet com.gwt.agent.bo 600 true /bin/zsh "$DIR/chay/phien/watchdog-agent.sh" bo
viet com.gwt.agent.nho 600 true /bin/zsh "$DIR/chay/phien/watchdog-agent.sh" nho
viet com.gwt.agent.dau 600 true /bin/zsh "$DIR/chay/phien/watchdog-agent.sh" dau
viet com.gwt.agent.nho.quet lich:8,17 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" nhoquet
viet com.gwt.agent.nho.rasoat thu:1:7 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" nhorasoat
viet com.gwt.bap.saoluu ngay:2:30 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" saoluu
viet com.gwt.bap.khonx giu true /bin/zsh "$DIR/mac/chay-dinh-ky.sh" khonx   # thường trực: vòng theo-doi 20 giây/lượt (StartInterval 300 từng để hở ~5 phút giữa các vòng, 04/11)
viet com.gwt.bap.khohcm 900 false /bin/zsh "$DIR/mac/chay-dinh-ky.sh" khohcm
[[ $IN ]] && exit 0
for n in com.gwt.bap.watchdog com.gwt.bap.khuyenmai com.gwt.bap.shopee com.gwt.wiki.dongbo com.gwt.bap.ton com.gwt.bap.tuan com.gwt.bap.gia com.gwt.troly com.gwt.pancake com.gwt.bap.kenh com.gwt.bap.tondb com.gwt.bap.khonx com.gwt.bap.khohcm com.gwt.bap.saoluu com.gwt.agent.bo com.gwt.agent.nho com.gwt.agent.dau com.gwt.agent.nho.quet com.gwt.agent.nho.rasoat; do
  [[ $CHI && $n != $CHI ]] && continue
  plutil -lint "$LA/$n.plist" >/dev/null || { echo "plist hỏng: $n"; exit 1 }
  launchctl bootstrap "$U" "$LA/$n.plist" && echo "đã nạp $n"
done
