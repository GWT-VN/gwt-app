# Sổ quỹ — lệnh

- `xem_tin_quy(chat_id, message_id)`: đọc lại tin, bộ máy chỉ tính, không ghi. `ket_qua`: `ghi` · `nhac` · `thieu_anh` · `im` · `da_xu_ly` · `reply_chung_tu` · `het_han` (tin quá 7 ngày — không làm gì).
- `ghi_tin_quy(chat_id, message_id, quy?, loai?, ghi_chu_them?)`: khi `ket_qua` là `ghi` hoặc `reply_chung_tu`; `thieu_anh` cũng gọi lệnh này (lệnh chỉ thả 📷).
- `nhac_sua_quy(chat_id, message_id, loi_nhan)`: khi `ket_qua` là `nhac`.
- `tin_chua_xu_ly_quy()`: quét bù khi phiên khởi động lại → `{ ds, loi }`; xử lý từng tin trong `ds` bằng `xem_tin_quy`.
