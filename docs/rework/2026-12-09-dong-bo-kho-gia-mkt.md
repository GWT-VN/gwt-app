# Đồng bộ Kho · Audit · Giá · Marketing theo chuẩn gốc (09/12, nhóm 3+5)

Chuẩn gốc: Ticket · Khách hàng · chi tiết KH (`brief-chung`). Chưa commit. Chưa soi bằng trình duyệt (luật: không bật dev server) — xem "Chưa kiểm".

## Nguyên nhân "không có DataViewToolbar" ở `/kho/cho-duyet`, `/kho/lich-su-sua`

`.env.local` của worktree không có `KHO_DB_URL` → trang `return <KhungKho><LoiKho/></KhungKho>` (PageHeader + Alert, khuôn màn
KHÔNG phải danh sách) thay vì `BangDungSan`. Lỗi đọc DB cũng rơi vào khung đó. Không phải do quyền hay vỏ bảng.

## Bảng việc

| Màn | Đã sửa | File:dòng | Còn lại · vì sao |
|---|---|---|---|
| Vỏ `BangDungSan` (Kho + Audit) | ⇅: nhận `sapXep?: SapXep` → nút ⇅ (`CaiDatHienThi sapXep/onSapXep`) + menu sắp ở nhãn cột `kieu:'sap'`, ghi `?cot=&chieu=` (bỏ `trang`) như Khách hàng. Không truyền = nguồn không sắp được → không có ⇅. `rong.kieu: 'loi'` (EmptyState lỗi) — thanh công cụ vẫn đứng | `components/BangDungSan.tsx:79, 130-140, 221-222, 257-261, kieu EmptyState` | — |
| `/kho/cho-duyet` | Chưa cấu hình / lỗi đọc → vẫn dựng `BangDungSan`, dòng rỗng + EmptyState lỗi (`rongLoiKho`), nút "Mở Google Sheet" ở thanh. ⇅ trong bộ nhớ (RPC trả đủ): Tên ghi trong tin · Ngày · SL · Bot ghi lúc, nhãn nói nghĩa; chưa chọn = giữ thứ tự RPC. `KHOA_LOC_CHO_DUYET` thêm `cot`,`chieu` (tab tự tạo lưu được thứ tự) | `app/kho/cho-duyet/page.tsx:21-38, 44-60, 81-82` · `app/kho/_ui.tsx:179-189` · `app/kho/truong-kho.ts:42` | Dùng lại `soSanh` của `app/sales/_trang.ts` (ponytail: nên dời vào `bang/` khi có màn thứ 3 cần) |
| `/kho/lich-su-sua` | Như trên (lỗi/chưa cấu hình → EmptyState dưới thanh). Ô Nguồn trống → rỗng thay "—" | `app/kho/lich-su-sua/page.tsx:45-55, 78, 87-88` | **Không ⇅**: RPC `wh_app_lich_su_sua` phân trang ở DB, thứ tự cố định "mới nhất trước" → cần RPC nhận thứ tự (migration Masterdata). Gốc "—" ở `lib/kho/sua.ts:115` `nhanNguon(null)` (ngoài phạm vi; chỉ một nơi gọi) |
| `/audit` | `chiTiet` giá trị null trong chi tiết ghi "trống" thay "—" (ô trống đã trả ''). Thanh công cụ + EmptyState đã đúng khuôn | `app/audit/page.tsx:37-39` | **Không ⇅**: `listNhatKyThaoTac` (`app/actions.ts:5333`) cố định `.order('id', desc)`, không nhận thứ tự → cần thêm `opts.sap` ở `app/actions.ts` (file dùng chung, không được sửa). Khi có: page truyền `sapXep` từ `sapXepHopLe(sp.cot, sp.chieu, ['luc'], …)`, đổi cột `luc` sang `kieu:'sap'` |
| `/sales/gia` | Lọc ▸ Thuế (URL `thue`, server lọc `apLoc`, giá trị lấy từ dữ liệu: KCT/KAD/%), chip ở nhãn cột Thuế như Khách hàng. Sửa lỗi: dạng Danh sách/Gọn/Trơn bấm tên không mở gì (cột tên là `<span>` trong khi vỏ `moKhi="ten"`) → `NutMoTen` | `app/sales/gia/page.tsx:22-28, 40-46, 63` · `app/sales/gia/BangGia.tsx:32-33, 47` | **Cần sửa thêm** `app/sales/truong-sales.ts:40` `KHOA_LOC_GIA` thêm `'thue'` — thiếu thì lưu tab tự tạo bỏ mất điều kiện Thuế và tab "Tất cả" không báo "đã đổi". "Xuất Excel ▾": màn Giá không có nút này; giữ như Khách hàng (chỉ ghi nhận). VAT trống đã là `null` từ trước |
| Marketing (5 màn) | `fmtO` / `platformO`: ô BẢNG trống → `null`; `fmt`/`platformLabel` giữ "—" cho KPI/thẻ chỉ số/tag trang chi tiết. Đổi ô bảng + khoá sắp ở Phân tích video, Phân tích sâu, Ý tưởng. Kho hook: panel "Nguồn" trống → rỗng. Ads: ô Budget dữ liệu Sheet ghi "—" → trống. Bấm mở panel: bỏ `onClick` + `cursor-pointer` cả dòng; chỉ ô chính (`TenMo`/NutMoTen) mở; ListView `moKhi="ten"`, cột tên tự bọc `NutMoTen` trong vỏ | `lib/marketing/format.ts:20-25` · `components/marketing/AnalysesView.tsx:34-35, 46, 51` · `IdeasView.tsx:38-39, 47, 52` · `DeepAnalysesView.tsx:31-32` · `HookLibraryView.tsx:72` · `AdsResultsView.tsx:150-151` · `BangMkt.tsx:127-129, 226, 256` | Panel Mkt vẫn `style={{…}}` + `--ink-3` (review mục 8) — ngoài 4 việc được giao |

