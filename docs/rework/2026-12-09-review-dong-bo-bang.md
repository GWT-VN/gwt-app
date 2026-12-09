# Review đồng bộ bảng danh sách — 09/12 (sau 3baccb3)

**Cách đo:** chỉ đọc code nhánh `rework/v2.0.0` tại commit `3baccb3` (Grep/Read; worktree không có `.codegraph`). **Chưa chạy
app, chưa rê/bấm, chưa đo pixel** → ✅ = "code có", chưa phải "đã nhìn thấy đúng". Đường dẫn tính từ `apps/web/`.
Đối chiếu 8 luật CEO chốt (đánh số như lời giao). Ký hiệu: ✅ đúng · ◐ một phần / có lý do · ❌ sai · — không áp.

Phạm vi: mọi file dùng `DataViewToolbar` hoặc `BangDanhSachF` (bỏ test, `app/ds`, `app/prototype`) → **12 vỏ, 31 màn / 36
bảng**. Không rà: báo cáo (`/bao-cao-loi`, `/doanh-so`), trang chi tiết, dạng Lịch/Điều phối/Bản đồ (nhóm B giữ dạng).

## 1. Vỏ dùng chung × luật (phần lớn luật do vỏ quyết)

| Vỏ | Màn dùng | 1 Thanh | 2 Dạng xem | 3 Chip | 6 Bấm/⤢/menu | 7 Rỗng/đếm | Ghi chú |
|---|---|---|---|---|---|---|---|
| `components/BangDanhSachF.tsx` | 14 component / 19 bảng | ✅ thứ tự `congCu · Xoá lọc · Lọc · ⇅ · ⚙ │ dạng xem │ Xem nhanh` (`:234-262`, ⇅ do `CaiDatHienThi` dựng trước ⚙ `data-view-toolbar.tsx:436`) | ✅ `useBoCuc` + `cotDsTuBang` (`:162-166`); có `sauDong` mà KHÔNG có `cotDs` → chỉ Bảng | ✅ | ✅ ô chính `onClickCapture` (`:338`); menu 4 mục khi có `hrefDong`+`maDong` (`:171-207`) | ✅ EmptyState `:364`, PhanTrang `:366` | ⇅ chỉ hiện khi màn truyền `sapXep`; Lọc chỉ khi có `truong` |
| `app/sales/_bang-f.tsx` | 4 màn Sales | ✅ | ✅ `:114-116, 215` | ✅ | ✅ `:122-150, 263` | ✅ `:285-293` | `<Khe>{ghiChu}</Khe>` chen giữa thanh và bảng `:209` |
| `BangMay` / `BangKhach` / `BangLoi` / `BangBaoTri` (tự ghép) | `/`, `/khach-hang`, `/loi`, `/bao-tri` | ◐ thứ tự đúng nhưng Xuất Excel là **nút chữ** ghost sm "Xuất Excel ▾" (`components/NutXuat.tsx:80-84`), lệch nút icon 32 cả cụm | ✅ | ✅ | ✅ (Bảo trì ◐ — xem dưới) | ✅ | |
| `components/BangDungSan.tsx` | 4 màn Kho + `/audit` | ◐ **không có ⇅** (không nhận `sapXep`, `:196-204`) | ✅ `:83-85, 212` | ✅ | ✅ `:136-158, 255` | ✅ | |
| `components/marketing/BangMkt.tsx` | 5 màn Wiki Marketing | ✅ | ✅ `:119-121, 223` | ✅ | ◐ **cả dòng** bấm mở panel (`TableRow onClick` + `cursor-pointer` `:254-255`), màn khác chỉ ô chính | ◐ PhanTrang `trang=1` cố định `:286` (lọc ở client) | |
| `app/ticket/_danh-sach/ds-f.tsx` | `/ticket` (mẫu) | ◐ ⚙ thêm "Nhóm theo"/"Nhóm đang ẩn" (Kanban) `:877-886` | ❌ xem §3 L1–L3 | ✅ | ✅ `:714-748` | ✅ `:944, 970` | |
| `components/work/v2/BangTeam.tsx` | `/work/team` | ✅ | ❌ | ✅ | ◐ menu không có Mở chi tiết / Sao chép (`HangLoat.tsx:550-560`, CEO 27/11 "bỏ Sao chép") | ◐ rỗng = `BangTrangThai` `:291-304`, không `EmptyState` | |
| `components/work/v2/ViecCuaToi.tsx` | `/work` | ❌ **không Lọc, không ⇅, không ⚙** (`:204-237`) | ❌ | — | ◐ như Bảng team | ✅ `:187` | |
| `components/work/v2/TuSinh.tsx` | `/work/tu-sinh` | ❌ không tìm/Lọc/⚙; **nút dạng xem chết** `onDoiXem={() => {}}` `:516` | ❌ | ❌ `TableHead` trần, không lọc ở nhãn cột `:430-436` | ◐ mở panel qua `NutMoMa` ô mã `:443-445` | ◐ đếm "Bạn xem được n/N" ngoài PhanTrang `:403`; rỗng `BangTrangThai` `:407` | |

