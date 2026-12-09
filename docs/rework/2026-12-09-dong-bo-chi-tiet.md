# Đồng bộ trang chi tiết theo chuẩn gốc (09/12) — nhóm 6

Chuẩn gốc: trang khách (`components/khach/HoSoKhach.tsx`), trang ticket (`app/ticket/[code]/trang-ticket.tsx`), khung
`components/khung/TrangChiTiet.tsx`, panel `components/ui/xem-nhanh.tsx` + `components/ui/thuoc-tinh-cot.tsx`.

## Mục chuẩn đo được ở 2 màn gốc

| Mục | Chuẩn |
|---|---|
| Khung | `KhungTrangChiTiet`: thanh trên dính (đường dẫn phẳng `DuongVe` "‹ Danh sách / cha / bản ghi" · thao tác phải), cột "danh sách vừa mở" lề trái, cột nội dung 896 |
| Thao tác thanh trên | chip "Sao chép đường dẫn" · ⋯ (Sao chép mã · Sao chép đường dẫn) |
| Đầu trang | `PageHeader` — `duongDan` = mã (`MaBanGhi`, chữ trơn) trên tiêu đề; hàng mã bỏ cao tối thiểu (`[&_[data-slot=page-header-top]]:min-h-0`) |
| Thuộc tính | `PropertyList`/`PropertyRow` (trống → "Chưa có" mờ, không "—"); ô sửa = InlineEdit/OSua* |
| Tab | `Tabs` `line` `thuGon` + `Separator mt-0.5`, nội dung cách 16, tab ghi `?tab=` |
| Thẻ | `Card` DS, thẻ ↔ thẻ 12 |
| Rỗng | `EmptyState` / `BangTrangThai` |
| Xem nhanh | tiêu đề panel = tiêu đề trang; thuộc tính panel = cột bảng (`ThuocTinhCot`); ⤢ → trang chi tiết |

## Bảng màn × mục (sau khi sửa)

✅ đúng chuẩn · ◐ một phần · ❌ lệch · — không áp

| Màn | Khung | Đường dẫn | Mã trên tiêu đề | Thẻ / thuộc tính DS | Ô trống | Tab | Xem nhanh = cùng nội dung |
|---|---|---|---|---|---|---|---|
| `/may/[serial]` (máy có khách / chưa khách) | ✅ (sửa) | ✅ | ✅ (sửa) | ✅ (sửa) | ✅ | — (6 thẻ xếp dọc) | ◐ máy có khách: ⤢ của bảng sang trang khách, không vào đây (xem C1) |
| `/may/[serial]` máy trong kho (`MayKhoView`) | ✅ (sửa) | ✅ | ✅ (sửa) | ✅ (sửa) | ✅ (sửa "—") | — | ◐ panel Kho serial = cột bảng |
| `/sales/ctkm/[id]` (form sửa) | ✅ (sửa) | ✅ (sửa) | — (CTKM không có mã) | — (form) | — | — | ❌ panel = cột bảng, trang = form (C3) |
| `/sales/don/[code]` | ❌ DetailLayout 1100 (C2) | ✅ (sửa) | ✅ (sửa) | ✅ (sửa) | ✅ | ❌ không tab | ◐ tiêu đề = khách như panel (sửa); panel thiếu dòng hàng (C3) |
| `/sales/don/[code]/sua` | — (form) | ✅ (sửa) | — | — | — | — | — |
| `/sales/khach/[code]` | ❌ DetailLayout 1100 (C2) | ✅ (sửa) | ✅ (sửa) | ✅ (sửa) | ✅ (sửa "—") | ✅ (sửa) | ◐ panel = cột bảng, không tab Đơn (C3) |
| `/sales/khach/[code]/sua` | — (form) | ✅ (sửa) | — | — | — | — | — |
| `/nhom-loi/[code]` | ❌ `<main>` 1584 + DetailLayout (C2) | ✅ | ✅ (sửa) | ✅ (sẵn) | ✅ | ❌ không tab | ◐ panel = cột bảng, không ticket trong nhóm (C3) |
| `/wiki/marketing/du-lieu/{phan-tich-video,phan-tich-sau,video-ideas}/[id]` | ❌ | ❌ | ❌ | ❌ (`chip mono`, inline style, `Field` riêng) | ❌ "—" nhiều chỗ | — | ❌ | 

Không rà (ngoài phạm vi): `/khach/[id]` (cả `?cu=1`), `/ticket/[code]`, `/kho/ma/[ma]`, `/work/**`, trang wiki nội dung.

