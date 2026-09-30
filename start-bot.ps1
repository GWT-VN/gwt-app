# Khởi động bot Bắp (Claude Code + Discord channel). Tự bật: autostart.ps1 (task Windows + hook SessionStart).
# Chạy tay để xem bot báo gì: mở PowerShell ở thư mục này, gõ  .\start-bot.ps1  (tắt bản đang chạy ẩn trước: .\stop-bot.ps1).
# Khoá quyền (cấu hình GĐ0, spec GWT-ERP 2026-09-30 §9.1; xem RUNBOOK.md):
#   1) --tools        : chỉ WebSearch + Read/Glob/Grep. KHÔNG WebFetch (đường rò khi bị lừa), không Bash, không sửa file
#   2) --add-dir      : đọc ĐÚNG 2 thư mục tri thức chatbot ERP + Wiki ERP. Wiki bật lại 2026-09-30 theo quyết định chủ dự án,
#                       biết rằng 2 kênh mở cho @everyone và 1 kênh cho role Editor (người xem kênh đọc được nội dung Wiki qua bot)
#   3) --settings bot-settings.json : allow đúng 3 tool Discord + WebSearch; deny sửa tin, tải tệp, PDF, MCP lạ;
#      tắt mọi plugin trừ discord; hook chặn đính kèm file / mention / giả khuôn ERP (fail-closed) + nhật ký logs/
#   4) --permission-mode dontAsk (VĨNH VIỄN): ngoài allow là tự từ chối, không hỏi ai
#   5) ENABLE_CLAUDEAI_MCP_SERVERS=false : không nạp connector claude.ai
#      KHÔNG dùng --strict-mcp-config: cờ đó tắt luôn plugin Discord (đo 2026-09-30).
Set-Location $PSScriptRoot
$env:ENABLE_CLAUDEAI_MCP_SERVERS = "false"
$erp = "D:\01_WORKS\03_GWT\10. Claude-workspace\gwt-discord-bot-erp\docs"
$wiki = "D:\01_WORKS\03_GWT\10. Claude-workspace\gwt-discord-bot-erp\lib\wiki\noi-dung"
# Vòng lặp: bot thoát/chết thì 15s sau tự chạy lại. Muốn tắt hẳn = .\stop-bot.ps1 (hoặc đóng cửa sổ nếu chạy tay).
while ($true) {
  claude --channels plugin:discord@claude-plugins-official --model claude-sonnet-5-5 `
    --tools "WebSearch,Read,Glob,Grep" `
    --add-dir "$erp\chatbot-knowledge" "$erp\chatbot-product-docs" "$wiki" `
    --settings "$PSScriptRoot\bot-settings.json" `
    --permission-mode dontAsk
  Write-Host "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') bot thoat (ma $LASTEXITCODE), chay lai sau 15s..."
  Start-Sleep 15
}