## 2. Màn × 8 luật

| # | Route | File | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | Bằng chứng cho ❌/◐ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `/ticket` | `app/ticket/_danh-sach/ds-f.tsx` | ◐ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | 2: Gọn/Trơn dùng `COT_DS` cố định `:794` (rơi cột); "Danh sách" = bảng không kẻ dọc `:750`, mặc định `danh-sach` `:429`; 5 dạng có Gọn `:151`. 8: `text-[12px]` `:295` |
| 2 | `/work` | `components/work/v2/ViecCuaToi.tsx` | ❌ | ❌ | — | ✅ | ✅ | ◐ | ✅ | ◐ | 1: không NutLoc/CaiDatHienThi `:204-237`. 2: `useState` `:88` (không lên URL), Gọn/Trơn cột riêng `:159-183, 248`, 5 dạng (không `dangXemCo`). 8: `HanChu` `text-[12px] leading-[18px]` `chung.tsx:123` |
| 3 | `/work/team` | `components/work/v2/BangTeam.tsx` | ✅ | ❌ | ✅ | ✅ | ✅ | ◐ | ◐ | ◐ | 2: `useState` `:115`, Gọn/Trơn `cotDs` cố định `:240-284, 318-323`; ⚙ thiếu `dangXemCo`/`cotCaDanhSach` `:397-405`. 7: `BangTrangThai` |
| 4 | `/work/tu-sinh` | `components/work/v2/TuSinh.tsx` | ❌ | ❌ | ❌ | ◐ | ✅ | ◐ | ◐ | ✅ | 4: Switch bật/tắt luật tự lưu `CongTacLuat` `:113-131`, Switch bộ quét `:361` (ngoài bảng). Còn lại xem §1 |
| 5 | `/sales` | `app/sales/BangDon.tsx` | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | |
| 6 | `/sales/khach` | `app/sales/khach/BangKhachSales.tsx` | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | |
| 7 | `/sales/gia` | `app/sales/gia/BangGia.tsx` | ◐ | ✅ | ✅ | — | ❌ | ✅ | ✅ | ✅ | 5: VAT trống → `'—'` `:25`. 1: 2 nút link phụ "Chính sách giá…/Đối tác…" qua `lienKet` (`app/sales/gia/page.tsx:50-58`) |
| 8 | `/sales/ctkm` | `app/sales/ctkm/BangCtkm.tsx` | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | |
| 9 | `/` (Máy) | `components/BangMay.tsx` | ◐ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | 1: Xuất Excel nút chữ (§1) |
| 10 | `/khach-hang` | `components/BangKhach.tsx` | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 1: như trên. 4/5: OSua + OTrong chỉ ô trống (theo chốt 02/12) |
| 11 | `/loi` | `components/BangLoi.tsx` | ◐ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | 1: như trên |
| 12 | `/bao-tri` | `components/BangBaoTri.tsx` | ◐ | ◐ | ✅ | — | ✅ | ◐ | ✅ | ✅ | 2: ở dạng Lịch tháng vẫn vẽ cụm dạng xem + Xem nhanh nhưng bấm không đổi gì (`toolbar` `:199-245` dùng chung cho `lich`). 6: menu không Mở chi tiết / Sao chép đường dẫn (lượt không có trang — có lý do, `:59-87`) |
| 13 | `/kho` · `/kho/cho-duyet` · `/kho/nhat-ky` | `components/BangDungSan.tsx` | ◐ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | 1: không ⇅ |
| 14 | `/kho/lich-su-sua` | `BangDungSan` | ◐ | ✅ | ✅ | — | ❌ | ✅ | ✅ | ✅ | 5: `nhanNguon` trả `'—'` (`lib/kho/sua.ts:115`, dùng `page.tsx:87`) |
| 15 | `/audit` | `BangDungSan` | ◐ | ✅ | ✅ | — | ❌ | ✅ | ✅ | ✅ | 5: `chiTiet()` trả `'—'` `app/audit/page.tsx:37-38`, vẽ ô `:92` |
| 16 | `/wiki/marketing/du-lieu/*` (5 màn) | `components/marketing/BangMkt.tsx` + `*View.tsx` | ✅ | ✅ | ✅ | — | ❌ | ◐ | ◐ | ◐ | 5: `fmt()`/`platformLabel()` trả `"—"` (`lib/marketing/format.ts:3,18`) vẽ thẳng ô (`AnalysesView.tsx:35,46`, `IdeasView.tsx:39,47`). 8: nội dung panel dùng `style={{…}}` + biến `--ink-3` ngoài DS (`AnalysesView.tsx:127-132`, `IdeasView.tsx:78,129,144-149`, `HookLibraryView.tsx:68-74`) |
| 17 | `/can-don` (2 tab) | `components/BangCanDon.tsx` | ◐ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | 1: không Lọc, không ⇅ (không `truong`/`sapXep`) |
| 18 | `/khach` (khách cần dọn) | `components/BangKhachDon.tsx` | ◐ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | 1: không Lọc (có ⇅ — màn BangDanhSachF DUY NHẤT có sắp) |
| 19 | `/nhan-vien` | `components/BangNhanVien.tsx` | ✅ | ❌ | ✅ | ❌ | ✅ | ◐ | ◐ | ✅ | 2: có `sauDong` (dòng lỗi) `:364` **và** `cotDs` `:334` → vẫn cho Danh sách/Trơn, dòng lỗi mất ở 2 dạng đó. 4: Checkbox vai trò tick = lưu ngay `:105-108`. 6: không `hrefDong`. 7: đếm "{n} người · {n} quản trị" trên bảng `app/nhan-vien/page.tsx:72` |
| 20 | `/nhan-vien/phan-quyen` | `components/BangLechQuyen.tsx` | ◐ | ✅ | ✅ | — | ✅ | ◐ | ✅ | ✅ | 1: không ⇅. 6: không `hrefDong` |
| 21 | `/nhom-loi` | `components/BangNhomLoi.tsx` | ◐ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | 1: không Lọc, ⇅ |
| 22 | `/nuoc` | `components/BangNuoc.tsx` | ◐ | ✅ | ✅ | — | ✅ | ◐ | ✅ | ✅ | 1: không ⇅. 6: không `maDong` → menu thiếu "Sao chép mã" |
| 23 | `/serial` | `components/BangSerial.tsx` | ❌ | ✅ | ✅ | — | ✅ | ✅ | ◐ | ✅ | 1: nút chính = 3 nút (Cấu hình trạng thái · Chờ duyệt · Nhập kho) `app/serial/page.tsx:115-124`. 7: số "Chờ duyệt (n)" trên nút `:121` |
| 24 | `/khach/kenh` | `components/BangSoatKenh.tsx` | ◐ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | 1: không Lọc, ⇅ |
| 25 | `/bh-cho-kich-hoat` (2 tab) | `components/BHChoKichHoatList.tsx` | ◐ | ◐ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | 2: tab 1 chỉ Bảng (`sauDong` `:174`), tab 2 có 3 dạng (`cotDs` `:209`) — cùng route hai hành vi. 4: `SerialPicker` + nút "Kích hoạt BH" trong ô `:71-85` (thao tác, không phải InlineEdit) |
| 26 | `/duyet` (3 hàng) | `components/DuyetList.tsx` | ◐ | ✅ | ✅ | — | ✅ | ◐ | ✅ | ✅ | 1: không Lọc, ⇅. 6: không `maDong`; hàng "xuất" không `hrefDong` |
| 27 | `/ky-thuat/lich` (dạng Danh sách) | `components/LichKyThuatList.tsx` | ◐ | ◐ | ◐ | ✅ | ✅ | ◐ | ✅ | ◐ | 1: chuyển dạng Danh sách/Điều phối/Lịch tháng đặt ở **nút chính** `app/ky-thuat/lich/page.tsx:143`, không ở cụm dạng xem. 3/8 (dạng Điều phối/Lịch): `PageHeader` thay DataViewToolbar, chip lọc trong Collapsible `:186-226`, `text-[11px]`. 6: không `maDong` |
| 28 | `/danh-muc-loi` | `components/loi/DanhMucLoiBang.tsx` | ❌ | ✅ | ✅ | ◐ | ✅ | ◐ | ✅ | ❌ | 1: Nhập / Xuất chuyên gia / Phân loại lại nằm TRÊN bảng, ngoài thanh (`app/danh-muc-loi/page.tsx:72`) — vỏ có sẵn khe `congCu`. 4: sửa = form dòng phụ `sauDong` với Lưu/Huỷ riêng `:150-180`. 8: `<label className="text-xs">` thay `Field/FieldLabel` `:158-172`. 6: không `hrefDong` |
| 29 | `/danh-sach-nguoi` (tab Kỹ thuật) | `components/RosterKyThuat.tsx` | ❌ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ✅ | 1: `PageHeader` "Danh sách người" + mô tả + `TabNguoi` (line) bọc NGOÀI một DataViewToolbar có tiêu đề + tab pill riêng → 2 tiêu đề, 2 hàng tab (`app/danh-sach-nguoi/page.tsx:47-52`, `TabNguoi.tsx:15`). 6: không `hrefDong`/`maDong` |
| 30 | `/danh-sach-nguoi` (tab CS) | `components/ticket/DanhSachCs.tsx` | ❌ | ✅ | ✅ | — | ✅ | ◐ | ✅ | ✅ | như #29; thêm: không Lọc |

