# Đồng bộ màn CSKH nhóm 2A theo chuẩn gốc — 09/12

Nhánh `rework/v2.0.0`, chưa commit. Đường dẫn tính từ `apps/web/`. Chuẩn: Lọc (`NutLoc`, chip chỉ ở nhãn cột) · ⇅ (cột
`kieu: 'sap'` + `nghia` bằng lời) · dạng xem · Xem nhanh · menu chuột phải; lọc/sắp sống ở URL, áp phía server.

## Đã sửa

| Màn | Đã sửa gì | File:dòng | Còn lại / vì sao |
|---|---|---|---|
| `/bh-cho-kich-hoat` tab chờ | Lọc ▸ Máy (mã ngắn) · Ngày lắp/đặt; ⇅ Khách · Ngày (mặc định Mới nhất trước); **có dạng xem**: bỏ dòng lỗi `sauDong`, lỗi kích hoạt → `thongBao.loi` | `components/BHChoKichHoatList.tsx:151,176-178`; `app/bh-cho-kich-hoat/page.tsx:64-82` (lọc/sắp trong bộ nhớ ≤ 500 dòng); trường `app/bh-cho-kich-hoat/truong-bh.ts` | Ghi chú "Giới hạn 500" giờ tính trên số đã tải (trước tính sau lọc) |
| `/bh-cho-kich-hoat` tab chờ serial | Lọc ▸ Máy · Ngày lắp (cùng id `may`/`ngay` với tab kia, nhãn cột qua `locCot`); ⇅ Khách · Ngày lắp | `BHChoKichHoatList.tsx:209-211`; `page.tsx:47-62` | |
| `/can-don` tab Ticket | Lọc ▸ Thiếu (Khách / Máy — ticket thiếu cả hai khớp cả hai) · Ngày tạo; ⇅ Khách · Ngày tạo (mặc định Mới nhất trước) | `components/BangCanDon.tsx:69-71`; `app/can-don/page.tsx:17-32,47,83-86`; `app/can-don/truong-can-don.ts` | |
| `/can-don` tab Bộ | Lọc ▸ Combo · Đã có (0–2/3); ⇅ Mã bộ · Đã có (mặc định Ít thiết bị trước = thứ tự cũ) · Khách | `BangCanDon.tsx:121-123`; `page.tsx:68-79` | |
| `/duyet` Sửa / xoá | Lọc ▸ Loại · Đối tượng · Người gửi · Gửi lúc; ⇅ Người gửi · Gửi lúc (mặc định Mới nhất trước). Chọn-tất-cả (`KhungChon.thamSo`) theo cả tham số lọc | `components/DuyetList.tsx:115-124,197-199`; `app/duyet/page.tsx:14-38,79-96,104-109`; `app/duyet/truong-duyet.ts:1-21` | Menu chuột phải thiếu "Sao chép mã": yêu cầu không có mã đọc được (id uuid) |
| `/duyet` Khách mới | ⇅ Tên (mặc định = thứ tự server, mới gửi trước) | `DuyetList.tsx:262-276`; `duyet/page.tsx:64-69` | Không Lọc: bảng chỉ có Tên + SĐT, ô tìm đã phủ. Không "Sao chép mã" (`KhachTom` không có mã KH) |
| `/duyet` Xuất | Lọc ▸ Người gửi · Gửi lúc; ⇅ Người gửi · Gửi lúc | `DuyetList.tsx:305-311`; `duyet/page.tsx:70-77` | Không ⤢/Mở chi tiết: yêu cầu xuất không có trang |
| `/dang-ky-bh` | Danh sách khách chờ duyệt đổi từ ListView trần (`KhachChoDuyetList`, **đã xoá file**) sang khuôn bảng chuẩn `DuyetKhachList` (thanh công cụ · tìm · ⇅ · ⚙ · dạng xem · Xem nhanh · menu); tiêu đề "Khách chờ duyệt kích hoạt"; bỏ Alert đếm (bộ đếm ở PhanTrang). Chỉ hiện khi có hồ sơ chờ (đếm trước khi tìm) | `app/dang-ky-bh/page.tsx`; `DuyetList.tsx:262-270` (prop `tieuDe`) | Xem "Mở" #1, #2 |
| `/khach` (Khách cần dọn) | Lọc ▸ Thiếu (SĐT / Địa chỉ) · Tỉnh/TP (danh mục `TINH_VN`); cột Tỉnh/TP ẩn mặc định, sắp được, nhãn cột mở Lọc ▸ Tỉnh; "chọn tất cả" đi cùng hàm lọc | `app/khach/loc-khach-don.ts` (mới); `app/khach/page.tsx`; `app/khach/truong-khach-don.ts`; `components/BangKhachDon.tsx:52-57,94-97` | Xem "Mở" #3 |
| `/khach/kenh` | Lọc ▸ Kênh (id `dim_channel`) · Tỉnh; ⇅ Khách · Mã KH · Tỉnh (lọc/sắp/trang ở DB) | `app/khach/kenh/loc-kenh.ts` (mới); `app/khach/kenh/page.tsx:42-46,58-63`; `app/khach/kenh/truong-kenh.ts`; `components/BangSoatKenh.tsx:23-34,83-85` | Xem "Mở" #3 |

