#!/bin/zsh
# Vòng lặp chạy phiên Bắp RIÊNG của một kênh Discord (spec docs/superpowers/specs/2026-10-19-bap-kenh-rieng-design.md), BÊN
# TRONG tmux "kenh-bap-<id>" do kenh/phat-hien.mjs mở (khuôn admin/mac/start-bot.sh). Đừng chạy tay từ SSH (Keychain).
#   zsh kenh/start-kenh.sh <id kênh>
# Cùng token Bắp (.env của state riêng là symlink tới ~/.claude/channels/discord/.env) nhưng DISCORD_STATE_DIR riêng →
# access.json riêng CHỈ kênh này. Khoá quyền: --tools WebSearch+Read (Read chỉ trong thư mục kênh: ngoài cwd dontAsk từ chối),
# --settings kenh/bot-settings.json (allow đúng Discord + 6 lệnh MCP kenh, deny như Bắp chung, hook chặn mention/file),
# --permission-mode dontAsk VĨNH VIỄN (RUNBOOK "Luật cứng").
ID=$1
[[ $ID == <-> ]] || { echo "dùng: start-kenh.sh <id kênh (số)>" >&2; exit 2 }
REPO="${0:A:h:h}"
source "$REPO/mac/env.sh"
# Plugin Discord ưu tiên biến môi trường thật hơn file .env → biến sót sẽ đè token/access của state riêng.
unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE
# BAP_REPO: hook trong kenh/bot-settings.json gọi theo biến này ($CLAUDE_PROJECT_DIR = thư mục kênh, không phải repo).
export DISCORD_STATE_DIR="$HOME/.claude/channels/discord-kenh-$ID" BAP_REPO="$REPO"
KD="$HOME/Bots/bap-kenh/$ID"
[[ -d $KD && -d $DISCORD_STATE_DIR ]] || { echo "chưa mở kênh $ID (thiếu $KD hoặc $DISCORD_STATE_DIR) — để kenh/phat-hien.mjs tạo" >&2; exit 1 }
if [[ $ID == 1491298082510475264 ]]; then
  node "$REPO/kenh/cau-hinh-hang-tang.mjs" "$DISCORD_STATE_DIR/access.json" || exit 1
fi
mkdir -p "$REPO/logs"
cd "$KD"
# MCP kenh: sinh mỗi lần start để đường dẫn tuyệt đối luôn đúng máy. KHÔNG nạp MCP bap (Shopee) ở phiên kênh.
print -r -- "{\"mcpServers\":{\"kenh\":{\"command\":\"node\",\"args\":[\"$REPO/shopee/mcp-kenh.mjs\"],\"env\":{\"KENH_ID\":\"$ID\",\"KENH_DIR\":\"$KD\"}}}}" > "$DISCORD_STATE_DIR/mcp.json"
# Kênh hỏi đáp / nạp kiến thức sản phẩm (kenh/nap.json). Kênh nạp: settings riêng sinh từ bot-settings.json — bỏ deny
# download_attachment + Read/Grep ~/.claude/** (tệp tải về nằm ở $DISCORD_STATE_DIR/inbox; dontAsk vẫn chỉ cho Read trong cwd và
# thư mục inbox), cho phép nap_nhap + nap_duyet (cổng duyệt) + doc_training (đọc kênh training). Ghi DB rào ở role bap_nap, không ở đây.
VAI=$(node -e 'const c=require(process.argv[1]),i=process.argv[2];process.stdout.write((c.kenh_nap??[]).includes(i)?"nap":(c.kenh_hoi??[]).includes(i)?"hoi":"")' "$REPO/kenh/nap.json" "$ID" 2>/dev/null)
SETTINGS="$REPO/kenh/bot-settings.json"; THEM=(); MODEL=claude-sonnet-5-5
if [[ $VAI == nap ]]; then
  # Kênh nạp: Opus 5.5 + suy luận sâu để phân tích/phân loại trước khi đề xuất (anh Dũng 21/12/2026) — ít tin, cần kỹ.
  # Kênh hỏi đáp và các kênh khác giữ Sonnet.
  MODEL=claude-opus-5-5; THEM+=(--effort high)
  mkdir -p "$DISCORD_STATE_DIR/inbox"
  node -e 'const fs=require("fs"),[,v,r]=process.argv,s=JSON.parse(fs.readFileSync(v,"utf8")),bo=new Set(["mcp__plugin_discord_discord__download_attachment","Read(//Users/*/.claude/**)","Grep(//Users/*/.claude/**)"]);s.permissions.deny=s.permissions.deny.filter((x)=>!bo.has(x));s.permissions.allow.push("mcp__plugin_discord_discord__download_attachment","mcp__kenh__nap_nhap","mcp__kenh__nap_duyet","mcp__kenh__doc_training");fs.writeFileSync(r,JSON.stringify(s,null,2))' "$SETTINGS" "$DISCORD_STATE_DIR/settings.json" || exit 1
  SETTINGS="$DISCORD_STATE_DIR/settings.json"; THEM+=(--add-dir "$DISCORD_STATE_DIR/inbox")