Không tìm thấy ở các file trên: `<table>/<select>/<input>/<button>` trần, hex, `divide-y`/`border-b` tự kẻ, chip lọc trên
thanh công cụ (NutLoc đã bỏ chip — `bo-loc-truong.tsx:755-761`).

## 3. Lệch GIỮA các màn (cùng một việc, mỗi nơi một kiểu)

| # | Hạng mục | Nhóm A làm | Nhóm B làm | Bằng chứng |
|---|---|---|---|---|
| L1 | Nghĩa nút "Danh sách" | Ticket, Việc: **bảng** không kẻ dọc | Mọi vỏ còn lại: **ListView** | `ds-f.tsx:150-151, 750`; `BangTeam.tsx:333`; `use-bo-cuc.ts:14` |
| L2 | Dạng mặc định | Ticket, Việc: Danh sách | Còn lại: Bảng | `ds-f.tsx:429`; `BangTeam.tsx:115`; `use-bo-cuc.ts:19` |
| L3 | Bộ dạng xem | Ticket, Việc: 5 (có **Gọn**, Kanban) | Còn lại: 3 (Danh sách · Trơn · Bảng); TuSinh: 5 nút không chạy | `ds-f.tsx:151`; `BangTeam` không `dangXemCo` → `DANG_XEM` đủ 5 (`data-view-toolbar.tsx:83`); `TuSinh.tsx:516` |
| L4 | Cột ở Danh sách/Trơn | Vỏ chung: đúng cột bảng (`cotDsTuBang`) | Ticket, Việc: bộ cột rút gọn cố định (rơi Trạng thái/Phụ trách…) | `ds-f.tsx:794`; `BangTeam.tsx:240`; `ViecCuaToi.tsx:159` |
| L5 | Nhớ dạng xem | URL `?bo_cuc=` | Việc: `useState` (F5 mất, link không giữ) | `use-bo-cuc.ts:19-26`; `BangTeam.tsx:115`; `ViecCuaToi.tsx:88` |
| L6 | Nút ⇅ | Ticket, Việc, Sales, Máy/Khách/Lỗi/Bảo trì, Mkt, Khách cần dọn | 12/13 màn BangDanhSachF còn lại + 5 màn BangDungSan: không có | §2 cột 1 |
| L7 | Nút Lọc | đa số | Cần dọn, Khách cần dọn, Nhóm lỗi, Soát kênh, BH chờ KH, Duyệt, CS, Việc của tôi, Tự sinh: không | §2 |
| L8 | Menu chuột phải | 4 mục chuẩn | Việc: chỉ Xem nhanh + thao tác ghi; Bảo trì: không Mở chi tiết; Nước/Duyệt/Lịch KT/Roster/CS: thiếu Sao chép mã | `HangLoat.tsx:550-560`; `BangBaoTri.tsx:59-87` |
| L9 | Trạng thái rỗng | `EmptyState` | Việc team, Tự sinh: `BangTrangThai` | `BangTeam.tsx:291-304`; `TuSinh.tsx:407` |
| L10 | Bấm mở panel | ô chính | Mkt: cả dòng; Tự sinh: ô mã | `BangMkt.tsx:254-255`; `TuSinh.tsx:443-445` |
| L11 | Công cụ riêng | khe `loc`/`congCu` trên thanh | Danh mục lỗi: hàng nút trên bảng; Serial/Lịch KT/Giá: nhồi vào nút chính | `danh-muc-loi/page.tsx:72`; `serial/page.tsx:115-124`; `ky-thuat/lich/page.tsx:143` |
| L12 | Nút Xuất Excel | — | nút chữ ghost "Xuất Excel ▾" giữa cụm icon 32 | `NutXuat.tsx:80-84` |
| L13 | Hàng tab | `useHangTab` (lưu view riêng/chung) | Việc, Tự sinh: `Tabs` tĩnh; Danh sách người: thêm `TabNguoi` line ngoài thanh | `BangTeam.tsx:375-384`; `TuSinh.tsx:507-512`; `TabNguoi.tsx:15` |
| L14 | Ô sửa tự lưu | InlineEdit + Lưu/Huỷ dòng | Nhân viên: Checkbox; Tự sinh: Switch — lưu ngay | `BangNhanVien.tsx:105-108`; `TuSinh.tsx:113-131` |