## Đã sửa

| Màn | Đã sửa gì | File:dòng |
|---|---|---|
| `/may/[serial]` | `TrangDuLieu` + `NutQuayLai` → `KhungTrangChiTiet` (ve: có khách "Khách hàng / tên khách", chưa khách "Máy đã lắp", kho "Kho serial"); thao tác thanh trên `ThaoTacChiTiet` (sao chép serial / đường dẫn) | `app/may/[serial]/page.tsx:125`, `:255` |
| | Đầu trang: serial thành nhãn mã trên tên máy (`DauTrang` = PageHeader + `MaBanGhi`) | `:133`, `:262` |
| | 6 `section bg-card … p-5` + `h2` tự vẽ → `Card`/`CardHeader`/`CardTitle` (role heading cấp 2), thẻ ↔ thẻ 12 | `The` đầu file |
| | `<dl>` kẻ `border-b` tự vẽ → `PropertyList`/`PropertyRow` (trống "Chưa có") | `:159`, `:269` (`ThuocTinhMay`) |
| | Pill "ngày chỉ là ước lượng" tự vẽ → `Badge soft warning`; khối "Máy thay thế" (emoji + màu discovery tự vẽ) → `Alert info` | `:105`, `:141` |
| | Máy kho: trạng thái trống `'—'` → null | `:245` |
| `/sales/don/[code]` | Link "← Đơn hàng" xanh tự vẽ → `NutQuayLai` (đường dẫn phẳng); mã đơn thành nhãn trên tiêu đề; tiêu đề = khách (= tiêu đề panel đơn, CEO 30/11) | `app/sales/don/[code]/page.tsx:37-41` |
| | Section + kẻ dưới tự vẽ của bảng sản phẩm → `DetailHeading` + `TableWrap vien`; bỏ `border-t`/`bg-muted` tự kẻ ở chân bảng | `:63-64` |
| | "Tặng" amber tự vẽ → `Badge soft warning`; `text-emerald-700`/`text-amber-700` → token `--color-text-success/warning` | `:86` |
| | Khối Ghi chú / Thông tin thêm: section + nhãn chữ hoa 11px → `Card` + `CardTitle`; nhóm ô Sheet → `PropertyList tieuDe` | `:159`, `:259` |
| `/sales/khach/[code]` | Link "← Khách hàng" → `NutQuayLai`; mã khách thành nhãn trên tên (bỏ mã ở meta) | `app/sales/khach/[code]/page.tsx:129-132` |
| | Hàng tab Link gạch chân tự vẽ + `SectionTitle` đếm tự vẽ → `TabHoSo` (Tabs line thuGon + Separator + `TabsCount`, ghi `?tab=` như trang khách) | `:146`, `app/sales/khach/[code]/tab-ho-so.tsx` (mới) |
| | SĐT trống `fmtPhone` → "—" → null ("Chưa có"); ghi chú `📝` tự vẽ → dòng "Ghi chú" trong PropertyList; bảng `div` viền tự vẽ → `TableWrap vien`; "Tặng" → Badge | `:97`, `:47`, `:76` |
| `/sales/ctkm/[id]` | `SalesScreen` + link "← Chương trình khuyến mãi" → `KhungTrangChiTiet` (‹ Khuyến mãi / tên) + `ThaoTacChiTiet` | `app/sales/ctkm/[id]/page.tsx` |
| `/sales/don/[code]/sua`, `/sales/khach/[code]/sua` | Link "← Chi tiết đơn" / "← Hồ sơ khách" → `NutQuayLai` "‹ Đơn hàng / mã / Sửa", "‹ Khách hàng / mã / Sửa" | `…/sua/page.tsx:29` |
| `/nhom-loi/[code]` | Đường dẫn ra khỏi `PageHeader` (hiện tên nhóm), mã nhóm thành nhãn trên tiêu đề | `app/nhom-loi/[code]/page.tsx:49-51` |
| (mới) | `ThaoTacChiTiet` — cụm thao tác thanh trên của trang khách, dùng được từ server component | `components/khung/ThaoTacChiTiet.tsx` |

## Cần CEO chốt

