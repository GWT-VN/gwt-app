# Gọi từ hook SessionStart (~/.claude/settings.json) và task "GWT Assistant bot" (lúc đăng nhập + lặp mỗi 10 phút).
# - Bot chưa chạy        -> mở start-bot.ps1 trong cửa sổ ẨN.
# - Bot chạy bình thường -> không làm gì.
# - Bot KẸT (claude chạy > 2 phút mà plugin Discord (bun) chưa lên = đang chờ hộp thoại, vd hỏi trust thư mục)
#   -> tắt bản kẹt, mở lại bằng cửa sổ HIỆN để người dùng thấy và trả lời hộp thoại.
# Im lặng, không chặn phiên. Tắt bot: .\stop-bot.ps1
$all = Get-CimInstance Win32_Process
$bot = $all | Where-Object {
  $_.CommandLine -like '*plugin:discord@claude-plugins-official*' -or $_.CommandLine -like '*start-bot.ps1*'
}
$style = 'Hidden'
if ($bot) {
  $claude = $bot | Where-Object { $_.Name -eq 'claude.exe' } | Select-Object -First 1
  if (-not $claude) { exit 0 }  # vòng lặp đang chờ 15s để chạy lại claude
  $bun = $all | Where-Object { $_.ParentProcessId -eq $claude.ProcessId -and $_.Name -eq 'bun.exe' }
  if ($bun -or ((Get-Date) - $claude.CreationDate).TotalSeconds -lt 120) { exit 0 }
  $bot | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  $style = 'Normal'
}
Start-Process powershell.exe -WindowStyle $style -ArgumentList @(
  '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSScriptRoot\start-bot.ps1`""
)
