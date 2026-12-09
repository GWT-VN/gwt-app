# Đồng bộ nhóm 2B (màn CSKH/kỹ thuật) theo chuẩn gốc — 09/12

Phạm vi: `/danh-muc-loi` · `/nhom-loi` · `/nuoc` · `/ky-thuat/lich` (dạng Danh sách) · `/serial`. Chuẩn gốc = Ticket +
Khách hàng (`components/BangKhach.tsx`, `app/khach-hang/page.tsx`). Cả 5 màn đã dùng vỏ `BangDanhSachF` → chỉ khai thêm
`sapXep` / `truong` / `congCu` / `menuThem`, không ghép tay. Đường dẫn tính từ `apps/web/`.

**Kiểm:** `npx tsc --noEmit` sạch (0 lỗi cả repo lúc chạy) · `npx eslint` 16 file đã sửa sạch · vitest 7 file liên quan
(BangNhomLoi, BangSerial, BangNuoc, LichKyThuatList, DanhMucLoiBang ×2, truong-lich-kt) **20/20 pass**.
**Chưa làm:** chưa bật dev server, chưa rê/bấm/đo pixel trên trình duyệt (luật brief) → ✅ dưới đây = "code + test có", chưa
phải "đã nhìn thấy đúng".

## Bảng màn × việc

| Màn | Đã sửa | File:dòng | Còn lại / vì sao |
|---|---|---|---|
| `/nhom-loi` | **Lọc** ▸ Mức (chip ở nhãn cột Mức). **⇅**: Tên · Mức (Nặng/Nhẹ nhất trước) · Ticket · Đang mở · 90 ngày · Khách · Máy. Mặc định = Mức nặng nhất trước → trùng thứ tự server cũ (an toàn trước, cùng mức nhiều ticket trước — sắp ổn định). Lọc/sắp trong bộ nhớ ở `page.tsx` (nhóm tải trọn). Cảnh báo an toàn vẫn tính trên MỌI nhóm (không theo lọc). Nút ngưỡng gợi ý giữ nguyên tìm/tab/lọc/sắp. `cot`/`chieu`/`muc_do` vào khoá tab. | `app/nhom-loi/page.tsx:20-31, 53-58, 77-81, 110` · `app/nhom-loi/truong-nhom-loi.ts:6-20` · `components/BangNhomLoi.tsx:14-37, 57-90` | Cột số chưa căn phải (`phai`) — giữ nguyên bố cục cũ, ngoài phạm vi |
| `/danh-muc-loi` | **Công cụ** (Nhập từ Sheet · Xuất cho chuyên gia / Nhập phương án · Chạy thử phân loại lại): bỏ hàng nút trên bảng → MỘT nút icon 🧰 "Công cụ danh mục" ở khe `congCu` (cụm phải, trước Lọc, như Xuất Excel ở Khách hàng), mở hộp thoại DS chứa cả ba công cụ (xem trước/kết quả hiện trong hộp). **Dạng xem**: bỏ dòng phụ `sauDong` → có đủ Danh sách · Gọn · Trơn · Bảng (+ `COT_DS` gọn: Tên · Mã · Trạng thái). Sửa mã lỗi = `Dialog` DS với `Field/FieldLabel` (thay `<label className="text-xs">`); lỗi đổi trạng thái → toast `thongBao.loi`. **⇅**: Tên · Mã · Thứ tự (cột Thứ tự ẩn sẵn; mặc định Thứ tự nhỏ trước = thứ tự server `thu_tu, code`). **Menu chuột phải**: Xem nhanh · Sao chép mã lỗi · — · Sửa… · Duyệt · Ngừng dùng (theo quyền, trừ CHUA_PHAN_LOAI). | `components/loi/DanhMucLoiBang.tsx:54-104 (cột), 107-111 (COT_DS), 117-138 (CongCuDanhMuc), 146-276 (bảng + hộp sửa)` · `app/danh-muc-loi/page.tsx:19, 25-26, 43-48, 73-79` · `app/danh-muc-loi/truong-danh-muc-loi.ts:16` | Danh mục không có trang chi tiết từng mã → menu không có "Mở chi tiết / Sao chép đường dẫn" (đúng như trước). Cột Thao tác (Sửa/Duyệt/Ngừng) giữ — Ticket không có cột này; bỏ hay giữ là việc CEO chọn |
| `/ky-thuat/lich` (Danh sách) | **⇅**: Khách (tên) · Ngày (Sớm/Muộn nhất trước) · Tỉnh/TP. Mặc định Ngày sớm nhất trước = thứ tự server. Sắp ở `page.tsx` (cả cửa sổ chuyến đã tải trọn), chỉ áp dạng Danh sách. `cot`/`chieu` vào khoá tab + `thamSo`. | `app/ky-thuat/lich/page.tsx:42-46, 103-105, 146, 151` · `components/LichKyThuatList.tsx:74-94, 197-206, 229` · `truong-lich-kt.ts:24` | Bộ chuyển Danh sách/Điều phối/Lịch tháng vẫn ở khe nút chính (review L11) — ngoài phạm vi lần này (nhóm B giữ dạng) |
| `/serial` | **Nút chính** = chỉ "Nhập kho" (theo quyền `cs.serial.kho`). "Serial chờ duyệt" + "Cấu hình trạng thái" (theo quyền) → **menu ⋯ "Thêm thao tác kho serial"** ở khe `congCu` (cụm phải, trước Lọc). **Bỏ số "(n)"** trên nút Chờ duyệt → không còn đọc `listSerialPending` ở trang danh sách (chỉ đọc ở trang con `?tab=cho`). Ô Trạng thái ở bộ cột gọn bỏ `'—'`. Cột Serial · Mã nội bộ · Model khai `kieu:'sap'` + `nghia`, BangSerial nhận `sapXep?`. | `app/serial/page.tsx:9, 46-47, 116-117` · `components/BangSerial.tsx:20-37 (cột), 50-78 (MenuKhoSerial), 80-136, 101 (bỏ '—')` | **⇅ CHƯA HIỆN** — server `searchSerialsTrang` (`app/actions.ts`) luôn `.order('serial')`, không nhận `cot/chieu`; hiện ⇅ lúc này = nút chết. Xem "Cần sửa thêm" |
| `/nuoc` | Cột Ngày đo · Lần khai `kieu:'sap'` + `nghia`, BangNuoc nhận `sapXep?`. | `components/BangNuoc.tsx:25-31, 48-62, 81` | **⇅ CHƯA HIỆN** — `hoSoNuoc` (`app/actions.ts`) cố định `completed_at desc`, phân trang ở DB; sắp trong trang sẽ sai qua trang. Xem "Cần sửa thêm" |