fi
cho=15
while true; do
  # Hướng dẫn chung chép VÀO thư mục kênh: import ra ngoài cwd bật hộp thoại duyệt → kẹt trong tmux (S9). Chép mỗi lần để
  # git pull xong, lần chạy lại là có bản mới.
  cp "$REPO/kenh/huong-dan.md" "$KD/huong-dan.md"
  if [[ $ID == 1491298082510475264 ]]; then
    cp "$REPO/kenh/quy-dinh/hang-tang.md" "$KD/quy-dinh.md"
    [[ $(<"$KD/CLAUDE.md") == *'@quy-dinh.md'* ]] || print '\n@quy-dinh.md' >> "$KD/CLAUDE.md"
  elif grep -q "\"$ID\"" "$REPO/kenh/kho.json"; then
    # Kênh kho serial (spec docs/superpowers/specs/2026-11-02-kho-serial-design.md): lệnh kho_* do mcp-kenh tự bật theo kho.json.
    cp "$REPO/kenh/quy-dinh/kho.md" "$KD/quy-dinh.md"
    [[ $(<"$KD/CLAUDE.md") == *'@quy-dinh.md'* ]] || print '\n@quy-dinh.md' >> "$KD/CLAUDE.md"
  elif [[ -n $VAI ]]; then
    cp "$REPO/kenh/quy-dinh/$([[ $VAI == nap ]] && echo nap-tri-thuc || echo hoi-san-pham).md" "$KD/quy-dinh.md"
    [[ $(<"$KD/CLAUDE.md") == *'@quy-dinh.md'* ]] || print '\n@quy-dinh.md' >> "$KD/CLAUDE.md"
  fi
  # Vá plugin (thread + embed) như start-bot.sh: plugin tự cập nhật sẽ ghi đè cache.
  node "$REPO/mac/va-plugin.mjs" >> "$REPO/logs/va-plugin.log" 2>&1
  bd=$SECONDS
  claude --channels plugin:discord@claude-plugins-official --model "$MODEL" \
    --tools "WebSearch,Read" \
    --settings "$SETTINGS" "${THEM[@]}" \
    --mcp-config "$DISCORD_STATE_DIR/mcp.json" \
    --permission-mode dontAsk
  ma=$?
  # Giãn chờ khi claude thoát nhanh liên tục: mỗi lần chạy = 1 lần IDENTIFY gateway; Discord cho ~1000 lần/24h/TOKEN (dùng
  # chung với Bắp chung), vượt là huỷ mọi phiên + reset token → MỌI phiên Bắp câm. Vòng 15s cố định ≈ 5760 lần/ngày (S3).
  if (( SECONDS - bd >= 600 )); then cho=15; else (( cho = cho * 2 > 3600 ? 3600 : cho * 2 )); fi
  echo "$(date '+%F %T') phiên kênh $ID thoát (mã $ma), chạy lại sau ${cho}s..."
  sleep $cho
done