Ô trống: không còn "—" ở 5 màn (đã có sẵn; giữ nguyên). `KHOA_LOC_*` của 5 màn thêm id trường lọc + `cot`/`chieu` → tab tự
lưu giữ được lọc/sắp, đổi tab xoá đúng tham số.

## Kiểm

- `npx tsc --noEmit`: sạch.
- `npx eslint` (mọi file đã sửa/thêm): sạch.
- `npx vitest run` 5 file test của màn (`BHChoKichHoatList`, `BangCanDon`, `DuyetList`, `BangKhachDon`, `BangSoatKenh`):
  **10/10 qua**. Test sửa: thêm assert Lọc / Sắp xếp / Dạng xem; BH thêm ca lỗi kích hoạt → `thongBao.loi`; DuyetList bỏ ca
  `KhachChoDuyetList` (file đã xoá — hành vi cũ "nhóm B ListView" trái lời giao), thêm assert tiêu đề riêng trang Đăng ký BH.
- **Chưa kiểm**: chưa chạy app (brief cấm bật dev server) → chưa nhìn bằng mắt, chưa bấm Lọc/⇅ thật, chưa chạy truy vấn
  PostgREST mới (`needs_phone.not.is.true`, `channel_id.in.("…")`) trên DB; chưa `npm run build`.

## Mở / cần sửa thêm (ngoài phạm vi file được giao)

1. **`/dang-ky-bh` — hai cách hiểu, cần CEO/điều phối chốt.** (a) đã làm: bảng chuẩn đầy đủ trên trang form → trang có 2
   tiêu đề (PageHeader "Đăng ký bảo hành" + thanh "Khách chờ duyệt kích hoạt") — đúng kiểu lỗi review ghi ở Danh sách người;
   (b) bỏ bảng khỏi trang form, thay 1 dòng "N khách chờ duyệt → mở /duyet?hang=khach" (bảng chuẩn đã có ở đó). Lưu ý (b):
   /duyet gác `cs.yeu_cau.xem`, danh sách này gác `cs.khach.duyet_cho` (cùng mặc định QUANLY).
2. **Tab tự lưu trên `/dang-ky-bh`** đang mượn khoá `duyet_tab` (đã tắt tab riêng/chung ở trang này nhưng nút "+" vẫn lưu
   vào `duyet_tab` → tab hiện bên /duyet). Cần khoá `bang_view` riêng: thêm `dang_ky_bh_tab` vào `lib/tab-view.ts` (+ kiểm
   ràng buộc giá trị `bang` trên DB nếu có).
3. **`app/actions.ts`**: `/khach` và `/khach/kenh` cần lọc ở DB mà `listToFix` / `soatKenhKhach` không nhận `loc`/`cot`. Đã
   làm tạm bằng hai file server riêng của màn (`app/khach/loc-khach-don.ts`, `app/khach/kenh/loc-kenh.ts`) — **bản sao**
   truy vấn cũ + lọc (có ghi `ponytail:`). Nên: thêm `loc` vào `listToFix` + `khoaTatCaKhach` (như `listKhachHang`),
   thêm `{ cot, chieu, loc }` vào `soatKenhKhach`, rồi xoá hai file trên. Sau đó `khoaTatCaKhach` hiện không còn ai gọi
   (`/khach` dùng `khoaTatCaKhachDon`).
4. `soSanh` (sắp trong bộ nhớ) đang import từ `app/sales/_trang.ts` sang 4 màn CSKH — nên dời vào gói `bang/`.
