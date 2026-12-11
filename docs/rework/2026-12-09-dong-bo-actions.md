# Đồng bộ `app/actions.ts` — sắp/lọc ở server cho 5 màn + dời `soSanh` (09/12)

Nhánh `rework/v2.0.0`, chưa commit. Đường dẫn tính từ `apps/web/`. Khuôn = `listKhachHang`: `cot`/`chieu` từ URL →
`sapXepHopLe(cot, chieu, whitelist, mặc định)` → `.order(cột DB)` + khoá phụ duy nhất → `.range()` (sắp/lọc TRƯỚC phân trang).
Whitelist = map `id cột bảng → cột DB` khai ở file trường của màn (`SAP_*`), không đưa `?cot=` thẳng vào `.order()`.

## Hàm đã sửa

| Hàm | Tham số mới | Whitelist (`id` → cột DB) · mặc định | Người gọi |
|---|---|---|---|
| `searchSerialsTrang` (+ `truyVanSerial` nội bộ) | dùng `cot`/`chieu` sẵn có của `TuyChonDanhSach`; `truyVanSerial(…, sap)` mặc định = `serial` tăng (giữ `searchSerials` y cũ) | `SAP_SERIAL` (`app/serial/truong-serial.ts`): `serial`, `internal_code`, `model` · Serial A→Z. Khoá phụ `serial` | `app/serial/page.tsx`, `khoaTatCaSerial` (nay truyền cả `cot/chieu`) |
| `hoSoNuoc` | `tuyChon.cot?`, `tuyChon.chieu?` | `SAP_NUOC` (`app/nuoc/truong-nuoc.ts`): `ngay`→`completed_at`, `lan_thu`→`lan_thu` · Ngày đo mới nhất trước. Khoá phụ `id` | `app/nuoc/page.tsx` |
| `listNhatKyThaoTac` | `opts.cot?`, `opts.chieu?`; kết quả thêm `sapXep` | `SAP_AUDIT` (`app/audit/truong-audit.ts`): `luc`, `actor`, `doi_tuong` · Lúc mới nhất trước. Khoá phụ `id` giảm. Không sắp Hành động/Kết quả: mã thô ≠ nhãn hiện / chỉ 2 giá trị | `app/audit/page.tsx` |
| `listToFix` | `tuyChon.loc?` (Lọc ▸ `thieu`, `tinh`) | sắp giữ `COT_KHACH` như cũ. Lọc qua `dieuKienKhachDon` (`app/khach/truong-khach-don.ts`) | `/khach`, `/can-don` (đếm), `tong-quan` — 2 nơi sau không truyền `loc`, không đổi |
| `khoaTatCaKhach` | truyền `loc` từ `TRUONG_KHACH_DON` | — | `/khach` (chọn tất cả) — còn người gọi nên GIỮ |
| `soatKenhKhach` | **đổi chữ ký**: `(nhom, q, trang)` → `(nhom, q, tuyChon: TuyChonDanhSach & { loc? })` — trước đó không ai gọi | `SAP_KENH` (sẵn có): `ten`→`full_name`, `ma_kh`, `tinh`→`province` · Khách A→Z. Khoá phụ `id`. Lọc qua `dieuKienKenh` (`app/khach/kenh/truong-kenh.ts`); trả `sapXep.cot = 'ten'` (đúng id cột bảng, trước trả `full_name`) | `app/khach/kenh/page.tsx` |

`soSanh` (sắp trong bộ nhớ) dời `app/sales/_trang.ts` → `bang/timkiem.ts`, export qua `bang/index.ts`; test dời sang
`bang/timkiem.test.ts`. `_trang.ts` còn `catTrang` + `MOI_TRANG`.

## File

