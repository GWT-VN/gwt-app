# Tắt hẳn bot (cửa sổ bot bị ẩn nên không đóng tay được). Tắt vòng lặp start-bot.ps1 trước rồi mới tới claude.
# Bot sẽ tự bật lại ở lần mở phiên Claude Code / đăng nhập Windows kế tiếp.
$all = Get-CimInstance Win32_Process
$all | Where-Object { $_.CommandLine -like '*start-bot.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$all | Where-Object { $_.CommandLine -like '*plugin:discord@claude-plugins-official*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