## Test

- Thêm: `components/BangDungSan.dom.test.tsx` — ⇅ chỉ hiện khi có `sapXep`, chọn "Tên từ Z đến A" → `?cot=x&chieu=desc`; nguồn lỗi → EmptyState dưới thanh, thanh vẫn đứng.
- Thêm: `components/marketing/BangMkt.dom.test.tsx` — bấm ô khác trong dòng KHÔNG mở Xem nhanh, bấm tên mở; ô trống không "—".
- Chạy: `npx vitest run app/sales/bang-sales.dom.test.tsx components/BangDungSan.dom.test.tsx components/marketing app/kho lib/kho/sua.test.ts` → **11 file, 69/69 pass**.
- `npx eslint` 17 file đã sửa: sạch. `npx tsc --noEmit`: 0 lỗi ở file của nhóm này; còn 10 lỗi ở file phiên khác đang sửa dở (`app/khach/page.tsx`, `BangCanDon/BangNhomLoi/BHChoKichHoatList/DuyetList.dom.test.tsx`).

## Đề xuất ngoài phạm vi (chưa làm)

- `/kho` (Tồn) và `/kho/nhat-ky` cùng lỗi "thiếu KHO_DB_URL → mất thanh công cụ" (`app/kho/page.tsx:45,51`, `app/kho/nhat-ky/page.tsx:41,62`) — sửa y như 2 màn trên bằng `rongLoiKho`. `/kho` còn thêm được ⇅ trong bộ nhớ (RPC trả đủ mã); `nhat-ky` phân trang ở DB → cần RPC như Lịch sử sửa.
- `BangDungSan` ListView vẫn `moKhi` mặc định (cả dòng mở) — khác Ticket; đổi cần bọc ô `tren` bằng `NutMoTen` mà ô Tồn kho/Nhật ký là `Link` (lồng button>a) → cần quyết cách.

## Chưa kiểm

- Chưa mở bằng trình duyệt (luật brief: không bật dev server): chưa chụp ảnh 1440/900/390, sáng/tối; chưa đo vị trí ⇅ trong cụm; chưa rê ô trống.
- Ô lọc Thuế chưa thử với dữ liệu thật (chỉ đọc code).
