# Môi trường chung cho mọi script admin/mac/ (launchd chạy với PATH tối thiểu, không đọc ~/.zshrc). Chép mac/env.sh của Bắp
# (không source chéo: đổi bên Bắp không được lặng lẽ đổi phiên Admin).
export PATH="/opt/homebrew/bin:$HOME/.local/bin:$HOME/.bun/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export LANG="en_US.UTF-8"
# Không nạp connector claude.ai vào phiên bot. KHÔNG dùng --strict-mcp-config: tắt luôn plugin Discord.
export ENABLE_CLAUDEAI_MCP_SERVERS=false
# Mạng Mac mini: IPv6 hỏng, IPv4 bắt tay ~0,8 s > ngưỡng 250 ms "happy eyeballs" của Node → fetch Google lỗi "failed, reason:"/ETIMEDOUT.
# Ưu tiên IPv4 + cho mỗi địa chỉ 5 s (06/11/2026, lỗi soquy-bu đọc _state sổ Quỹ chị Trang).
export NODE_OPTIONS="--dns-result-order=ipv4first --network-family-autoselection-attempt-timeout=5000"