## 4. Top 10 lệch nặng nhất + cách sửa

| # | Lệch | Cách sửa (component/biến thể DS) |
|---|---|---|
| 1 | Tự sinh: 5 nút dạng xem bấm không làm gì (`TuSinh.tsx:516`); bảng "Việc đã sinh" là `TableHead` trần (không lọc/sắp/cột) | Bỏ `onDoiXem` no-op (không truyền = không vẽ cụm), hoặc dựng bảng bằng `BangDanhSachF` (`TieuDeCot` + `NutLoc` + `CaiDatHienThi` + `useBoCuc`) |
| 2 | Ticket + Việc: Gọn/Trơn rơi cột (vi phạm luật 2) | `cotDsTuBang(c.hien, …)` khi khung đủ rộng + `cotCaDanhSach` ở ⚙; giữ `COT_DS`/`cotDs` chỉ cho < 640 (như `_bang-f.tsx:215`) |
| 3 | "Danh sách" hai nghĩa, mặc định hai kiểu, bộ 5 vs 3 dạng (L1–L3) | **Open decision cho CEO**: hoặc Ticket/Việc theo `XEM_BANG` (+`kanban`) của `useBoCuc`, hoặc đổi vỏ chung theo Ticket. Sau khi chốt: một hằng dạng xem duy nhất ở `use-bo-cuc.ts` |
| 4 | Việc lưu dạng xem bằng `useState` | `useBoCuc()` (URL `?bo_cuc`) — mở rộng nhận `dangXemCo` có `kanban` |
| 5 | Việc của tôi không Lọc/⇅/⚙ | Copy cụm `NutLoc` + `CaiDatHienThi` của `BangTeam.tsx:386-406` (cùng `TRUONG_VIEC`, `COT`) |
| 6 | Ô tự lưu ngoài InlineEdit (Nhân viên Checkbox, Tự sinh Switch) | DS chưa có ô tick/công tắc dùng `LuuDongCtx` → **thêm vào DS trước** (`OSuaTick` trong `inline-edit.tsx`, đăng ký nháp như `OSuaNhan`), rồi thay ở 2 màn |
| 7 | Nhân viên: `sauDong` + `cotDs` → có Danh sách/Trơn làm mất dòng lỗi | Bỏ `cotDs` (theo ngoại lệ luật 2: chỉ Bảng) hoặc chuyển lỗi sang `thongBao.loi` rồi bỏ `sauDong` |
| 8 | "—" còn ở ô: Giá VAT, Mkt `fmt/platformLabel`, Kho lịch sử sửa, Audit | Trả `null`/`''` (`BangGia.tsx:25`, `lib/marketing/format.ts:3,18` — tách bản cho ô bảng nếu panel cần "—", `lib/kho/sua.ts:115`, `audit/page.tsx:37-38`) |
| 9 | Khung trang lệch: Danh sách người 2 tiêu đề + 2 hàng tab; Danh mục lỗi công cụ ngoài thanh; Serial 3 nút chính + số | Danh sách người: bỏ `PageHeader`+`TabNguoi`, đưa CS/KT thành `TabCoDinh` của hàng tab; Danh mục lỗi: truyền 3 nút qua `congCu`; Serial: 1 nút chính "Nhập kho", 2 link còn lại vào tab cố định, bỏ "(n)" |
| 10 | Thiếu ⇅ / Lọc / Sao chép mã ở ~17 màn (L6–L8) | Khai `kieu: 'sap'` + `nghia` cho cột ngày/tên và truyền `sapXep`; thêm `truong` cho cột trạng thái; thêm `maDong`. `BangDungSan` cần nhận `sapXep` như `_bang-f` |

