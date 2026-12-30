# Kiểm tra git và portfolio

Mục đích: biết ứng viên tự làm được gì, không phải đếm số repo.

1. Lấy tài khoản từ CV, kể cả link ẩn trong PDF. Không có thì thử tên dự án hoặc tên tài khoản. Chỉ gán cho ứng viên khi có ít nhất hai dấu hiệu khớp (tên, email, dự án). Không chắc thì ghi "Không có trong CV" và xin link. Link CV tự ghi cũng cần đối chiếu: nếu không khớp người thì không tính vào điểm, ghi "chưa xác minh chính chủ" cạnh link và hỏi lại.
2. Chạy `python3 -I scripts/xem_github.py <tài khoản>` để xem repo gốc hay fork, số commit của chính chủ, số ngày có commit, commit có Claude đồng tác giả. Nếu `gh` lỗi hoặc hết lượt, mở trang GitHub bằng trình duyệt.
3. Clone nông vào thư mục tạm (`git clone --depth 50`), đọc phần lõi của dự án CV khoe nhất. Không cài, không chạy.

| Câu hỏi | Dấu hiệu tốt | Dấu hiệu cần hỏi |
|---|---|---|
| Code có làm đúng điều CV ghi? | Có phần xử lý thật | README nói có model AI, code chỉ so khớp từ khoá |
| Công nghệ có khớp? | Trùng CV | CV ghi Java, repo toàn TypeScript |
| Làm một mình hay nhóm? | CV ghi rõ vai trò | Commit phần lớn của người khác mà CV không nói |
| Quá trình làm? | Commit rải nhiều ngày | Đẩy lên một lần. Chưa chắc xấu, nhưng cần hỏi |
| Dùng AI thế nào? | Có quy tắc duyệt, có test | Không giải thích được code AI viết |
| Ý thức bảo mật? | Dùng .env.example | Đăng khoá thật, code hoặc dữ liệu của công ty cũ |

Dùng Claude để code là điểm cộng cho AI Specialist, vì đó chính là công việc. Thấy khoá có vẻ thật thì chỉ báo có, không chép ra và không thử dùng.
