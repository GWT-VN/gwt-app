# Khuôn bảng + panel Xem nhanh — áp MỌI màn danh sách (08/12)

CEO 08/12: "đồng bộ hết tất cả các phần bảng theo các phần mà tôi đã sửa từ trước đến giờ. chứ ko prototype theo từng
link nữa. áp đồng bộ hết đi". Chốt cùng lượt: panel Xem nhanh cho MỌI bảng bản ghi · cả CSKH, Sales + Kho, Việc,
Quản trị + Marketing · xoá prototype (`/prototype/*`, `?variant=`, `?cu=1`) khi màn thật đã đủ chức năng.

Nguồn khuôn = màn Ticket (`app/ticket/_danh-sach/`: `truong-f.tsx` sổ trường, `ds-f.tsx` bảng, `xem-nhanh-f.tsx` panel).
Khuôn bảng 27/11 (`2026-11-27-dong-bo-bang-khuon-f.md`) vẫn đúng; file này cộng các luật CEO chốt 28/11 → 08/12.
Luật nào đã nằm trong component DS thì màn tự có khi dùng đúng component — chỉ cần soát màn còn tự vẽ.

## A. Bảng

| # | Luật | Ở đâu trong DS / ticket | Ngày CEO |
|---|---|---|---|
| A1 | **Sổ trường**: mỗi trường khai MỘT lần (`TruongMan`: tên, icon, vai, `hien` ngắn, `du` đủ, `bang`, `ds`, `the`, `loc`); cột Bảng, ListView, Kanban, lọc, dòng panel đều sinh từ sổ | `components/ui/truong-man.tsx`, `truong-f.tsx` | 30/11 |
| A2 | Cột đầu = cột **CHÍNH** (tên bản ghi), `khoa` (ghim) — riêng Ticket mã máy + mã ticket đứng đầu (CEO 08/12: "chỉ ticket trước, sau này tuỳ nghiệp vụ thực tế sẽ đổi"); cột chính chữ chính 14/500 không mờ; cột phụ 13 mờ; độ rộng tự vừa nội dung (không gõ tay) | `Table cotChinh`, `useCotBang` | 26/11, 30/11, 08/12 |
| A3 | Bấm mã / tên (cột chính) → mở **panel Xem nhanh** ngay trên bảng (`?xem=<mã>`), KHÔNG sang trang; trang đầy đủ qua ⤢ / Ctrl+↵ | ticket `bam` + `XemNhanh` | 27/11, 07/12, 08/12 |
| A4 | Ô trống không "—"; ô sửa được rê → "+ Thêm <trường>" mờ (`OTrong` / `them=`); ô chỉ đọc trống thì để trống | `o-trong.tsx`, `OSuaChon them` | 02/12, 03/12 |
| A5 | Trường sửa được = ô sửa tại chỗ DS (`OSuaChon`/`OSuaNguoi`/`OSuaChu`/`OTrangThai`…), danh sách > 10 mục phải gõ tìm | `inline-edit.tsx`, `CHUAN-FILTER.md` | 26/11, 22/08 |
| A6 | MỘT nhãn màu mỗi hàng (trạng thái: Badge soft có chấm); trạng thái khác = CHỮ (hết hạn đỏ, chưa kích hoạt mờ); thông tin quan trọng không mờ | ticket Trạng thái / Bảo hành | 26/11, 08/12 |
| A7 | Mã ngắn ở ô, tên đủ ở `title` (vd máy "CTS20"); ngày dd/MM (khác năm dd/MM/yy, đổi ở pop cột); số đếm căn trái, chỉ tiền căn phải; ô nhiều giá trị chỉ hiện cái đầu (không "+N") | `lib/may/ten-ngan`, `hienNgay`, `TableCell phai` | 26/11, 30/11 |
| A8 | Lọc: bấm nhãn cột mở thẳng pop lọc, đang lọc → nhãn thành chip (×); chọn nhiều kiểu Notion, tick giữ pop mở; nút Lọc + "Xoá bộ lọc"; không hàng chip riêng | `TieuDeCot`, `NutLoc`, `bo-loc-truong` | 27/11, 30/11 |
| A9 | Hàng tab = bộ lọc chọn sẵn cố định + tab tự tạo TỰ LƯU (`bang_view`); số đếm DUY NHẤT ở phân trang "1–N trên N" | `useHangTab`, `lib/tab-view.ts` | 26/11, 27/11 |
| A10 | Chuột phải dòng = menu thao tác (`TableRow menu`); ô tick chỉ để chọn | `ContextMenu` | 27/11 |
| A11 | Dạng xem ở ⚙ "Bố cục" + URL `bo_cuc`: Bảng (mặc định) · Gọn (ListView) · (Kanban khi màn có trường nhóm) | ticket `XEM_F` | 26/11, 27/11 |
| A12 | Sửa một ô làm đổi ô khác cùng hàng (vd đổi máy → chọn lỗi) → mở ô kế tiếp NGAY tại hàng đó, không nhảy sang panel | ticket `doiMay` / `chonLoi` | 08/12 |

## B. Panel Xem nhanh (`components/ui/xem-nhanh.tsx`)

| # | Luật | Ngày CEO |
|---|---|---|
| B1 | Đầu thẻ: » đóng · ⤢ toàn trang ở TRÁI, ↑ ↓ chuyển bản ghi; "Tuỳ chỉnh" (nút phẳng) ở mép phải; cách nền trắng khung 16 | 27/11, 07/12 |
| B2 | Nhãn 14px TRÊN tiêu đề = mã bản ghi (khẩn → đỏ); thực thể đi kèm sửa được (vd máy của ticket) đứng TRƯỚC mã, ▾ luôn hiện | 07/12, 08/12 |
| B3 | Tiêu đề lớn = trường CHÍNH của bảng; sửa được thì bấm tiêu đề để sửa | 08/12 |
| B4 | Thuộc tính = CỘT của bảng, theo THỨ TỰ cột đang xem; bỏ trường đã ở tiêu đề / nhãn (không lặp); cột đang ẩn gập sau "N thuộc tính nữa"; "Tuỳ chỉnh" = `CotHienThi` nối thẳng ẩn/hiện + đổi chỗ cột của bảng | 07/12, 08/12 |
| B5 | Trường liên kết (khách, máy, đơn…) bấm mở bản ghi đó; trống → "Chưa có" mờ; trạng thái chỉ đọc = chữ thường (không mờ) | 07/12, 08/12 |
| B6 | Dưới thuộc tính là hàng tab nội dung liên quan của bản ghi (dính khi cuộn); ÍT CHỮ — mỗi mục một dòng, thứ phụ sau "Mở đầy đủ" | 27/11, 01/12 |
| B7 | Giá trị nhiều dòng: dòng đầu thẳng nhãn (DS `PropertyRow`) | 08/12 |

## C. Mỗi màn xong khi

- [ ] Có sổ trường riêng; bảng / gọn / panel sinh từ sổ, không khai trường hai nơi.
- [ ] Đủ A1–A12, B1–B7 (mục nào không áp — vd màn không có trường sửa được — ghi lý do trong bảng kiểm kê).
- [ ] Chức năng màn cũ còn đủ (thao tác hàng loạt, xuất, tạo mới, link chi tiết) — bảng "cũ có / mới có".
- [ ] Rê thật từng loại ô (có giá trị · trống · nhãn · avatar), mở panel thật, đo tâm dọc ≤ 0,5px; ảnh 1440 sáng (900/390 + tối ở cổng phát hành).
- [ ] tsc + eslint + test sạch, test cũ không nới; prototype / biến thể cũ của màn đã xoá.
