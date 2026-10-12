# Môi trường chung cho mọi script admin/mac/ (launchd chạy với PATH tối thiểu, không đọc ~/.zshrc). Chép mac/env.sh của Bắp
# (không source chéo: đổi bên Bắp không được lặng lẽ đổi phiên Admin).
export PATH="/opt/homebrew/bin:$HOME/.local/bin:$HOME/.bun/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export LANG="en_US.UTF-8"
# Không nạp connector claude.ai vào phiên bot. KHÔNG dùng --strict-mcp-config: tắt luôn plugin Discord.
export ENABLE_CLAUDEAI_MCP_SERVERS=false
