# Handoff 2026-11-17 — làm tiếp từ máy Mac cá nhân

> ⚠️ **Lỗi thời một phần (23/11/2026):** viết TRƯỚC khi tách repo. Chỗ nào ghi `gwt-discord-bot` (clone, `~/Bots/gwt-discord-bot`)
> thì dùng `GWT-VN/GWT-Agent-Team` / thư mục `~/Bots/GWT-Agent-Team` — repo cũ đã gộp vào đây và archive. Đọc mục
> "Repo cũ đã NGỪNG" trong [`README.md`](../README.md) trước, nhất là bẫy lịch launchd trùng tên trên Mac mini.

Viết cho phiên Claude Code mở trên **máy Mac cá nhân của chủ dự án** (không phải Mac mini chạy bot). Mac mini
(`gwtai@bella-mac-mini.tail0de2dd.ts.net`, Tailscale) là máy CHẠY bot; máy này chỉ để sửa code và điều khiển Mac mini.

## Chuẩn bị trên máy Mac này (kiểm trước, đừng giả định)

1. **Repo:** tìm bản clone `gwt-discord-bot` trên máy; chưa có thì `gh repo clone GWT-VN/gwt-discord-bot`. Kiểm
   `gh api user -q .login` đúng tài khoản tổ chức trước lệnh `gh` đầu tiên. `git pull` cho ngang `origin/main`.
2. **Mở phiên ở thư mục CHA của repo**, không mở trong repo: `.claude/settings.json` của repo cố ý khoá Edit/Write/Bash
   (rào cho bot). KHÔNG sửa file đó.
3. **Vào Mac mini:** cần Tailscale đang bật trên máy này và SSH bằng khoá. Thử
   `ssh gwtai@bella-mac-mini.tail0de2dd.ts.net true`; hỏi mật khẩu = khoá máy này chưa có trong `authorized_keys` của
   `gwtai` → nhờ chủ dự án thêm khoá công khai (`~/.ssh/id_ed25519.pub`), không tự đặt mật khẩu. Lệnh qua SSH phải
   `export PATH=/opt/homebrew/bin:$PATH` (node, npm, gh, brew).
4. Test: `cd shopee && node --test` (lệnh `node --test shopee/` không chạy trên Node 24).

## Đã xong hôm nay (phiên trên PC Windows)

- **Bản tin đơn Shopee #e-com sót đơn** — commit `9f9a7d1` trên `main`, Mac mini đã pull và đang chạy:
  - 🆕 luôn xét lại 24h qua (`XET_LAI`), chống trùng bằng `daBao.moi`. Trước đây mốc cứng `banTruoc` bỏ vĩnh viễn đơn
    mà Shopee trả về trễ.
  - Giờ lẻ (chế độ `moi`): đơn mới mà hạn giao gấp không còn bị xoá cùng ⏰.
  - `shopee/api.mjs` `goiTho`: GET quá hạn giờ / lỗi mạng thử lại đúng 1 lần; POST không thử lại (ghi shop, làm mới
    token). Lý do: bản tin 23h 16/11 chết vì một lời gọi chậm quá 15 giây.
- **gh trên Mac mini** đăng nhập lại (token ở `~/.config/gh/hosts.yml`) + `gh auth setup-git` → `git pull` trên Mac mini
  chạy được qua SSH. Mac mini dùng git 2.39 không đặt `pull.rebase` → luôn `git pull --no-rebase --no-edit`.

## Tình trạng Mac mini lúc viết (12h VN 17/11)

| Mục | Tình trạng |
| --- | --- |
| Ổ đĩa | Đầy (còn 261 MB → ~2 GB sau khi dọn dở). Lượt bản tin 12h ĐÃ đăng nhưng crash khi lưu `.trang-thai.json` (`ENOSPC`) |
| Hệ quả | Lượt chạy kế tiếp báo lại các đơn 🆕 của lượt 12h **một lần** (trạng thái vẫn là của lượt 11h). Không phải lỗi code |
| `main` trên Mac mini | Lệch `origin/main`: có 4 commit "link Sheet" (cũng ở nhánh `origin/feat/bot-kem-link-sheet`) + 1 commit gộp; chưa có `8c1c074`, `779f909` |
| Truy cập từ xa | Tailscale PC↔Mac mini đi vòng relay Singapore (~107 ms); Mac mini dùng Wi-Fi 2.4 GHz; Chrome Remote Desktop host đã cài, CHƯA bật |
| Deskflow | Chưa cài trên Mac mini (tap `deskflow/tap` đã thêm + trust; `brew install deskflow` hỏng vì hết ổ) |

