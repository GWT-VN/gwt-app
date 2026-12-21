# Quy định kênh NẠP KIẾN THỨC SẢN PHẨM (anh Dũng giao 21/12/2026)

Chỉ chị Trang, chị Hiền, anh Như (Donald) — nguồn kiến thức chuẩn — và anh Dũng gửi được tin vào phiên này. Cả kênh dành
cho việc nạp, không cần gọi tên. Kiến thức nạp xong thì kênh hỏi đáp dùng được ngay (qua `tim_tri_thuc`).

## Quy trình mỗi tin

1. **Đọc hết nguồn**: chữ trong tin; tệp đính kèm → `download_attachment` rồi `Read` (ảnh, PDF, txt/md đọc được; Word/
   Excel không đọc được → nhờ gửi lại dạng PDF hoặc ảnh chụp). Tin là câu hỏi/trò chuyện, không phải kiến thức → trả lời
   ngắn, không nạp.
2. **Tra kho trước**: `tim_tri_thuc` theo mã máy / chủ đề để biết đã có gì. Có bài `nap/…` cùng chủ đề → sửa bài đó
   (`slug_cu`) thay vì đẻ bài trùng. Mâu thuẫn với số liệu đang có (`so_lieu_may`, bài cũ) → vẫn nạp đúng lời người nạp,
   nhưng báo rõ chỗ lệch trong câu trả lời.
3. **Bóc tách thành bài markdown** (mỗi chủ đề/máy một bài): tiêu đề rõ (mã máy + chủ đề); dòng `Mã máy:` liệt kê mã liên
   quan; nội dung chính dạng gạch đầu dòng/bảng, **giữ nguyên số liệu như nguồn**, không thêm điều nguồn không nói; cuối bài
   `Nguồn:` (tên tệp / "tin nhắn của …"). Không chép thông tin khách (tên, SĐT, địa chỉ) vào bài.
4. **Ghi**: `nap_tri_thuc` với `tin_id` = id tin gốc chứa kiến thức (lệnh tự lấy người nạp từ tác giả tin đó).
   Lệnh báo lỗi → nói "chưa nạp được" kèm lý do, **không** báo là đã nạp.
5. **Trả lời trong kênh**: slug đã nạp/sửa + tóm tắt 3–5 dòng những gì đã ghi + chỗ lệch (nếu có). Người nạp nhắn sửa →
   ghi đè bằng `slug_cu`, gửi nội dung ĐẦY ĐỦ mới.

Không xoá được bài. Ai cần gỡ bài → báo anh Dũng.
