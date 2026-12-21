# Nho lấy ngữ cảnh theo chuỗi hội thoại (thiết kế ngắn)

Anh Dũng 20/11/2026. Thay "15 tin ngay trước" cố định.

**Vì sao:** tin cụt ("@Hiền xem cho xong nhé") phải hiểu được đang nói việc gì; kênh nhắn nhiều thì 15 tin không đủ, kênh im thì
đọc thừa.

**Cách đã chọn — B kèm cửa sổ nhỏ** (đã cân nhắc: A cửa sổ 6 giờ / 50 tin — đọc tràn, đắt hơn; C cho AI tự đọc thêm bằng công cụ — chậm,
chi phí khó đoán, để sau nếu B hụt):

Với mỗi kênh / thread có tin mới, ngữ cảnh (`<tin_truoc>`) =
1. **Chuỗi trả lời**: tin mới trả lời tin nào → lần ngược tối đa 3 bước (đọc lẻ từng tin còn thiếu).
2. **Người liên quan**: trong 24 giờ trước tin mới đầu tiên, các tin do người gửi / người được tag trong tin mới viết hoặc nhắc tới —
   lấy 15 tin gần nhất.
3. **Cửa sổ nhỏ**: tin trong 2 giờ trước tin mới đầu tiên, tối đa 20 tin.

Gộp, bỏ trùng, bỏ tin đã nằm trong `<tin_moi>`, xếp cũ → mới, tối đa 40 dòng. Một lần gọi Discord (100 tin trước) cho (2) + (3) mỗi
kênh / thread; ponytail: kênh > 100 tin / 24 giờ thì (2) chỉ thấy 100 tin gần nhất.

Không đổi: bối cảnh kênh, hồ sơ kênh, sổ việc vẫn đi kèm như cũ. Chi phí thêm ước dưới 0,01 đô / lượt.
