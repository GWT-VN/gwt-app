# Kết quả kiểm từng luồng v2 — 24/12/2026

Bấm thật trên máy (DB local, `CSKH_NGUON=md`), nhánh `rework/v2.0.0` ở `55007513`. Kế hoạch sửa: [2026-12-24-plan-sua-loi-kiem-luong.md](2026-12-24-plan-sua-loi-kiem-luong.md).

## Lỗi và nguyên nhân gốc (đã đọc code / đo)

| Mã | Lỗi | Nguyên nhân gốc | Đã sửa (24/12) |
|---|---|---|---|
| N1 | Kích hoạt BH chưa có serial, bổ sung serial, huỷ máy, sửa ngày BH cả bộ, cập nhật địa chỉ máy: báo xong mà trang khách không thấy; trên Cloudflare là sửa dữ liệu thật của app cũ | 5 action gọi `dataClient()` (SalesTracking) mà thiếu chốt `chanMd()`; trang khách đọc Masterdata | Chặn, báo "tạm làm ở app cũ". Ghi được trên v2: chờ đợt 3 |
| N2 | Sửa ô trong bảng, nút Lưu nằm ngoài vùng thấy | `viTriLuuDong` neo `right-0` theo cả dòng `<tr>`, không theo khung cuộn. Đo ở `/sales/gia/chinh-sach`: nút x=2120, khung hết ở 1806. **Bị cả khi đóng panel**, miễn bảng rộng hơn khung | Đã sửa ở khung chung |
| N3 | Kho › Kiểm kê: ghi số lệch luôn báo "Chưa ghi được sổ kho" | App gửi `nguon='app'`; `wh_kiemke_nguon_check` chỉ nhận `portal, sheet, supabase`. Live giống local; code ở `main` cũng gửi `app` | Đã sửa ở DB máy (migration `20261224100000`). **Chưa áp Masterdata thật**, chờ CEO duyệt |
| N4 | Khu Việc không thấy ticket / khách tạo ở v2 | `work_tim_erp`, `work_gan_erp`, `work.sinh_viec_tu_erp` đọc `public.tickets` / `cs_customers` của SalesTracking | Báo rõ ở ô tìm và Việc tự sinh. Sửa gốc: chuyển khu Việc sang Masterdata |
| V1 | Khuyến mãi hết hạn vẫn "Đang chạy" (12 chương trình) | Nhãn và lọc dùng `trang_thai`, không xét `den_ngay`. Giá thì đúng (`conHieuLuc`) | Đã sửa: Hết hạn / Sắp chạy tính theo ngày |
| V2 | "Kết thúc sớm" trên chương trình đã hết hạn đổi `den_ngay` thành hôm nay | `ketThucSom` ghi đè `den_ngay` không điều kiện | Đã sửa: chỉ kết thúc được chương trình đang / sắp chạy |
| V3 | Khách Sales nhận SĐT `12345` | `taoKhach` / `suaKhach` không kiểm; CSKH chặn bằng `chuanHoaSdt().hopLe` | Đã sửa; số cũ sai sẵn vẫn lưu được ô khác |
| V4 | Trang khách v2 không có nút Xoá khách | Chỉ màn cũ `?cu=1` gọi `xoaKhach` | Đã thêm nút ở form Chỉnh sửa |
| V5 | Gói bảo trì của máy lẻ không hiện ở trang khách | Khối Bảo trì chỉ hiện khi `laHeLocTong(m)` | Đã sửa cho máy khớp tên. Còn: khách nhiều máy mà gói bỏ trống Bộ máy thì chưa hiện |
| V6 | Form ticket hẹn "bổ sung serial ở chi tiết ticket sau" nhưng ticket không có chỗ | Ô Máy ở ticket chỉ liệt kê máy đã đăng ký cho khách | Đã sửa câu hướng dẫn |
| B1 | Tạo / sửa / xoá đơn, tạo / xoá khách Sales không có thông báo | Thiếu `thongBao.xong` | Đã thêm |
| B2 | Lịch bảo trì hiện `tang_noi_bo`, `hop_dong`; tìm "DN810" không ra | In thẳng mã; gói lưu mã nội bộ thay vì tên ngắn | Đã sửa; gói tạo từ nay lưu tên ngắn, gói cũ giữ mã cũ |
| B3 | Trước 7 giờ sáng, ngày mặc định là hôm qua | `new Date().toISOString()` lấy giờ UTC ở 24 chỗ | Đã sửa cả ngày và tháng, có test lưới |
| B4 | `/dang-ky-bh` nói khách mới "chờ admin duyệt" | Câu cũ; khách mới đã được duyệt luôn | Đã sửa câu |

## Không thuộc đợt này
- Cho v2 ghi máy / bảo hành vào Masterdata: đợt 3 của lộ trình chuyển dữ liệu.
- Cho khu Việc thấy ticket và khách v2: phải chuyển khu Việc sang Masterdata; không viết hàm mới ở SalesTracking.
- `/bh-cho-kich-hoat` lỗi 500 và Kho chưa nối dữ liệu trên Cloudflare: việc cấu hình / áp thay đổi lên dữ liệu thật, duyệt riêng.
