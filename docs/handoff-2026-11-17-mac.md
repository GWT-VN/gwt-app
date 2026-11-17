# Handoff 2026-11-17 — việc còn lại trên Mac mini

Viết cho phiên Claude Code mở trên Mac mini. Mở phiên ở `~/Bots` (thư mục CHA), không mở trong `~/Bots/gwt-discord-bot`:
bot tự khoá Edit/Write/Bash trong thư mục của nó (`.claude/settings.json`, cố ý — KHÔNG sửa file đó).

## Đã xong hôm nay (phiên trên PC)

- **Bản tin đơn Shopee #e-com sót đơn** — commit `9f9a7d1` trên `main`, Mac đã pull và đang chạy:
  - 🆕 luôn xét lại 24h qua (`XET_LAI`), chống trùng bằng `daBao.moi`. Trước đây mốc cứng `banTruoc` bỏ vĩnh viễn đơn
    mà Shopee trả về trễ.
  - Giờ lẻ (chế độ `moi`): đơn mới mà hạn giao gấp không còn bị xoá cùng ⏰.
  - `shopee/api.mjs` `goiTho`: GET quá hạn giờ / lỗi mạng thử lại đúng 1 lần; POST không thử lại (ghi shop, làm mới
    token). Lý do: bản tin 23h 16/11 chết vì một lời gọi chậm quá 15 giây.
  - Test: `cd shopee && node --test` (lệnh `node --test shopee/` không chạy trên Node 24). Mac: 47/47 cho 3 file vừa sửa.
- **gh trên Mac** đăng nhập lại (token nằm ở `~/.config/gh/hosts.yml`) + `gh auth setup-git` → `git pull` chạy được cả
  qua SSH. Mac dùng git 2.39 không đặt `pull.rebase` → luôn `git pull --no-rebase --no-edit`.

## Tình trạng lúc viết (12h VN 17/11)

| Mục | Tình trạng |
| --- | --- |
| Ổ đĩa | Đầy (còn 261 MB → ~2 GB sau khi dọn dở). Lượt bản tin 12h ĐÃ đăng nhưng crash khi lưu `.trang-thai.json` (`ENOSPC`) |
| Hệ quả | Lượt chạy kế tiếp báo lại các đơn 🆕 của lượt 12h **một lần** (trạng thái vẫn là của lượt 11h). Không phải lỗi code |
| `main` trên Mac | Lệch `origin/main`: có 4 commit "link Sheet" (cũng ở nhánh `origin/feat/bot-kem-link-sheet`) + 1 commit gộp, chưa có `8c1c074` |
| Truy cập từ xa | Tailscale PC↔Mac đi vòng relay Singapore (~107 ms); Mac dùng Wi-Fi 2.4 GHz; Chrome Remote Desktop host đã cài, CHƯA bật |
| Deskflow | Chưa cài (tap `deskflow/tap` đã thêm + trust; `brew install deskflow` hỏng vì hết ổ) |

## Việc còn mở (theo thứ tự)

1. **Dọn ổ** (chủ dự án tự dọn, phiên chỉ đo và đề xuất, không tự xoá). Giữ trống ≥ 10 GB. Đo được: cache npm 1,2 GB,
   cache uv 1,2 GB, Adobe 2026 ~22,5 GB, `~/.colima` 13 GB (máy ảo Docker, đang tắt), Claude `vm_bundles` 10 GB, user
   `vp` 2,4 GB, ~60 GB nằm chỗ cần quyền admin (xem System Settings → General → Storage).
2. **Kiểm bản tin sau khi dọn:** `tail -5 logs/com.gwt.bap.shopee.log` mỗi giờ phải là `bản tin OK`, không còn `ENOSPC`.
   Xoá file thừa `shopee/.trang-thai.json.tam` nếu còn (bản ghi dở, không dùng).
3. **Pull `8c1c074` (phiên khác: giá khuyến mại đọc từ artifact) — CẨN THẬN:** commit này bỏ `shopee/gia-plan.json`
   khỏi git. Bản trên Mac chưa sửa so với git → pull sẽ XOÁ file, bản tin mất plan ("chưa đọc được plan"). Làm:

   ```sh
   cd ~/Bots/gwt-discord-bot && cp shopee/gia-plan.json ~/gia-plan.bak.json \
     && git pull --no-rebase --no-edit && cp -n ~/gia-plan.bak.json shopee/gia-plan.json
   ```

   Bản cũ (11/11) đủ cho bản tin; `scripts/xuat-khuyen-mai.py` mới cần bản có cột `trang_thai` → trên PC chạy
   `sh scripts/day-gia-len-mac.sh` để đẩy bản mới lên (xem RUNBOOK mục bản tin).
4. **4 commit "link Sheet" đang chạy thật nhưng chưa vào `main` trên GitHub** — gộp `feat/bot-kem-link-sheet` vào
   `main` là quyết định của chủ dự án / phiên làm tính năng đó. Không tự push `main` từ Mac.
5. **Bật Chrome Remote Desktop** (cần màn hình Mac một lần, qua VNC): Chrome → `remotedesktop.google.com/access` →
   Truy cập từ xa → Bật, đặt tên + PIN ≥ 6 số → System Settings → Privacy & Security → bật `ChromeRemoteDesktopHost` ở
   **Accessibility** và **Screen & System Audio Recording**. Kiểm: `pgrep -lf remoting_me2me_host` có tiến trình và có
   `/Library/PrivilegedHelperTools/org.chromium.chromoting.json`.
6. **Đường truyền mượt hơn:** bật UPnP (hoặc IPv6) trên router chỗ Mac (`192.168.0.1`) — phía PC sau CGNAT nên chỉ
   phía Mac mở được; cắm dây LAN cho Mac (cổng `en0` đang bỏ trống); cập nhật Tailscale Mac (1.102.4). Kiểm từ PC:
   `tailscale ping bella-mac-mini` ra `via <ip>:<port>` thay vì `via DERP(sin)` là đã nối thẳng.
7. **Deskflow (tuỳ chọn, chỉ có ích khi màn hình Mac đặt cạnh PC):** sau khi dọn ổ, `brew install deskflow`; PC là
   server, Mac là client trỏ về IP Tailscale của PC, tên màn hình `GWTs-Mac-mini`; cấp Accessibility (app `Deskflow` +
   tiến trình `deskflow`) và Local Network.
