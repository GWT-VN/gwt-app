# Chấm công — lệnh

- `xem_tin_cham_cong(chat_id, message_id)`: đọc lại tin, bộ máy chỉ tính, không ghi. `ket_qua`: `ghi` · `gan_anh` (ảnh gửi muộn cho ngày đã có dòng) · `nhac` · `im` · `da_xu_ly`.
- `ghi_tin_cham_cong(chat_id, message_id)`: khi `ket_qua` là `ghi` hoặc `gan_anh`.
- `nhac_sua_cham_cong(chat_id, message_id, loi_nhan)`: khi `ket_qua` là `nhac`.
- `tin_chua_xu_ly_cham_cong()`: quét bù khi phiên khởi động lại → `{ ds, loi }`; xử lý từng tin trong `ds` bằng `xem_tin_cham_cong`.