Đáng sửa nhưng nhẹ hơn: Bảo trì dạng Lịch vẫn hiện cụm dạng xem/Xem nhanh chết (`BangBaoTri.tsx:199-245` → truyền
`dangXem` không `onDoiXem` khi `lich`); Mkt bấm cả dòng (`BangMkt.tsx:254`) → bỏ `onClick` dòng, dùng `onClickCapture` ô
chính; Việc `BangTrangThai` → `EmptyState`; nút Xuất Excel → biến thể icon (`size="icon"` + tooltip) cho khớp cụm; px lẻ
`ds-f.tsx:295`, `chung.tsx:123`; Mkt panel `style={{}}`/`--ink-3` → token DS; Danh mục lỗi form → `Field`/`FieldLabel`.

## 5. Chưa kiểm

- Chưa chạy app: không thấy bằng mắt thứ tự/khoảng cách cụm công cụ, chưa rê ô trống từng màn, chưa đo căn dọc.
- Chưa rà nội dung panel Xem nhanh (luật B của khuôn 08/12) ngoài chỗ ghi ở #16.
- Chưa rà dạng Lịch/Điều phối/Bản đồ (`/bao-tri/len-lich`, `/bao-tri/map`, `/ky-thuat/lich` dạng B) — chỉ ghi phần chạm luật 1/3.
- Luật 8 chỉ quét mẫu chữ (`<table|select|input|button`, hex, `[Npx]`, `divide-y`, `border-b`, `style={{`) — không soát từng class.
- Luật 6/L8 Việc: CEO 27/11 chủ động bỏ "Sao chép" khỏi menu Việc → mâu thuẫn với luật 6 hiện tại, cần CEO chốt.