| Loại | File |
|---|---|
| Sửa — server | `app/actions.ts` (import 4 dòng; `truyVanSerial`, `searchSerialsTrang`, `listToFix`, `khoaTatCaKhach`, `khoaTatCaSerial`, `listNhatKyThaoTac`, `hoSoNuoc`, `soatKenhKhach`) |
| Sửa — file trường | `app/serial/truong-serial.ts` (`SAP_SERIAL`; `KHOA_LOC_SERIAL` + `cot`,`chieu`) · `app/nuoc/truong-nuoc.ts` (`SAP_NUOC`; `KHOA_LOC_NUOC` + `cot`,`chieu`) · `app/audit/truong-audit.ts` (`SAP_AUDIT`; `KHOA_LOC_AUDIT` + `cot`,`chieu`) · `app/khach/truong-khach-don.ts` (+ `dieuKienKhachDon`) · `app/khach/kenh/truong-kenh.ts` (+ `dieuKienKenh`) |
| Sửa — page | `app/serial/page.tsx` · `app/nuoc/page.tsx` (đọc `cot/chieu`, truyền `sapXep` → bật ⇅) · `app/audit/page.tsx` (cột Lúc/Người/Đối tượng `kieu:'sap'` + `nghia` bằng lời, truyền `sapXep`) · `app/khach/page.tsx` (→ `listToFix`/`khoaTatCaKhach`) · `app/khach/kenh/page.tsx` (→ `soatKenhKhach`) |
| Sửa — comment | `components/BangSerial.tsx`, `components/BangNuoc.tsx` (bỏ ghi chú "chưa nhận cot/chieu") |
| Sửa — import `soSanh` | `bang/timkiem.ts`, `bang/index.ts`, `bang/timkiem.test.ts`, `app/sales/_trang.ts`, `app/sales/_trang.test.ts`, `app/sales/actions.ts`, `app/sales/ctkm/page.tsx`, `app/sales/gia/page.tsx`, `app/bh-cho-kich-hoat/page.tsx`, `app/can-don/page.tsx`, `app/dang-ky-bh/page.tsx`, `app/danh-muc-loi/page.tsx`, `app/duyet/page.tsx`, `app/kho/cho-duyet/page.tsx`, `app/ky-thuat/lich/page.tsx`, `app/nhan-vien/page.tsx`, `app/nhan-vien/phan-quyen/page.tsx`, `app/nhom-loi/page.tsx` |
| Xoá | `app/khach/loc-khach-don.ts`, `app/khach/kenh/loc-kenh.ts` (bản chép truy vấn tạm) |
| Thêm test | `app/khach/truong-khach-don.test.ts` (2 hàm lọc thuần vừa dời) |

## Kiểm

- `npx tsc --noEmit`: sạch.
- `npx eslint` mọi file đã sửa + test mới: 0 lỗi; 1 cảnh báo có từ trước (`plan_id` không dùng trong `hoSoNuoc`, dòng không đụng).
- `npx vitest run` `bang/` · `app/sales/_trang.test.ts` · `app/actions.createTicket.test.ts` · `app/actions.cskh-md.test.ts` ·
  `components/Bang{DungSan,KhachDon,Nuoc,Serial,SoatKenh}.dom.test.tsx` · `app/khach/truong-khach-don.test.ts`: **17 file, 139/139
  pass**; thêm `app/sales/sales-route.dom.test.tsx` + `bang-sales.dom.test.tsx`: 12/12 pass.
- **Chưa kiểm**: chưa chạy app / chưa bấm ⇅ thật (luật brief: không bật dev server); chưa chạy truy vấn PostgREST mới trên DB
  (`.order('internal_code'|'model'|'lan_thu'|'actor'|'doi_tuong')` — cột đều có trong `select` hiện tại nên kỳ vọng chạy).

## Còn mở

- `/nuoc`: lọc tên/tỉnh vẫn áp SAU phân trang (tỉnh ở bảng khác) — sắp đúng toàn bộ, lọc tên/tỉnh vẫn chỉ trong trang (đã có
  ghi chú trên màn).
- `/kho/lich-su-sua` vẫn không ⇅ (RPC Masterdata phân trang, thứ tự cố định) — ngoài phạm vi.
