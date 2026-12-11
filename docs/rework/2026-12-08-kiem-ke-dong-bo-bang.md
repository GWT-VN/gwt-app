# Kiểm kê đồng bộ bảng + panel Xem nhanh theo khuôn Ticket (08/12)

Đối chiếu với `2026-12-08-khuon-bang-panel.md` (A1–A12, B1–B7) và `2026-11-27-dong-bo-bang-khuon-f.md` (nhóm A/B).
Cách đo: **chỉ đọc code** nhánh `rework/v2.0.0` (Grep/Read; codegraph không index worktree này). Chưa chạy app, chưa rê ô,
chưa đo pixel → mọi ✅ ở đây là "code có", chưa phải "đã nhìn thấy đúng". Đường dẫn file tính từ `apps/web/`.

Ký hiệu: ✅ có · ◐ một phần · ❌ thiếu · — không áp (lý do ở cột ghi chú).

## Luật chung của các vỏ (áp cho mọi màn dùng vỏ đó — bằng chứng ở Bảng 2)

| Luật | Vỏ khuôn F (`BangDanhSachF`, `BangF`, `BangDungSan`, `BangMkt`, bảng tự ghép Khách/Máy/Lỗi/Bảo trì) |
|---|---|
| A8 lọc ở nhãn cột | ✅ `TieuDeCot` + `moLocCot` (vd `components/BangDanhSachF.tsx:264`, `app/sales/_bang-f.tsx:214`, `components/BangDungSan.tsx:215`, `components/marketing/BangMkt.tsx:218`) |
| A9 hàng tab tự lưu | ✅ `useHangTab` (`BangDanhSachF.tsx:110`, `_bang-f.tsx:93`, `BangDungSan.tsx:88`, `BangMkt.tsx:113`) |
| A10 chuột phải dòng | ✅ `TableRow menu` (`BangDanhSachF.tsx:278`, `_bang-f.tsx:222`, `BangDungSan.tsx:225`, `BangMkt.tsx:230`) — chỉ mục đọc: Mở chi tiết · Sao chép mã · Sao chép đường dẫn |
| A11 Bố cục ở ⚙ | ❌ `CaiDatHienThi dangXem="bang"` cố định (`BangDanhSachF.tsx:210`, `_bang-f.tsx:169`, `BangDungSan.tsx:179`, `BangMkt.tsx:185`, `BangKhach.tsx:228`, `BangMay.tsx:253`); ListView chỉ tự bật khi khung < 640 |
| A3 bấm tên | ❌ `router.push(href)` sang trang (`BangDanhSachF.tsx:230`, `_bang-f.tsx:188`, `BangDungSan.tsx:195`); ô tên là `<Link>` ở từng màn. `BangMkt` mở `Drawer` (Sheet) riêng, không `?xem=` |
| B1–B7 panel | ❌ không vỏ nào ngoài Ticket + Việc dựng DS `XemNhanh` |

## Bảng 1 — màn × luật (nhóm A)

Cột A2: ✅ chỉ khi cột đầu = mã (khoá) VÀ cột chính = tên (như ticket). ◐ = có cột `chinh`+`khoa` nhưng là tên/mã gộp, không có cột mã đứng đầu.