Test đã sửa/thêm: `components/BangNhomLoi.dom.test.tsx` (truyền `sapXep`, kiểm có Lọc + Sắp xếp) ·
`components/BangSerial.dom.test.tsx` (ca mới: một nút chính, Chờ duyệt/Cấu hình trong ⋯, không số) ·
`components/loi/DanhMucLoiBang.dom.test.tsx` (ca mới: nút Công cụ ở thanh mở hộp 3 công cụ, có ⇅ + dạng xem; ca sửa nhóm
cũ vẫn pass với hộp thoại).

## Cần sửa thêm (ngoài file được giao)

1. **`app/actions.ts` — để `/serial` và `/nuoc` có ⇅ thật (server sắp, như Khách hàng):**
   ```ts
   // truyVanSerial: thêm tham số thứ tự
   async function truyVanSerial(q: string, limit: number, tu = 0, tt?: string, sap = { cot: 'serial', tang: true }) {
     … await query.order(sap.cot, { ascending: sap.tang, nullsFirst: false }).order('serial').range(tu, tu + limit - 1)
   }
   // searchSerialsTrang
   const sx = sapXepHopLe(tuyChon.cot, tuyChon.chieu, ['serial', 'internal_code', 'model'], { cot: 'serial', tang: true })
   const { rows, tong } = await truyVanSerial(q, moi, (trang - 1) * moi, tt, sx)
   return { …, sapXep: sx }

   // hoSoNuoc: tuyChon thêm `cot?: string; chieu?: string`
   const SAP_NUOC: Record<string, string> = { ngay: 'completed_at', lan_thu: 'lan_thu' }
   const sx = sapXepHopLe(tuyChon.cot, tuyChon.chieu, Object.keys(SAP_NUOC), { cot: 'ngay', tang: false })
   … .order(SAP_NUOC[sx.cot], { ascending: sx.tang, nullsFirst: false }).order('id', { ascending: true })
   return { …, sapXep: sx }
   ```
   Rồi 2 dòng mỗi page: `app/serial/page.tsx` → `searchSerialsTrang(q, { trang, cot, chieu }, tt)` + `sapXep={sapXep}`
   (đọc `cot`, `chieu` từ searchParams, thêm vào `thamSo`); `app/nuoc/page.tsx` → `hoSoNuoc(q, { …, cot, chieu })` +
   `sapXep={sapXep}`; thêm `'cot', 'chieu'` vào `KHOA_LOC_SERIAL` / `KHOA_LOC_NUOC`. Cột + prop phía bảng đã sẵn.
2. `soSanh` (so sánh tiếng Việt, trống xuống cuối) đang nằm ở `app/sales/_trang.ts`; 3 màn CSKH import chéo từ đó — nên
   dời vào gói `bang/` (ngoài phạm vi).
3. `app/nhom-loi/[code]/page.tsx` có thay đổi trong working tree **không phải của nhóm 2B** (phiên khác).