## Việc còn mở (theo thứ tự)

1. **Dọn ổ Mac mini** (chủ dự án tự dọn; phiên chỉ đo qua SSH và đề xuất, không tự xoá). Giữ trống ≥ 10 GB. Đo được:
   cache npm 1,2 GB, cache uv 1,2 GB, Adobe 2026 ~22,5 GB, `~/.colima` 13 GB (máy ảo Docker, đang tắt), Claude
   `vm_bundles` 10 GB, user `vp` 2,4 GB, ~60 GB nằm chỗ cần quyền admin (System Settings → General → Storage trên Mac mini).
   Đo: `df -h /System/Volumes/Data`.
2. **Kiểm bản tin sau khi dọn** (qua SSH): `tail -5 ~/Bots/gwt-discord-bot/logs/com.gwt.bap.shopee.log` mỗi giờ phải là
   `bản tin OK`, không còn `ENOSPC`. File thừa `shopee/.trang-thai.json.tam` (bản ghi dở) xoá được nếu còn.
3. **Pull `8c1c074` lên Mac mini (phiên khác: giá khuyến mại đọc từ artifact) — CẨN THẬN:** commit này bỏ
   `shopee/gia-plan.json` khỏi git. Bản trên Mac mini chưa sửa so với git → pull sẽ XOÁ file, bản tin mất plan
   ("chưa đọc được plan"). Chạy trên Mac mini (qua SSH):

   ```sh
   cd ~/Bots/gwt-discord-bot && cp shopee/gia-plan.json ~/gia-plan.bak.json \
     && git pull --no-rebase --no-edit && cp -n ~/gia-plan.bak.json shopee/gia-plan.json
   ```

   Bản cũ (11/11) đủ cho bản tin; `scripts/xuat-khuyen-mai.py` mới cần bản có cột `trang_thai` → máy có
   `shopee/gia-plan.json` mới (xuất từ artifact bằng `shopee/xuat-plan.mjs`) chạy `sh scripts/day-gia-len-mac.sh`
   (xem RUNBOOK mục bản tin; script mặc định SSH vào `gwtai@100.124.102.125`).
4. **4 commit "link Sheet" đang chạy thật trên Mac mini nhưng chưa vào `main` trên GitHub** — gộp
   `feat/bot-kem-link-sheet` vào `main` là quyết định của chủ dự án / phiên làm tính năng đó. Không tự push `main` từ
   Mac mini.
5. **Bật Chrome Remote Desktop trên Mac mini** (cần màn hình Mac mini một lần, qua VNC/Screen Sharing): Chrome →
   `remotedesktop.google.com/access` → Truy cập từ xa → Bật, đặt tên + PIN ≥ 6 số → System Settings → Privacy &
   Security → bật `ChromeRemoteDesktopHost` ở **Accessibility** và **Screen & System Audio Recording**. Kiểm qua SSH:
   `pgrep -lf remoting_me2me_host` có tiến trình và có `/Library/PrivilegedHelperTools/org.chromium.chromoting.json`.
   Từ máy này: Chrome → cùng trang, cùng tài khoản Google → chọn Mac mini → PIN. Mac↔Mac còn có Screen Sharing
   (`vnc://bella-mac-mini.tail0de2dd.ts.net`) nhưng qua relay vẫn giật.
6. **Đường truyền mượt hơn:** bật UPnP (hoặc IPv6) trên router chỗ Mac mini (`192.168.0.1`); cắm dây LAN cho Mac mini
   (cổng `en0` đang bỏ trống); cập nhật Tailscale trên Mac mini (1.102.4). Kiểm từ máy này:
   `tailscale ping bella-mac-mini` ra `via <ip>:<port>` thay vì `via DERP(...)` là đã nối thẳng (đo lại từ máy này,
   mạng của máy này khác PC).
7. **Deskflow (tuỳ chọn, chỉ có ích khi màn hình Mac mini đặt cạnh máy đang dùng):** sau khi dọn ổ,
   `brew install deskflow` trên Mac mini; máy có bàn phím là server, Mac mini là client trỏ về IP Tailscale của server,
   tên màn hình `GWTs-Mac-mini`; cấp Accessibility (app `Deskflow` + tiến trình `deskflow`) và Local Network.