**C1 — `/may/[serial]` của máy ĐÃ gắn khách.** Bảng Máy/Lịch thay lõi ⤢ đã sang trang khách tab "Máy & ticket" (CEO 08/12),
nhưng ~15 link cũ (`/tim`, nhóm lỗi, lịch KT, `DongMayTicket`, `QuanLyLap`, `BHChoKichHoatList`, Duyệt…) vẫn mở trang máy riêng.
Trang khách còn thiếu khối "Lịch sử đã thay" (`LichSuThayLoi`, ghi ở `2026-12-08-kiem-ke-dong-bo-bang.md`).
- A: `/may/[serial]` có khách → chuyển thẳng `/khach/<id>?tab=ticket&may=<serial>`; trang máy chỉ còn cho máy chưa lắp / trong kho. Làm sau khi thêm "Lịch sử đã thay" vào thẻ máy trang khách.
- B: giữ trang máy riêng (nay đã đúng khung), hai nơi cùng hiện một máy.
- Đề xuất: **A** (một nơi cho một máy, đúng chốt 08/12).

**C2 — trang có cột thuộc tính bên (DetailLayout) trong khung 896:** `/nhom-loi/[code]`, `/sales/don/[code]`, `/sales/khach/[code]`.
Lắp `KhungTrangChiTiet` (cột nội dung 896) mà giữ DetailLayout thì cột chính còn ~520 → bảng sản phẩm 9 cột / ticket 6 cột phải cuộn ngang.
- A (theo trang khách/ticket): khung chuẩn; thuộc tính (đang ở cột bên 280) lên NGAY dưới tiêu đề; phần chính thành tab — đơn: "Sản phẩm · Thông tin thêm · Ghi chú"; khách Sales: "Hồ sơ · Đơn đã mua"; nhóm lỗi: "Ticket trong nhóm · Sửa nhóm". Bảng trong tab rộng 832.
- B: giữ DetailLayout rộng 1100/1584 (bảng rộng), chỉ đồng bộ đường dẫn/nhãn mã/DS như đã sửa hôm nay; không có cột danh sách vừa mở, không thanh trên dính.
- Đề xuất: **A** (đúng luật "ăn theo chuẩn gốc"); B chỉ khi bảng nhiều cột là việc chính của màn.

**C3 — panel Xem nhanh ≠ trang chi tiết** (sửa ở file danh sách, ngoài phạm vi nhóm này): panel Đơn (`app/sales/BangDon.tsx` qua
`app/sales/_bang-f.tsx`) thiếu dòng hàng; panel Khách Sales thiếu tab Đơn đã mua; panel Nhóm lỗi (`components/BangNhomLoi.tsx`) thiếu
ticket trong nhóm; panel CTKM = cột, trang = form. Chuẩn ticket/khách: panel có tab = tab trang. Làm sau C2 (tab trang chốt rồi panel lấy đúng bộ tab đó).

**C4 — 3 trang chi tiết Marketing** (`app/wiki/marketing/du-lieu/*/[id]`): hệ hiển thị riêng (`chip mono`, `eyebrow`, inline style,
`Field` của `components/marketing/DetailBits`, "—" khi trống). Đổi sang khung chuẩn = đổi `components/marketing/**` (agent khác giữ) → chưa sửa.
- A: dựng lại theo khung chuẩn (đầu trang + thuộc tính PropertyList + tab Transcript · Highlights · Chỉ số).
- B: giữ giao diện wiki Marketing, chỉ bỏ "—" + thay đường dẫn bằng `NutQuayLai`.

## Cần sửa thêm (ngoài phạm vi)

- `app/sales/_ui.tsx:34` `fmtPhone` trả `'—'` khi trống — mọi chỗ dùng đều lộ "—" (ở trang khách Sales đã chặn tại chỗ).
- `app/khach/[id]/page.tsx:70` (màn khách cũ `?cu=1`) và các link `/may/${serial}` liệt kê ở C1.

## Kiểm

- `npx tsc --noEmit`: không lỗi ở file nhóm này (còn lỗi ở `BangCanDon/BangNhomLoi/BHChoKichHoatList.dom.test.tsx` — file agent khác đang sửa).
- `npx eslint` 9 file đã sửa/mới: sạch.
- `npx vitest run app/sales/sales-route.dom.test.tsx` (render `ChiTietDonPage`): 4/4 qua. Các trang khác chưa có test.
- **Chưa soát bằng mắt** (luật brief: không bật dev server) — cần chụp 1440/900/390 sáng + tối: `/may/<serial>` (có khách, chưa khách, kho), `/sales/don/<mã>`, `/sales/khach/<mã>?tab=don`, `/sales/ctkm/<id>`, `/nhom-loi/<code>`.
