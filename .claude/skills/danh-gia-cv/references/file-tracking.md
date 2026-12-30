# Drive và file tracking

Tìm trên Drive theo tên, không ghi ID vào đây vì repo công khai:

- Folder `2027 Recruitment` (trong folder HR), bên trong có folder CV từng vị trí, ví dụ `01. AI Specialist`
- Sheet `Tracking ứng viên 2027`
- Doc `Kịch bản phỏng vấn` (link trong tab Danh mục)

Ra nhiều kết quả trùng tên thì chọn file nằm trong folder `2027 Recruitment`. Không thấy thì hỏi CEO, không tự tạo file mới.

Nếu có skill google-workspace, đọc nó trước.

## Tải CV

Tên file: `<Vị trí> - <Họ tên> - CV <YYYY-MM-DD>.pdf`. File khác PDF thì giữ đuôi gốc. Đặt `disableConversionToGoogleType: true`, nếu không Drive đổi PDF thành Google Doc. App có thể từ chối file nằm trong Downloads, khi đó chép bản tạm vào scratchpad rồi tải.

## Ghi Sheet

Đọc cột A để tìm dòng trống đầu tiên. Không ghi đè dòng CEO hoặc HR đã sửa. Mã nối tiếp theo vị trí: AI-001, AI-002.

| Tab | Cột tự nhập | Cột có công thức, để `null` khi ghi |
|---|---|---|
| Ứng viên | A mã, B tên, C vị trí, D ngày nhận, E nguồn, F SĐT, G email, H link CV, I git, L vòng, M trạng thái, O việc tiếp, P hạn, Q phụ trách, R lương, S ngày đi làm, T nhận xét | J điểm, K đề xuất, N tương tác gần nhất |
| Nhật ký vòng | A mã, C vòng, D ngày, E người đánh giá, F kết quả, G điểm /5, H nhận xét, I link | B tên |
| Chấm CV AI Specialist | A mã, C-H điểm, K bằng chứng, L cần kiểm chứng, M câu hỏi | B tên, I tổng, J đề xuất |
| Danh mục | Vòng, trạng thái, vị trí | |
| Tổng quan | Không nhập gì | Tất cả |

- SĐT ghi có dấu nháy đơn ở đầu (`'09...`) để giữ số 0. Ngày ghi `YYYY-MM-DD`.
- Ngày nhận CV và ngày trong tên file là ngày CEO gửi CV cho Claude. Nguồn: TopCV nếu CV có dấu TopCV, không rõ thì hỏi. Hạn, phụ trách, lương để trống đến khi có.
- Tên viết có dấu. CV không dấu thì lấy tên có dấu ở phần TopCV in thêm, không có thì giữ nguyên.
- Tab chấm: C tự build, D tự động hoá, E content/video, F cẩn thận, G tự học, H lương/đào tạo.
- Nhật ký cột G (điểm /5) để trống ở vòng lọc CV, chỉ dùng từ vòng gọi trở đi. Người đánh giá ở vòng lọc là "Claude".
- Công thức đã kéo sẵn tới dòng 300 (Ứng viên), 500 (Nhật ký), 60 (tab chấm). Vượt quá thì chép công thức dòng trên xuống.
- Link CV: `=HYPERLINK("https://drive.google.com/file/d/<id>/view","Mở CV")`.
- Vòng, trạng thái, kết quả phải đúng chữ trong Danh mục, vì ô có danh sách chọn. Ứng viên mới: "1. Lọc CV", "Chờ duyệt", nhật ký "Chờ kết quả".
- Mỗi vòng thêm một dòng nhật ký, không sửa dòng cũ, để giữ hồ sơ.
- Chỉ chuyển vòng hoặc ghi "Dừng" sau khi CEO quyết.
- Ghi xong đọc lại Tổng quan: tổng CV phải tăng đúng số người vừa thêm.

## Thêm vị trí

1. Thêm dòng ở Danh mục cột F, G, H (tên, mã, link JD) và tạo folder CV `02. <Vị trí>`.
2. Nhân bản tab chấm, đổi tiêu chí và trọng số theo file tiêu chí đã duyệt, xoá dòng ứng viên cũ.
3. Ở tab Ứng viên, công thức J và K của các dòng vị trí đó phải trỏ sang tab chấm mới.
