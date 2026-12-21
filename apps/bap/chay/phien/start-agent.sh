#!/bin/zsh
# Vòng lặp chạy phiên Claude của một agent Discord (Bơ, Nho…) BÊN TRONG tmux "agent-<tên>" do watchdog-agent.sh mở
# (khuôn kenh/start-kenh.sh). Đừng chạy tay từ SSH (Keychain). Chỉ chạy khi đường HIỆU LỰC là phien (duong_chay=phien, hoặc agent api đang lùi về phien).
#   zsh chay/phien/start-agent.sh <tên>
TEN=$1
[[ $TEN =~ ^[a-z]+$ ]] || { echo "dùng: start-agent.sh <tên agent>" >&2; exit 2 }
REPO="${0:A:h:h:h}"
source "$REPO/mac/env.sh"   # PATH có node trước mọi lệnh node (launchd chỉ có PATH tối thiểu)
AG="$REPO/chay/phien/agent.mjs"
API="$REPO/chay/api/agent.mjs"   # `--duong <tên>` in đường hiệu lực (một nguồn sự thật cho watchdog + start-agent)
# Nhà của Bơ/Dâu là GWT-Marketing-kit (agent.json local chỉ là con trỏ nha:"mkt"). Mặc định ~/Bots/GWT-Marketing-kit.
export MKT_REPO="${MKT_REPO:-$HOME/Bots/GWT-Marketing-kit}"
mkdir -p "$REPO/logs"
LOI="$REPO/logs/.loi-$TEN"   # lỗi nạp nhà, xoá sau mỗi lần dùng
rm -f "$LOI"
# Đường hiệu lực (file ~/Bots/agent-<tên>/duong rồi duong_chay) — chỉ chạy phiên khi nó là 'phien'. 'phien' cũng là đường lùi của agent duong_chay=api.
# Không đọc được (thiếu MKT_REPO…) mà là agent ở nhà mkt: coi như phien để vòng lặp ghi lỗi + lùi nhịp, không chạy claude.
DUONG=$(node "$API" --duong "$TEN" 2>/dev/null)
if [[ -z $DUONG ]] && [[ $(node -p "JSON.parse(require('fs').readFileSync('$REPO/agents/$TEN/agent.json','utf8')).nha||''" 2>/dev/null) == mkt ]]; then
  DUONG=phien
fi
if [[ $DUONG != phien ]]; then
  mkdir -p "$REPO/logs"
  echo "$(date '+%F %T') từ chối chạy agent $TEN: duong_chay=${DUONG:-?} (chỉ 'phien' chạy được phiên Claude)" | tee -a "$REPO/logs/agent-$TEN.log" >&2
  exit 1
