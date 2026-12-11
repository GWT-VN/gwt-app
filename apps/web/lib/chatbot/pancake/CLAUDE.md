# ⛔ Khu bot Pancake — ĐANG CHẠY THẬT, trả lời khách trên Facebook

Thư mục này (và `apps/web/scripts/pancake-*`) là bot Pancake chạy trên Mac mini **từ nhánh `rework/v2.0.0`**.
Sửa ở đây là đổi câu bot gửi cho khách thật ở lần deploy sau.

- **Không phải phiên làm bot → KHÔNG sửa file nào ở đây**, kể cả refactor, đổi tên, dọn import, sửa lint hàng loạt.
  Cần bot đổi gì thì ghi vào `BACKLOG.md` cho phiên bot.
- Phiên bot: nhánh tên có `chatbot` hoặc `pancake` (vd `feat/chatbot-<việc>`), cắt từ `rework/v2.0.0`, PR về `rework/v2.0.0`.
- Có rào máy: hook `.githooks/pre-commit` và check GitHub `Rào bot Pancake` chặn nhánh khác sửa các file này
  (`tools/scripts/rao-bot.sh`). Đừng tìm cách vòng qua.
- Deploy: `bash apps/web/scripts/pancake-deploy.sh` (test bot xanh mới đẩy). Runbook: `README.md` cùng thư mục.
