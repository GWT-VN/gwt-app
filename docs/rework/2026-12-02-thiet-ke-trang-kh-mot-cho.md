# Trang KH một chỗ — thiết kế ngắn (02/12/2026)

CEO 02/12: "mọi thứ tích hợp về một chỗ KH thôi, data cũng lấy từ đó ra". Giữ bố cục hiện tại (cột khách bên phải + tab),
thêm tab; CEO thêm bớt khi xem. UI chỉnh sau khi xong cấu trúc ("UI đang hơi loạn").

## Tab (`?tab=`)

| Tab | Nội dung đợt này | Nguồn dữ liệu |
|---|---|---|
| Thông tin | giữ nguyên (tổng quan) | như cũ |
| Máy | bảng Sản phẩm đã mua (`KhoiMay`) | máy của khách (như cũ) |
| Bảo trì & lõi | giữ nguyên | như cũ |
| Việc | trống "chưa nối" | Việc gắn khách (`work` liên kết `loai='khach'`) — cần truy vấn ngược theo `khach_id`, làm bước sau |
| Đơn hàng | trống "chưa nối" | đơn Sales (Sheet → bảng tổng) — chờ gộp khách |
| Nhật ký | ô viết ghi chú + dòng ghi chú/hoạt động mới → cũ | ghi chú (chưa có nơi lưu) + hoạt động suy từ ticket/máy/bảo trì |
| Ticket | giữ nguyên, vẫn cuối (CEO 30/11) | như cũ |

Thứ tự là đề xuất của Claude (Ticket cuối theo CEO 30/11); CEO đổi khi xem.

## Nhật ký = chỗ của ghi chú

- Mỗi dòng có **nguồn** nhìn ra được: icon + chữ.
  - `tay` — nhân viên gõ ("ghi chú").
  - `ai` — trợ lý AI tóm tắt hội thoại Pancake ("tóm tắt hội thoại Pancake · n tin").
  - `pancake` — mốc từ Pancake/CRM (lead mới, khách để lại SĐT…), màu mốc `info` = phía khách.
- Ô viết (DS `Composer`) đặt TRÊN, dòng mới → cũ (kiểu ghi chú CRM). Hoạt động hệ thống (tạo ticket, lắp máy, bảo trì xong)
  xen chung theo ngày.
- **Chưa có nơi lưu**: ghi chú gõ vào chỉ giữ trên trang (tải lại là mất), có dòng nói rõ. Nơi lưu (bảng ghi chú khách,
  1–1 theo khách bảng tổng, Masterdata) làm cùng đợt gộp khách — đi đủ workflow DDL.
- Khách demo (`/khach/DEMO-KH-…`) có ghi chú mẫu đủ 3 nguồn để xem giao diện.

## Chưa làm (bước sau)

- Màn danh sách chung (ticket, lịch KT, Việc, đơn) bấm dòng → mở trang KH đúng tab.
- Tab Việc đọc thật (truy vấn ngược liên kết `khach`).
- Lọc Nhật ký theo nguồn (khi ghi chú nhiều).
- Nối Pancake: webhook tin nhắn → AI tóm tắt → ghi chú `ai` (nghiên cứu: `2026-12-02-nghien-cuu-pancake-crm-api.md`).
