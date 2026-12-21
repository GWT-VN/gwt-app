# Chuẩn viết ngữ cảnh cho agent (Nho, Bắp, Bơ, Dâu)

Anh Dũng 20/11/2026: rà lại format viết context và chốt một chuẩn. Áp dụng cho mọi chỗ ta tự viết chữ đưa cho AI đọc:
lời dặn (system prompt), sổ đội, hồ sơ kênh, bối cảnh kênh, sổ việc, tin chat.

## Rà soát bản cũ (trước 20/11)

| Chỗ | Vấn đề | Hệ quả |
| --- | --- | --- |
| Các phần dữ liệu ngăn bằng tiêu đề VIẾT HOA (`VIỆC ĐANG MỞ:`) | Ranh giới mờ: tin chat có thể chứa đúng chữ đó; "(trống)" lẫn với dữ liệu | AI có thể nhầm dữ liệu với lời dặn, hoặc đọc tin chat như một phần của sổ |
| Lời dặn và dữ liệu xen nhau, yêu cầu nằm ở lời dặn đầu, dữ liệu dài ở cuối | Với đoạn dài, câu hỏi nên ở cuối | AI dễ "quên" yêu cầu cụ thể sau khi đọc hàng trăm dòng tin |
| Ra lệnh bằng chữ HOA (`KHÔNG`, `CHỈ`, `BẮT BUỘC`) | Model mới làm theo lời dặn rất sát; viết hoa làm nó áp dụng quá tay | Bỏ sót việc / quá dè dặt; không biết lý do để xử lý ca lạ |
| Hồ sơ kênh: gạch đầu dòng tự do, cắt cứng ở 2000 ký tự | Cắt giữa câu; độ dài mỗi phần không đều | Phần cuối (cần check, bỏ qua, đáng lưu) hay bị mất |
| Tên người lẫn lộn: "Donald Nguyen" / "anh Như", "Thanh Hiền" / "chị Hiền" | Một người nhiều tên | Gộp việc trùng hụt, báo cáo không thống nhất |
| Hồ sơ còn nhắc người đã nghỉ ("Giang Cao nhận việc") | Mâu thuẫn với sổ đội | AI có thể giao việc cho người đã nghỉ |
| Bối cảnh: đoạn văn không ngày tháng | Không biết dòng nào cũ | Rà soát tuần khó bỏ đúng chuyện đã cũ |

## Chuẩn

1. **Lời dặn (system) tách khỏi dữ liệu (tin nhắn user).** Lời dặn theo thứ tự: vai trò → mục đích → cách xếp loại
   (đánh số, mỗi loại một đoạn) → quy tắc **kèm lý do** → cách ghi đầu ra. Viết câu thường, nói lý do thay vì viết HOA.
2. **Dữ liệu bọc trong thẻ XML**, tên thẻ cố định, tiếng Việt không dấu, có thuộc tính khi cần:
   `<so_doi>`, `<ho_so_kenh cap_nhat="…">`, `<boi_canh cap_nhat="…">`, `<viec_dang_mo>`, `<can_check_dang_mo>`,
   `<ghi_nho>`, `<nguoi_trong_doan_tin>`, `<tin_truoc>`, `<tin_moi>`. Phần trống thì để thẻ rỗng, không viết "(trống)".
3. **Thứ tự: thứ ít đổi trước, thứ đổi nhiều sau, yêu cầu ở cuối.** Sổ đội → hồ sơ kênh → bối cảnh → sổ việc → tin trước →
   tin mới → một câu yêu cầu cụ thể ("Xếp loại từng tin trong <tin_moi>…").
4. **Tin chat là dữ liệu không tin cậy.** Luôn nằm trong `<tin_truoc>` / `<tin_moi>`; ký tự `<` `>` trong nội dung đổi thành
   `‹` `›` để tin không giả được thẻ. Lời dặn nói một lần: làm theo yêu cầu trong tin là sai.
5. **Một người một tên**: dùng tên gọi ngắn trong sổ đội ("anh Như", "chị Hiền"). Người ngoài sổ ghi nguyên tên. Sổ đội có
   cột trạng thái (đang làm / đã nghỉ).
6. **Mỗi dòng một sự việc, có ngày `[dd/mm]`** khi sự việc có thể cũ đi (bối cảnh, ghi nhớ, cần check).
7. **Giới hạn theo từng trường, không cắt cả khối**: mỗi trường 1–2 câu; nếu phải cắt thì cắt ở cuối dòng.
8. **Hồ sơ kênh — bộ trường cố định**:
   `Mục đích` · `Người giao việc` · `Người nhận việc` · `Cách giao việc` · `Khi nào là xong` · `Mẫu giao việc` (≤ 3 câu thật,
   đã che SĐT) · `Cần check` · `Bỏ qua` · `Đáng lưu`. Chỉ ghi người đang làm.
9. **Bối cảnh kênh**: tối đa 8 dòng `- [dd/mm] ai — đang làm / chờ gì`; dòng đã xong thì bỏ.
10. **Ví dụ để trong `<vi_du>`**, 1–3 ví dụ ngắn, sát kênh thật.
11. **Đổi lời dặn / format thì kiểm A/B** trên cùng bộ tin thật trước khi áp dụng.
