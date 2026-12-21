# Bắp kênh riêng — kế hoạch triển khai

**Goal:** Bắp được thêm vào kênh Discord mới → Mac mini tự mở phiên Claude riêng cho kênh (nhớ + tasklist riêng), không sửa
cấu hình tay; luồng Bắp chung / Admin / Pancake không đổi.

**Spec:** `docs/superpowers/specs/2026-10-19-bap-kenh-rieng-design.md` (đã chốt, lựa chọn mặc định, spike S1–S12).

**Tech Stack:** Node ≥ 20 ESM (`node:test`), `@modelcontextprotocol/sdk` + `zod` (shopee/node_modules), zsh, tmux, launchd.

## Global Constraints

- Không sửa `mac/start-bot.sh`, `mac/watchdog.sh`, access.json chung, phiên Admin, Pancake.
- Phiên kênh: `--permission-mode dontAsk`, không Edit/Write/Bash/WebFetch, không MCP `bap`; token không in/log, không chép
  (`.env` symlink).
- Tên tmux phiên kênh không bắt đầu bằng `bap` (tmux khớp tiền tố, spec mục 3).
- Test không gọi Discord thật (fake api/tmux, thư mục tạm).

## Tasks

- [x] **1. `kenh/phat-hien.mjs` + `kenh/phat-hien.test.mjs` + `kenh/nguoi-goi.json`** — liệt kê/probe, mở/dừng/mở lại, vượt
  trần, giữ sống, `--chup`, `--dry`. Test: chưa chụp, kênh mới, nhóm bỏ qua, 403 → dừng một lần → mở lại, 429/lỗi mạng, kênh
  bị xoá, vượt trần, chụp, dry.
- [x] **2. `shopee/mcp-kenh.mjs` + `shopee/mcp-kenh.test.mjs`** — `doc_lich_su_kenh`, `luu_tasklist`, `ghi_nho`, tri thức.
  Test qua InMemoryTransport: đúng 6 lệnh khớp allow, kênh khác bị từ chối / thread được, before/limit, " ⏎ ", embed, hết
  lịch sử, forum, trần dung lượng.
- [x] **3. `kenh/bot-settings.json`, `kenh/start-kenh.sh`, `kenh/huong-dan.md`.**
- [x] **4. `mac/chay-dinh-ky.sh` (case `kenh`), `mac/cai-launchd.sh` (`com.gwt.bap.kenh` 120s, cả hai vòng `for n`).**
- [x] **5. `mac/cau-hinh.test.mjs`** — allow đúng 10 mục, deny ⊇ chung, hook `$BAP_REPO` + `|| exit 2`, start-kenh.sh, launchd,
  luồng chung không đụng.
- [x] **6. RUNBOOK mục "Kênh riêng".**
- [x] **7. Test xanh:** `node --test hooks/chan-discord.test.mjs mac/cau-hinh.test.mjs mac/va-plugin.test.mjs
  kenh/phat-hien.test.mjs` và `cd shopee && npm test`.
- [ ] **8. Triển khai trên Mac mini** — chủ dự án theo Checklist ở spec mục 8; điền kết quả đo S3/S4/S5 vào spec mục 4.