| # | Khu | Route | Component bảng | Vỏ | A1 | A2 | A3 | A4 | A5 | A6 | A7 | A8 | A9 | A10 | A11 | A12 | B1 | B2 | B3 | B4 | B5 | B6 | B7 | Bằng chứng / ghi chú |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | CSKH | `/ticket` | `app/ticket/_danh-sach/ds-f.tsx` | TicketF (mẫu) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | sổ `truong-f.tsx:120`; mở panel `?xem` `ds-f.tsx:567,580`; `OSuaChon them` `:236-243,318-322`; `OSuaNguoi` `:303`; menu `:338`; Bố cục `XEM_F` `:147,426`; A12 `doiMay` `:611` + `chonLoi` `:261`; panel `:785`; `xem-nhanh-f.tsx` tiêu đề `:560`, nhãn máy trước mã `:562`, Tuỳ chỉnh=`CotHienThi` `:304`, ⤢ `:607` |
| 2 | CSKH | `/` (Máy) | `components/BangMay.tsx` | tự ghép | ◐ | ◐ | ❌ | ✅ | — | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | sổ `SO_MAY` `:49` sinh cột Bảng+ListView nhưng lọc vẫn khai riêng ở `app/may/truong-may.ts` (`LOC_COT` `:89`), không icon; chính=mã máy `:53`; Link `/may` `:112`, `router.push` `:224`; A6: Badge BH 5 màu `:36-41` (ticket đã đổi BH sang chữ); chỉ đọc |
| 3 | CSKH | `/khach-hang` | `components/BangKhach.tsx` | tự ghép | ❌ | ◐ | ❌ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | cột `COT` `:48` + lọc `app/khach-hang/truong-khach.ts` (2 nơi); Link `/khach/:id` `:309`; `OTrong` `:334` (bấm → sang trang khách); A5 chỉ ô TRỐNG sửa tại chỗ (`OSuaChon` `:316`, `OSuaChu` `:325`), ô có giá trị chỉ đọc; Mã KH ẩn mặc định (CEO 02/12) |
| 4 | CSKH | `/loi` | `components/BangLoi.tsx` | tự ghép | ❌ | ◐ | ❌ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `COT` `:39`, chính=Khách `:40`; Link khách `:83` / máy `:96`, `moMay` `:207`; 1 Badge hạn `:30-34`; cột "Ghi log" là nút |
| 5 | CSKH | `/bao-tri` | `components/BangBaoTri.tsx` (+ `LichBaoTriThang`) | tự ghép | ❌ | ◐ | ❌ | ◐ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `COT` `:37`; KHÔNG mở được gì: ListView `onMo={() => {}}` `:249`, menu chỉ sao chép `:58-70`; "Chưa đo" chữ thường trực `:101`; Lịch tháng = `VIEW_LICH` (`app/bao-tri/truong-bao-tri`), không qua ⚙ |
| 6 | CSKH | `/serial` | `components/BangSerial.tsx` | BangDanhSachF | ❌ | ◐ | ❌ | ◐ | ❌ | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính=Serial `:17`; Link `/may` `:18`; '—' dự phòng `:57`; A5: đổi trạng thái = `NativeSelect "đổi…"` trong ô (`components/DoiTrangThaiKho.tsx:67`), không `OSuaChon`; tab "Chờ" = `SerialPendingList` `<ul divide-y>` tự vẽ |
| 7 | CSKH | `/bh-cho-kich-hoat` | `components/BHChoKichHoatList.tsx` (2 bảng) | BangDanhSachF | ❌ | ◐ | ❌ | ◐ | ❌ | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:34` / mã tạm `:93`; `hrefDong` `/khach` `:164`; 2 Badge warning trong ô khách `:40,52`; ô serial + nút "Kích hoạt" `:80` (form dòng); 'Khách' dự phòng `:100` |
| 8 | CSKH | `/nhom-loi` | `components/BangNhomLoi.tsx` | BangDanhSachF | ❌ | ◐ | ❌ | ✅ | — | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:15`; Link `/nhom-loi/[code]` `:18`; 2 nhãn màu/hàng (`BaoHangBadge` `:19` + `MucDoBadge` `:24`); trang có thêm khối Card gợi ý gom tự vẽ `app/nhom-loi/page.tsx:84-138` |
| 9 | CSKH | `/danh-muc-loi` | `components/loi/DanhMucLoiBang.tsx` | BangDanhSachF | ❌ | ◐ | ❌ | ✅ | ❌ | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:43`; không trang chi tiết; sửa = nút Sửa/Duyệt/Ngừng `:75-77` mở form dòng có `Combobox` `:161`; 2 Badge (duyệt `:61` + trạng thái `:66`) |
| 10 | CSKH | `/khach` (cần dọn) | `components/BangKhachDon.tsx` | BangDanhSachF | ❌ | ◐ | ❌ | ◐ | ❌ | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:24`; Link `:26`; ô trống hiện Badge "thiếu" `:19,36` (cố ý của màn); thiếu SĐT/địa chỉ mà không sửa tại ô (Khách hàng đã có `OSuaChu`) |
| 11 | CSKH | `/khach/kenh` | `components/BangSoatKenh.tsx` | BangDanhSachF | ❌ | ◐ | ❌ | ◐ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:22`; Link `/khach` `:13`; "(chưa có tên)" `:13` |
| 12 | CSKH | `/nuoc` | `components/BangNuoc.tsx` | BangDanhSachF | ❌ | ◐ | ❌ | ◐ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:21`; Link `/khach` `:14`, `hrefDong` `:70`; "khách chưa khớp" `:14`; lọc `app/nuoc/truong-nuoc.ts` |
| 13 | CSKH | `/dang-ky-bh` | `components/KhachChoDuyetList.tsx` | tự vẽ `<ul>` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `<ul divide-y>` 43 dòng, không khuôn F (ngoài kiểm kê 27/11) |
| 14 | CSKH | `/can-don` | `app/can-don/page.tsx` | tự vẽ `<ul>` | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 2 danh sách `<ul>` + pill tự vẽ `rounded-full … text-[11px]` `:38,59`; "— chưa có khách —" `:35`. Ngoài 27/11 — cần quyết: dựng bảng hay gộp vào tab của `/ticket` / `/serial` |
| 15 | CSKH | `/kenh` | `app/kenh/page.tsx` | tự vẽ `<ul>` | ❌ | ❌ | ❌ | — | — | — | — | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | danh mục kênh chỉ đọc, nhóm theo L1 `:24-35`, `text-slate-300` `:30`. Đề xuất xếp nhóm B |
| 16 | Sales | `/sales` | `app/sales/BangDon.tsx` | BangF | ❌ | ◐ | ❌ | ✅ | — | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `COT` `:18-29` (Khách chính đầu — CEO 30/11; Mã đơn cột phụ `:22`); Link `/sales/don` `:34`, `hrefMo` `:94`; `TabBadge` + Badge "App" trong ô `:35,38`; lọc `app/sales/truong-sales.ts` |
| 17 | Sales | `/sales/khach` | `app/sales/khach/BangKhachSales.tsx` | BangF | ❌ | ◐ | ❌ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:17`; Link `:64-66`, `hrefMo` `:75` |
| 18 | Sales | `/sales/gia` | `app/sales/gia/BangGia.tsx` | BangF | ❌ | ◐ | ❌ | ❌ | — | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:16`; không mở gì (không `hrefMo`); VAT trống = '—' `:25`; Badge VAT `:24` |
| 19 | Sales | `/sales/ctkm` (mới sau 27/11) | `app/sales/ctkm/BangCtkm.tsx` | BangF | ❌ | ◐ | ❌ | ✅ | — | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:21`; Link `:80`, `hrefMo` `:122`; Badge trạng thái `:42` + Badge info `:55` |
| 20 | Kho | `/kho` (tồn) | `app/kho/page.tsx` | BangDungSan | ❌ | ◐ | ❌ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | cột `:24` + lọc `app/kho/truong-kho.ts`; `href` `/kho/ma` `:93`; Badge cảnh báo `:108`; ngày `ngayVN`=`hienNgay(…,'gio')` (`app/kho/_ui.tsx:154`) |
| 21 | Kho | `/kho/nhat-ky` | `app/kho/nhat-ky/page.tsx` | BangDungSan | ❌ | ◐ | ❌ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính=Mã `:20`; dòng không `href` → không mở; sửa = `NutSuaDong`/`KhuSuaKho` (`app/kho/_sua`) ngoài ô |
| 22 | Kho | `/kho/cho-duyet` | `app/kho/cho-duyet/page.tsx` | BangDungSan | ❌ | ◐ | ❌ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:21`; duyệt = `DuyetDong` nút dòng; không trang chi tiết |
| 23 | Kho | `/kho/lich-su-sua` | `app/kho/lich-su-sua/page.tsx` | BangDungSan | ❌ | ◐ | ❌ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:23`; Badge hành động `:86` |
| 24 | Kho | `/kho/kiem-ke` | `app/kho/kiem-ke/_bang.tsx` | Table thường | ❌ | ❌ | — | ❌ | ◐ | — | ✅ | ❌ | ❌ | ❌ | ❌ | — | — | — | — | — | — | — | — | bảng nhập đếm (form) `:84-117`, `Combobox` thêm mã `:117`. Đề xuất xếp nhóm B (form), không panel |
| 25 | Việc | `/work` | `components/work/v2/ViecCuaToi.tsx` | DangXemViec | ❌ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ◐ | ✅ | ✅ | — | ◐ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | cột `COT_VIEC` `DangXemViec.tsx:31` (CotBang, không sổ); mở panel `:176` + `?xem` `KhungXemViec.tsx:18`; ô trống `:85`, `OSuaHan them` `:211`; `OSuaNhan/TrangThai/Nguoi/Han` `:160-211`; không NutLoc; tab cứng `Tabs pill` `ViecCuaToi.tsx:223` (không tab tự lưu); B1 ↑↓ `KhungXemViec.tsx:61-62` nhưng không ⤢ (không có trang việc), không "Tuỳ chỉnh"; B4 thuộc tính cứng `XemNhanh.tsx:267` không theo cột; B6 tab `:268-276`; B7 `PropertyRow` `:138` |
| 26 | Việc | `/work/team` | `components/work/v2/BangTeam.tsx` | DangXemViec | ❌ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ✅ | — | ◐ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | như #25; có `NutLoc` `:386` + `moLocCot` `:20`; tab cứng `:375`; panel `:346` |
| 27 | Việc | `/work/tu-sinh` | `components/work/v2/TuSinh.tsx` | DangXemViec + ListView | ❌ | ◐ | ✅ | ✅ | ◐ | ✅ | ✅ | ❌ | ◐ | ✅ | ◐ | — | ◐ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | tab Luật (ListView, Switch) / Việc đã sinh (Table); panel `:494`; mỗi tab cố định một dạng xem (ghi chú `:9-10`) |
| 28 | Quản trị | `/nhan-vien` | `components/BangNhanVien.tsx` | ma trận tự vẽ | ❌ | ◐ | ❌ | ✅ | ◐ | ✅ | — | ◐ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `Table variant="thuong"` 2 tầng tiêu đề `:221-239`, không `useCotBang`/`TieuDeCot` (`:98`); tick vai trò tại ô `:278` (checkbox, hợp lý cho ma trận); `useHangTab` `:115`; menu chỉ sao chép `:78-89`; không trang chi tiết |
| 29 | Quản trị | `/audit` | `app/audit/page.tsx` | BangDungSan | ❌ | ◐ | ❌ | ❌ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chính `:43`; '—' `:37-38`; không chi tiết |
| 30 | Quản trị | `/duyet` | `components/DuyetList.tsx` (+ `KhachChoDuyetList`, `DuyetExportList`) | Table thường + `<ul>` | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ✅ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `Table` `:119-126`; '—' `:39`; ô chọn + nút duyệt `:112`; 2 khối `<ul divide-y>` |
| 31 | Quản trị | `/nhan-vien/phan-quyen` | `components/BangLechQuyen.tsx` (+ `MaTranQuyen` = B) | Table thường | ❌ | ❌ | ❌ | ❌ | — | ◐ | ✅ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `:46-53`; '—' `:62` |
| 32 | Quản trị | `/danh-sach-nguoi` | `components/ticket/DanhSachCs.tsx`, `components/RosterKyThuat.tsx` | tự vẽ `<ul>`/Card | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | tab CS/KT bằng `Button` `app/danh-sach-nguoi/page.tsx:36`; `/ky-thuat/nhan-su` redirect vào đây |
| 33 | Kỹ thuật | `/ky-thuat` | `components/KyThuatBang.tsx` | form + Table thường | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chủ yếu là FORM gán lịch (`Combobox` `:104,159,166`); bảng roster KT `:221-235`, SĐT '—' `:235`; emoji 🌙 `:130` |
| 34 | Kỹ thuật | `/ky-thuat/lich` | `LichKyThuatList.tsx` / `BangDieuPhoiKT.tsx` / `LichKyThuatCalendar` | `<ul>` + lưới tuần | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ❌ | ❌ | ❌ | ❌ | ◐ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 3 dạng bằng `<Link buttonVariants>` tự vẽ `app/ky-thuat/lich/page.tsx:115-117`; '—' `LichKyThuatList.tsx:57`; nút ✓ xong/huỷ/xoá `:74-77`; `vnDate` `:48` (không `hienNgay`) |
| 35 | Kỹ thuật | `/ky-thuat/cua-toi` | `components/LichCuaToiKT.tsx` | `<ul>` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | màn cá nhân KTV (mobile) — cần quyết có phải "bảng" không |
| 36 | Marketing | `/wiki/marketing/du-lieu/phan-tich-video` | `components/marketing/AnalysesView.tsx` | BangMkt | ❌ | ◐ | ◐ | ✅ | — | ◐ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ◐ | ✅ | ❌ | ❌ | ❌ | ❌ | cột `:35` + `truong-mkt.ts`; mở `Drawer` (Sheet) state cục bộ `:31,84` — không `?xem`, không ↑↓, ⤢ = Link trong thân `:120`; trống '—' `:102`; tiêu đề `SheetTitle` `:100` |
| 37 | Marketing | `…/du-lieu/kho-hook` | `components/marketing/HookLibraryView.tsx` | BangMkt | ❌ | ◐ | ◐ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ◐ | ✅ | ❌ | ❌ | ❌ | ❌ | chính `:30`; Drawer; '—' `:97`; không trang chi tiết |
| 38 | Marketing | `…/du-lieu/video-ideas` | `components/marketing/IdeasView.tsx` | BangMkt | ❌ | ◐ | ◐ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | — | ❌ | ◐ | ✅ | ❌ | ❌ | ❌ | ❌ | chính `:36`; Drawer; '—' `:92,98,100`; ⤢ Link `:127` |
| 39 | Marketing | `…/du-lieu/ads-results` | `AdsResultsView.tsx` + `ads/RankingTable.tsx`, `ads/TrendTable.tsx` | Tabs + Table thường | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | chi tiết = `CampDetail`/`PeriodDetail` (nhóm B), '—' `CampDetail.tsx:117-135` |
| 40 | Marketing | `…/du-lieu/phan-tich-sau` (mới) | `app/wiki/marketing/du-lieu/phan-tich-sau/page.tsx` | Table thường | ❌ | ❌ | ❌ | — | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `TableRow className="row-link"` → trang `[id]` `:53-71`, nút "›" `:71` |

### Nhóm B — bảng phụ (chỉ kiểu ô DS, không thanh công cụ/panel)

| Nơi | File | Ghi chú |
|---|---|---|
| Dòng hàng đơn | `app/sales/don/[code]/page.tsx:60` | `Table variant="thuong"` |
| Dòng mua của khách Sales | `app/sales/khach/[code]/page.tsx:127` | |
| Ticket trong nhóm lỗi | `app/nhom-loi/[code]/page.tsx:89` | |
| Doanh số | `app/doanh-so/page.tsx:59` | |
| Báo cáo lỗi | `components/loi/BangTanSuat.tsx`, `components/loi/BaoCaoNhom.tsx` (`/bao-cao-loi`) | tab bằng `Button` `app/bao-cao-loi/page.tsx:84` |
| Nhập danh mục lỗi | `components/loi/NhapDanhMuc.tsx` | |
| Ma trận quyền | `components/MaTranQuyen.tsx` | |
| Gộp khách | `components/GopKhachManHinh.tsx`, `GoiYGopKhach` (`/khach/gop`) | |
| CTKM form / Chính sách giá / Gán bậc đối tác | `app/sales/ctkm/CtkmForm.tsx`, `app/sales/gia/BangChinhSach.tsx`, `app/sales/gia/doi-tac/GanBac.tsx` | |
| Ads chi tiết | `components/marketing/ads/CampDetail.tsx`, `PeriodDetail.tsx` | '—' trong số liệu |
| Wiki | `components/marketing/Markdown.tsx`, `TraCuuFact` | |
| Kho báo cáo / thẻ kho (mới) | `app/kho/bao-cao/page.tsx`, `app/kho/ma/[ma]/page.tsx` | vỏ `Bang` ở `app/kho/_ui.tsx:99` |
| Trang máy / khách cũ | `components/TicketList.tsx`, `LoiCuaMay`, `DiaChiKhachList` (`/may/[serial]`, `/khach/[id]?cu=1`) | |
| Đề xuất chuyển từ A sang B | `/kenh`, `/kho/kiem-ke`, roster trong `/ky-thuat` | danh mục nhỏ / form nhập |
| Không phải bảng | `/tim` (kết quả `<ul>` `app/tim/page.tsx:73,107`), `/tong-quan` (StatCard), `/wiki/marketing/kho-case` (`CaseGrid` lưới thẻ), `/bao-tri/len-lich`, `/bao-tri/map` (`BaoTriQuanLy`) | ngoài phạm vi |

## Bảng 2 — vỏ bảng đang trùng nhau

| Vỏ | File (dòng) | Màn dùng | Có | Thiếu so khuôn 08/12 |
|---|---|---|---|---|
| **TicketF** | `app/ticket/_danh-sach/ds-f.tsx` (959) + `truong-f.tsx` + `xem-nhanh-f.tsx` (610) | `/ticket` | đủ A1–A12, B1–B7 | gắn chặt kiểu `Ticket` (ô sửa, A12, Kanban trạng thái) — chưa tách lõi dùng chung |
| **BangDanhSachF** | `components/BangDanhSachF.tsx` (309) | serial, bh-cho-kich-hoat ×2, nhom-loi, danh-muc-loi, khach, khach/kenh, nuoc (8 bảng / 7 màn) | toolbar, tab, lọc nhãn cột, menu, ListView < 640, PhanTrang, **chọn dòng + thanh hàng loạt** | sổ `TruongMan`, panel `?xem`, Bố cục, `OTrong`/ô sửa |
| **BangF** (Sales) | `app/sales/_bang-f.tsx` (251) | sales, sales/khach, sales/gia, sales/ctkm | như BangDanhSachF + `co` (cờ lọc bật/tắt) | như trên + không chọn dòng. ~90% trùng BangDanhSachF |
| **BangDungSan** | `components/BangDungSan.tsx` (254) | kho, kho/nhat-ky, kho/cho-duyet, kho/lich-su-sua, audit | ô dựng sẵn ở server (`o: Record<id, ReactNode>`) — dùng được từ Server Component | không sắp cột, không chọn dòng, như trên |
| **BangMkt** | `components/marketing/BangMkt.tsx` + `Drawer.tsx` | phan-tich-video, kho-hook, video-ideas | lọc/sắp/tìm trong bộ nhớ (`apLoc`), panel = Sheet riêng | Sheet ≠ DS `XemNhanh` (không `?xem`, ↑↓, thuộc tính theo cột) |
| Bảng tự ghép inline | `components/BangKhach.tsx` (366), `BangMay.tsx` (346), `BangLoi.tsx` (336), `BangBaoTri.tsx` (328) | khach-hang, /, loi, bao-tri | khuôn F đủ phần bảng; Khách có `OTrong` + ô sửa | mỗi file chép lại ~200 dòng toolbar/useCotBang/TieuDeCot/menu; không panel |
| **DangXemViec** | `components/work/v2/DangXemViec.tsx` (492) + `KhungXemViec.tsx` + `XemNhanh.tsx` (991) | work, work/team, work/tu-sinh | panel DS `XemNhanh` + `?xem`, ô sửa, Kanban, ô trống chuẩn | sổ trường, tab tự lưu, thuộc tính panel theo cột + Tuỳ chỉnh |
| BangTuyChinh (cũ) | `components/BangTuyChinh.tsx` (189) | CHỈ `components/BangTicket.tsx` = màn ticket cũ `/ticket?cu=1` | kiểu Đợt C: Combobox view + ▲▼ cột | xoá cùng `?cu=1` |
| Kho `Bang` | `app/kho/_ui.tsx:99` | kho/bao-cao, kho/ma/[ma] | bảng phụ | nhóm B — giữ |
| Table thường tự vẽ | `DuyetList`, `BangLechQuyen`, `KyThuatBang`, `BangDieuPhoiKT`, `kiem-ke/_bang`, `RankingTable`, `TrendTable`, `phan-tich-sau/page`, `BangNhanVien` | các màn #24, #28–#31, #33–#34, #39–#40 | — | dựng lại trên vỏ chung (hoặc xếp nhóm B) |

**Đề xuất giữ MỘT vỏ: nâng `BangDanhSachF` thành khuôn chung**, kéo phần đã chốt của TicketF vào nó:
1. nhận `so: TruongMan<T>[]` (cột Bảng / ListView / lọc / dòng panel sinh từ sổ — `cotBangTu`, `cotDanhSachTu`, `truongLocTu` đã có sẵn ở `components/ui/truong-man.tsx`);
2. `the?: (r) => TheXemNhanh` → bọc `XemNhanh`, mở bằng `?xem=<khoa>` thay `router.push`; ⤢ = `hrefDong` hiện có;
3. `o?: Record<id, VeO<T>>` cho ô sửa tại chỗ + `OTrong` mặc định khi trường có `them`;
4. `dangXemCo` (Bảng · Gọn · Kanban khi có trường nhóm) thay `dangXem="bang"` cố định.

Lý do chọn: nó đã là vỏ generic dùng nhiều nhất (7 màn), có sẵn chọn dòng + hàng loạt (BangF/BangDungSan không có); `BangF` khác ~10% (cờ `co`) → gộp; `BangDungSan` giữ được bằng chế độ "ô dựng sẵn" (prop `dong` như hiện tại) cho màn Server Component; `BangMkt` = thêm tuỳ chọn lọc trong bộ nhớ. TicketF và DangXemViec để SAU CÙNG chuyển sang (đang đúng khuôn, rủi ro cao nhất). 4 bảng tự ghép chuyển sang vỏ chung là lời nhất (xoá ~800 dòng trùng).

## Bảng 3 — trường chính · mã · ⤢ · tab dưới panel

"Chính" = tiêu đề panel (B3). Cột "Hiện tại" là cột `chinh` đang khai.

| Màn | Chính đề xuất (hiện tại) | Mã / nhãn trên (B2) | ⤢ trang chi tiết có sẵn | Tab nội dung có sẵn để đặt dưới panel (B6) |
|---|---|---|---|---|
| Ticket | Loại lỗi (= hiện tại) | máy ▾ · ticket_code | `/khach/[id]?ticket=` (`xem-nhanh-f.tsx:607`), `/ticket/[code]` | `TAB_XEM` tong · lan · nk · vt · khac (`xem-nhanh-f.tsx:54`) |
| Máy | Mã máy ngắn "CTS20" (= hiện tại) | serial | `/may/[serial]` | Khách · Thông tin máy · Lõi lọc & lịch thay · Ticket (`TicketList`) · Bảo hành · Quản lý máy (`app/may/[serial]/page.tsx:93-164`) |
| Khách hàng | Tên khách (= hiện tại) | mã KH (`ma_kh`) | `/khach/[id]` | Tổng quan · Ticket · Máy · Đơn hàng · Insight (`components/khach/HoSoKhach.tsx:210-214`) |
| Lỗi (lõi đến hạn) | Lõi cần thay (hiện: Khách) | máy · serial | `/may/[serial]` | Lõi lọc & lịch thay, Ticket của máy (lấy từ trang máy) |
| Bảo trì | Khách / công trình (= hiện tại) | mã lượt `visit_id` | chưa có trang lượt → `/khach/[id]` | Chỉ số nước (`NuocCuaKhach`), các lượt bảo trì của khách |
| Kho serial | Tên nội bộ / model (hiện: Serial) | serial | `/may/[serial]` | Thông tin máy, lịch sử trạng thái kho |
| BH chờ kích hoạt | Khách (= hiện tại) | serial / mã tạm | `/khach/[id]`, `/may/[serial]` | Máy của khách |
| Nhóm lỗi | Tên nhóm (= hiện tại) | code | `/nhom-loi/[code]` | Thống kê nhóm · Ticket trong nhóm (`app/nhom-loi/[code]/page.tsx:61,89`) |
| Danh mục lỗi | Tên chuẩn (= hiện tại) | code | chưa có | hướng xử lý, nhóm (form sửa hiện tại) |
| Khách cần dọn / Soát kênh / Nước | Tên khách (= hiện tại) | mã KH | `/khach/[id]` | như Khách hàng (+ kênh `GanKenh`, nước `NuocCuaKhach`) |
| Đơn Sales | Khách (= hiện tại, CEO 30/11) | order_code | `/sales/don/[code]` | dòng hàng, thao tác đơn (`OrderActions`) |
| Khách Sales | Tên (= hiện tại) | customer_code | `/sales/khach/[code]` | Thông tin liên hệ · bán hàng · dòng mua (`:89,106,127`) |
| Bảng giá | Tên sản phẩm (= hiện tại) | mã nội bộ | chưa có | chính sách giá (`/sales/gia/chinh-sach`) |
| CTKM | Tên chương trình (= hiện tại) | id | `/sales/ctkm/[id]` | form CTKM (sản phẩm áp dụng) |
| Kho tồn | Tên hàng (= hiện tại) | internal_code | `/kho/ma/[ma]` | thẻ kho: nhật ký mã · serial (`app/kho/ma/[ma]/page.tsx:64`) |
| Kho nhật ký / lịch sử sửa | Tên hàng (hiện: Mã / Dòng) | id dòng sổ | `/kho/ma/[ma]` | tin gốc (`LinkTin`), lịch sử sửa dòng |
| Kho chờ duyệt | Tên ghi trong tin (= hiện tại) | id | chưa có | tin gốc |
| Việc (3 màn) | Tiêu đề việc (= hiện tại) | ref | chưa có trang việc | Tổng quan · Việc con · Hoạt động · Liên kết (`components/work/v2/XemNhanh.tsx:268-276`) |
| Nhân viên | Tên | email | chưa có | vai trò, lệch quyền |
| Audit | Hành động (= hiện tại) | id | chưa có | trước / sau |
| Marketing (3 màn) | Tiêu đề video / câu hook / ý tưởng (= hiện tại) | id / idea_no | `…/phan-tich-video/[id]`, `…/video-ideas/[id]`; kho-hook chưa có | nội dung Drawer hiện tại (transcript, chỉ số) |

## Bảng 4 — prototype & màn cũ còn sống (cần xoá khi màn thật đủ)

| Thứ | File | Màn thật tương ứng | Chặn khi xoá |
|---|---|---|---|
| `/prototype/chon-gio` (`?variant=A1…A5,B,C`) | `app/prototype/chon-gio/**` | ô chọn giờ (`OSuaHan`) | — |
| `/prototype/dong-thoi-gian-loi` (`?variant=a|b|c`) | `app/prototype/dong-thoi-gian-loi/**` | thẻ lần lỗi `the-lan.tsx` | — |
| `/prototype/menu-thuoc-tinh` | `app/prototype/menu-thuoc-tinh/**` | menu thuộc tính bảng ticket | — |
| `/prototype/nhat-ky-khach` (`?variant=a…e`) | `app/prototype/nhat-ky-khach/**` | khối Nhật ký trang khách | — |
| `ThanhPhuongAn` | `app/prototype/_chung/ThanhPhuongAn.tsx` | — | đang import ở `app/ticket/[code]/_prototype/trang.tsx:6`, `components/khach/HoSoKhach.tsx:70,783` |
| `/ticket?variant=A–E,T` (+ `F` khung prototype) | `app/ticket/page.tsx:132,169`; `app/ticket/_prototype/{trang,ds-a…ds-e,ds-t,ds-t.module.css,chung}.tsx` | `/ticket` (TicketF) | `_prototype/demo.ts` đang dùng ở màn thật: `app/ticket/page.tsx:27`, `app/khach-hang/page.tsx:18`, `lib/khach/ho-so.ts:8` → dời demo ra `lib/` trước |
| `/ticket?cu=1` (màn ticket cũ) | `app/ticket/page.tsx:119,159-314` → `components/BangTicket.tsx` → `components/BangTuyChinh.tsx` | `/ticket` | `hrefXoaLoc="/ticket?cu=1"` `:284` nằm trong chính nhánh cũ |
| `/ticket/[code]?variant=` (gon · cu · ref, `G`) | `app/ticket/[code]/page.tsx:20-30`; `components/ticket/ChiTietTicket.tsx:40,89`; `app/ticket/[code]/_prototype/{trang,ct-gon,ct-cu,ct-ref,chung}.tsx` | `/ticket/[code]` | màn thật import prototype: `xem-nhanh-f.tsx:23` (`TRUOC` từ `ct-gon`), `the-lan.tsx:15` (type `Lan` từ `_prototype/chung`); link demo `?variant=G` ở `xem-nhanh-f.tsx:269,317,431` |
| `ChiTietTicket bo=` (tab · chinh · phu · thuoc-tinh · dong · toi-gian · moi-nhat · viec-tiep · van-ban) | `components/ticket/ChiTietTicket.tsx:55,207,264,290,374,448` | chi tiết ticket trong trang khách | đi theo `?variant` của `/khach/[id]` |
| `/khach/[id]?variant=` (12 PA `PA_CHI_TIET`, mặc định `gop-may`) | `app/khach/[id]/page.tsx:159-177`; `components/khach/HoSoKhach.tsx:72-87,274,317,735,783,817,1044`; `components/khach/TicketPhuongAn.tsx` (+ `.dom.test`) | `/khach/[id]` (bản M5 "Máy & ticket" = mặc định) | `gop-may` đang là mặc định → khi xoá phải giữ đúng nhánh `gop-may`, bỏ các nhánh khác |
| `/khach/[id]?cu=1` (màn khách cũ) | `app/khach/[id]/page.tsx:93,194+` (`TrangKhachCu`) | `/khach/[id]` | ghi chú `:82`: giữ tới khi v2 đủ phần sửa thông tin / kênh / địa chỉ / nước — CHƯA xoá được |
| `?bang=luoi` | `app/ticket/_danh-sach/ds-f.tsx:428` (= `bo_cuc=bang`) | `/ticket` | link cũ — xoá hoặc chuyển hướng sang `bo_cuc=bang` |

## Còn mở / chưa kiểm

- **A2 mâu thuẫn luật cũ:** CEO 30/11 "cột chính phải ở cột đầu" (Sales `BangDon.tsx:19`, Khách ẩn Mã KH 02/12) ↔ 08/12 ticket "Mã ở đầu". Cần CEO chốt: mọi bảng mã đứng đầu, hay chỉ ticket.
- A6 "Bảo hành = chữ" mới chốt cho ticket; Máy (`BangMay.tsx:36-41`) còn Badge 5 màu — áp theo hay giữ.
- Màn chỉ đọc (Sales, Kho, Marketing): A5 ghi "—" vì bảng không có trường sửa; nếu CEO muốn sửa tại ô (vd tình trạng đơn) thì thành ❌.
- **Đang có việc dở chưa commit trong worktree lúc đọc** (phiên khác): `components/BangKhach.tsx`, `xem-nhanh-f.tsx`,
  `the-tab-ho-so.tsx` (M) + mới `components/ui/use-xem-nhanh.ts` (`?xem` + `?xem_tab`), `components/ui/thuoc-tinh-cot.tsx`
  (B4 dùng chung), `components/khach/TabXemNhanhKhach.tsx`, `use-ho-so.ts` — tức panel Khách hàng đang được dựng và phần
  dùng chung của panel đang được tách khỏi ticket. Số dòng của `BangKhach.tsx` / `xem-nhanh-f.tsx` ở trên đọc từ bản dở này,
  sẽ lệch khi phiên đó commit; vỏ chung đề xuất ở Bảng 2 nên dùng lại 2 file `use-xem-nhanh.ts` + `thuoc-tinh-cot.tsx` đó.
- Chưa mở app: chưa rê ô, chưa đo tâm dọc, chưa xem quyền từng màn; số dòng ở trên đúng với nhánh lúc đọc (08/12).
- Chưa soát: `/tim`, `/tong-quan`, các trang `[id]` (ngoài việc liệt kê tab), `components/bh/*`, Wiki khác ngoài `du-lieu`.

## Kết quả đợt đồng bộ 08/12 (cập nhật sau khi làm)

Bảng trên là ảnh chụp TRƯỚC khi làm. Sau đợt 08/12:

| Nhóm | Màn | Cách xử |
|---|---|---|
| Panel chung (commit d51687e) | Ticket, Khách, Máy, Lõi, Bảo trì, 7 màn BangDanhSachF, 5 màn BangDungSan, 4 màn Sales, 3 màn Việc | `KhungXemNhanh` + `?xem=`; thuộc tính = cột bảng; Tuỳ chỉnh = `CotHienThi` |
| Marketing | phan-tich-video, kho-hook, video-ideas | BangMkt bỏ Drawer → panel chung, nội dung ngăn cũ = tab "Chi tiết" |
| Marketing | ads-results, phan-tich-sau | BangMkt + panel; Xu hướng / Chi tiết kỳ = nhóm B; tab "Xếp hạng" + "Theo camp" gộp vào bảng Chiến dịch |
| CSKH | /duyet (3 tab hàng chờ), /can-don (2 tab) | BangDanhSachF + panel; Duyệt / Từ chối ở ô, panel, menu chuột phải |
| CSKH | /dang-ky-bh, /kenh | nhóm B (form / danh mục) — ListView, Alert DS |
| Quản trị | /nhan-vien, /nhan-vien/phan-quyen, /danh-sach-nguoi | BangDanhSachF + panel; tick vai trò giữ ở ô; MaTranQuyen nhóm B |
| Kỹ thuật | /ky-thuat/lich (Danh sách) | BangDanhSachF + panel (tab Việc); Điều phối / Lịch tháng giữ dạng, chuyển dạng = Tabs DS (`?dang=`) |
| Kỹ thuật / Kho | /ky-thuat, /ky-thuat/cua-toi, /kho/kiem-ke | nhóm B |
| Prototype | `/prototype/*`, `/ticket?variant=`, `/ticket/[code]?variant=`, `/khach/[id]?variant=`, `/ticket?cu=1`, `?bang=luoi` | đã xoá; mặc định mọi route giữ nguyên. `/khach/[id]?cu=1` GIỮ (v2 chưa đủ phần sửa) |

Vỏ chung thêm: `BangDanhSachF menuThem` (thao tác ghi ở menu chuột phải), `OSuaChu choXoa` (trường không bắt buộc được xoá trắng),
tiêu đề panel là `<h2>`.

Còn mở: sổ trường `TruongMan` (A1) mới có ở Ticket; Bố cục ⚙ (A11) các vỏ vẫn cố định "Bảng"; xuất Excel ticket chỉ màn cũ có
(đã xoá) — chưa gắn vào Ticket F vì bộ lọc khác nhau.

## Gom trang máy cũ `/may/[serial]` về thẻ máy trang khách (08/12)

Đã có ở thẻ máy (tab "Máy & ticket"): lưới thuộc tính đủ, ô thẻ thao tác (Bảo hành · Bổ sung serial · Ngày BH cả bộ · Đại lý ·
Trạng thái máy · Lịch thay lõi), ⋯ Huỷ máy (nhập nhầm); mỗi lõi một thẻ (mã ngắn · ngày thay · thời gian), chuột phải ghi thay lõi.

**Ghi lại — có thể phải làm (CEO 08/12):** LỊCH SỬ THAY LÕI. Trang máy cũ có khối "Lịch sử đã thay (N)" (`LichSuThayLoi`,
nguồn `filter_replacement` qua `replacementsOfSerial`): số lần thay của cả máy, mỗi lần một dòng ngày · mã lõi · ghi chú, Sửa /
Xoá (xoá chờ duyệt). Trang khách CHƯA có. Số lần thay theo TỪNG lõi = đếm `filter_replacement` theo `filter_code` (trang cũ
cũng không có) — không cần đổi DB.

Còn mượn ruột cũ trong hộp thoại DS: `GanDaiLy`, `QuanLyMay` — chuyển sang ô DS khi CEO chốt hướng.