fi
# Plugin Discord ưu tiên biến môi trường thật hơn file .env → biến sót sẽ đè token/access của state riêng.
unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE
WD="$HOME/Bots/agent-$TEN"
mkdir -p "$REPO/logs" "$WD"
cd "$WD"
cho=15
while true; do
  # Nạp vai trò + luật từ nhà. Thiếu gì → ghi lỗi, lùi nhịp, KHÔNG chạy claude (không bao giờ chạy với chỉ dẫn cũ/dở).
  # Chép VÀO thư mục làm việc: import ra ngoài cwd bật hộp thoại duyệt → kẹt trong tmux.
  # Con trỏ local không có duong_chay: nhà mới đọc được ở vòng này → kiểm lại, không phiên nào ngoài 'phien' được chạy.
  if DU=$(node "$API" --duong "$TEN" 2>/dev/null) && [[ $DU != phien ]]; then
    echo "$(date '+%F %T') từ chối chạy agent $TEN: duong_chay=$DU (chỉ 'phien' chạy được phiên Claude)" | tee -a "$REPO/logs/agent-$TEN.log" >&2
    rm -f "$LOI" "$WD/CLAUDE.md"; rm -rf "$WD/rules" "$WD/.claude/skills" "$WD/doi.md"
    exit 1
  fi
  # Agent api không có mcp/cho_phep (vd Dâu) không có đường lùi phiên: báo to rồi thoát, đừng lặp mỗi 60s.
  node "$AG" cau-hinh-phien "$TEN" >/dev/null 2>&1
  if (( $? == 3 )); then
    echo "$(date '+%F %T') agent $TEN chưa có cấu hình phiên — không lùi được" | tee -a "$REPO/logs/agent-$TEN.log" >&2
    exit 1
  fi
  rm -rf "$WD/CLAUDE.md" "$WD/rules" "$WD/.claude/skills" "$WD/doi.md"   # luật/kỹ năng bỏ ở nhà thì không còn sót ở đây
  if NHA=$(node "$AG" nha "$TEN" 2>"$LOI") && VT=$(node "$AG" vai-tro "$TEN" 2>"$LOI") && LUAT=$(node "$AG" luat "$TEN" 2>"$LOI") \
     && cp "$REPO/agents/doi.md" "$WD/doi.md" 2>"$LOI"; then
    ok=1
    for f in ${(f)LUAT}; do
      r=${f#$NHA/}
      mkdir -p "$WD/${r:h}" && cp "$f" "$WD/$r" 2>"$LOI" || { ok=0; break }
    done
    (( ok )) && cp "$VT" "$WD/CLAUDE.md" 2>"$LOI"
  fi
  if [[ ! -f $WD/CLAUDE.md ]]; then
    echo "$(date '+%F %T') LỖI nạp chỉ dẫn agent $TEN từ nhà: $(cat "$LOI") — không chạy claude" >> "$REPO/logs/agent-$TEN.log"
    rm -f "$LOI"; rm -rf "$WD/CLAUDE.md" "$WD/rules" "$WD/.claude/skills" "$WD/doi.md"
    sleep $cho
    (( cho = cho * 2 > 3600 ? 3600 : cho * 2 ))
    continue
  fi
  rm -f "$LOI"
  STATE=$(node "$AG" state "$TEN") || { sleep 60; continue }
  # BAP_REPO: hook sinh trong settings gọi "$BAP_REPO/hooks/..."; thiếu biến này mọi lệnh Discord của agent bị chặn (fail-closed).
  export DISCORD_STATE_DIR="$HOME/.claude/channels/$STATE" BAP_REPO="$REPO"
  mkdir -p "$DISCORD_STATE_DIR"
  if ! node "$AG" da-trust "$TEN"; then
    # Chưa duyệt trust thư mục → claude kẹt ở hộp thoại trong tmux. Không chạy, chờ người vận hành trust tay một lần.
    echo "$(date '+%F %T') CHƯA TRUST $WD — mở claude tay trong thư mục này và trả lời Yes một lần" >> "$REPO/logs/agent-$TEN.log"
    sleep 300
    continue
  fi
  # Sinh settings + mcp mỗi vòng (đường dẫn tuyệt đối đúng máy, git pull xong là có bản mới). mcp.json không chứa bí mật.
  node "$AG" settings "$TEN" > "$DISCORD_STATE_DIR/settings.json" || { sleep 60; continue }
  node "$AG" mcp "$TEN" > "$DISCORD_STATE_DIR/mcp.json" || { sleep 60; continue }
  chmod 600 "$DISCORD_STATE_DIR/settings.json" "$DISCORD_STATE_DIR/mcp.json"
  # Vai trò + nội quy đội chép VÀO thư mục làm việc: import ra ngoài cwd bật hộp thoại duyệt → kẹt trong tmux.
  node "$REPO/mac/va-plugin.mjs" >> "$REPO/logs/va-plugin.log" 2>&1
  bd=$SECONDS
  claude --channels plugin:discord@claude-plugins-official --model "$(node "$AG" model "$TEN")" \
    --tools "$(node "$AG" tools "$TEN")" \
    --settings "$DISCORD_STATE_DIR/settings.json" \
    --mcp-config "$DISCORD_STATE_DIR/mcp.json" \
    --permission-mode dontAsk
  ma=$?
  # Giãn chờ: mỗi lần chạy = 1 lần IDENTIFY gateway; Discord cho ~1000 lần/24h/TOKEN. Vòng 15s cố định ≈ 5760 lần/ngày.
  if (( SECONDS - bd >= 600 )); then cho=15; else (( cho = cho * 2 > 3600 ? 3600 : cho * 2 )); fi
  echo "$(date '+%F %T') phiên agent $TEN thoát (mã $ma), chạy lại sau ${cho}s..."
  sleep $cho
done
