# Gọi từ hook SessionStart trong ~/.claude/settings.json: mỗi lần mở phiên Claude Code,
# và task "GWT Assistant bot" (Task Scheduler, lúc đăng nhập Windows): nếu bot chưa chạy thì mở
# start-bot.ps1 trong cửa sổ ẨN. Im lặng, không chặn phiên. Tắt bot: .\stop-bot.ps1
$running = Get-CimInstance Win32_Process | Where-Object {
  $_.CommandLine -like '*plugin:discord@claude-plugins-official*' -or $_.CommandLine -like '*start-bot.ps1*'
}
if ($running) { exit 0 }
Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @(
  '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSScriptRoot\start-bot.ps1`""
)
