#!/bin/zsh
# Sao lưu đêm: bộ nhớ từng kênh (~/Bots/bap-kenh) + thư mục agent (~/Bots/agent-*, bỏ .git) + ~/.claude/channels/*/access.json (chỉ file này) + trạng thái bot → ~/Bots/.sao-luu-dem/<YYYY-MM-DD>.tar.gz, giữ 14 bản mới nhất.
# Không đưa vào: .env, mcp.json, credentials.json, token*.json, node_modules, .venv.
# ponytail: sao lưu cùng máy — chống xoá nhầm, không chống hỏng ổ; thêm bản ra ngoài máy (Drive) khi cần
DIR="${0:A:h:h}"
umask 077 # bản sao lưu chỉ chủ máy đọc được
setopt null_glob
BOTS="$HOME/Bots"; DEM="$BOTS/.sao-luu-dem"
NGAY="${SAO_LUU_NGAY:-$(date +%F)}" # SAO_LUU_NGAY chỉ để test giả ngày
mkdir -p "$DEM" "$DIR/logs" && chmod 700 "$DEM"
cd "$DIR" || exit 1
tmp="$DEM/.$NGAY.tar.gz.tmp"
muc=(shopee/.*.json(N) shopee/gia-plan.json(N) shopee/van-don(N) shopee/xuat(N) du-lieu(N) tro-ly/phien(N)) # (N): thiếu thì bỏ qua
loai=(--exclude=.env --exclude='.env.*' --exclude=mcp.json --exclude=credentials.json --exclude='token*.json' --exclude=node_modules --exclude=.venv --exclude=.git
  --exclude='*token*' --exclude='*credential*' --exclude='*mcp*.json' --exclude='*.env' --exclude='.env*' --exclude='*.pem' --exclude='*.key' --exclude='*secret*')
agent=($BOTS/agent-*(N/:t)); kenh=($HOME/.claude/channels/*/access.json(N:s,$HOME/.claude/,,)) # (N): thiếu thì bỏ qua
args=(); [[ -d $BOTS/bap-kenh ]] && args+=(-C "$BOTS" bap-kenh); (( $#agent )) && args+=(-C "$BOTS" $agent); (( $#kenh )) && args+=(-C "$HOME/.claude" $kenh); (( $#muc )) && args+=(-C "$DIR" $muc)
loi() { rm -f "$tmp"; print -r -- "{\"ngay\":\"$NGAY\",\"loi\":\"$1\"}" >> "$DIR/logs/sao-luu.log"; echo "sao lưu lỗi: $1" >&2; exit 1 }
tar -czf "$tmp" $loai $args 2>/dev/null || loi "tar thất bại"
mv "$tmp" "$DEM/$NGAY.tar.gz" || loi "mv thất bại"
# giữ 14 bản mới nhất (tên theo ngày nên xếp tên = xếp thời gian)
cu=("$DEM"/*.tar.gz(N)); (( $#cu > 14 )) && rm -f -- ${cu[1,-15]}
so_file=$(tar -tzf "$DEM/$NGAY.tar.gz" | grep -vc '/$')
byte=$(stat -f %z "$DEM/$NGAY.tar.gz")
print -r -- "{\"ngay\":\"$NGAY\",\"byte\":$byte,\"so_file\":$so_file}" >> "$DIR/logs/sao-luu.log"
