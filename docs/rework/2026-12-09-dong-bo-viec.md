# Đồng bộ khu Việc theo chuẩn gốc Ticket — 09/12

Phạm vi: nhóm 1 (khu Việc) — `/work`, `/work/team`, `/work/tu-sinh`. Chuẩn: `app/ticket/_danh-sach/ds-f.tsx`.
Chưa commit. Chưa soát bằng mắt trong trình duyệt (luật brief: không bật dev server) → còn mở mục "Chưa kiểm" cuối file.

## Đã sửa

| Màn | Đã sửa gì | File:dòng | Còn lại vì sao |
|---|---|---|---|
| Chung (3 màn) | Hằng dạng xem `XEM_VIEC` = bộ của Ticket (Danh sách · Gọn · Trơn · Bảng · Kanban) + `docXem` đọc `?bo_cuc=` | `components/work/v2/DangXemViec.tsx:39` | — |
| Chung | `TRUONG_VIEC` + `LOC_COT` + hook `useLocViec` (URL ↔ điều kiện, giá trị chọn từ dữ liệu chưa lọc, `NutLoc`, `moLocCot` ở nhãn cột) — chuyển từ `BangTeam` ra để `/work` và Tự sinh dùng lại, không chép | `DangXemViec.tsx:95`, `:112` | Lọc chạy client trên dữ liệu RPC đã trả (như Bảng team trước đây); danh sách lớn thì đẩy xuống RPC (ghi `ponytail:` trong code) |
| Chung | Sắp thêm cột `sinh` (Sinh lúc, created_at); `BangViec` generic để màn truyền ô riêng | `DangXemViec.tsx:198`, `:215`, `:419` | — |
| Chung | Menu chuột phải: Xem nhanh · — · **Sao chép mã việc · Sao chép đường dẫn** (`?xem=<id>`) · — · thao tác ghi. Thay quyết định bỏ 27/11 (CEO 09/12 Ticket là chuẩn) | `HangLoat.tsx:559-581`, `DangXemViec.tsx:403` | Không có "Mở chi tiết": Việc chưa có trang chi tiết riêng (không có route `/work/[id]`) |
| `/work` Việc của tôi | Thêm Lọc (NutLoc, chip ở nhãn cột) · ⇅ · ⚙ (Bố cục + Cột hiển thị, kéo đổi thứ tự) | `ViecCuaToi.tsx:253-271` | — |
| `/work` | Dạng xem `useState` → URL `?bo_cuc=` + `dangXemCo={XEM_VIEC}` | `ViecCuaToi.tsx:103-116` | — |
| `/work` | Cột Trạng thái về đúng `COT_VIEC` (bỏ bản sửa "không có FilterBar") | `ViecCuaToi.tsx:31-46` | — |
| `/work` | Rỗng phân biệt "thật" / "do lọc" (từ khoá hoặc điều kiện); "+ Việc mới" ẩn khi đang lọc, nút chính bỏ lọc trước khi mở dòng thêm | `ViecCuaToi.tsx:117-120, 204-212` | — |
| `/work/team` Bảng team | Dạng xem lên URL `?bo_cuc=`; ⚙ có `dangXemCo`, thứ tự cột theo `c.thuTu` + kéo đổi chỗ (như Ticket); ⇅ đặc khi khác mặc định (`macDinh`) | `BangTeam.tsx:95, 113, 329-348` | Gọn/Trơn giữ bộ cột gọn `cotDs` (đúng chuẩn, brief) |
| `/work/team` | `BangTrangThai` → `EmptyState` (3 chỗ: chưa có việc · tab Lâu không đụng rỗng · rỗng do lọc) | `BangTeam.tsx:238-252` | Rỗng do lọc không còn nút "Xoá lọc" trong khung rỗng — như Ticket, gỡ ở nút Lọc / nhãn cột |
| `/work/tu-sinh` Việc tự sinh | Bảng "Việc đã sinh": `TableHead` trần → `BangViec` (TieuDeCot: sắp · lọc ở nhãn cột · co dãn · ẩn/dời cột · ô sửa tại chỗ như Bảng team). Cột: Việc · Ưu tiên · Mã · Sự kiện gốc · Sinh lúc (sắp, mặc định mới nhất trước) · Trạng thái · Người · Hạn · Team · gắn với (ẩn sẵn) | `TuSinh.tsx:101-116, 186-202, 412-475` | Team · gắn với trước là dòng 2 của ô Việc → nay là cột ẩn sẵn (luật bảng một dòng); cần CEO xem có muốn hiện mặc định |
| `/work/tu-sinh` | Tab Việc đã sinh có tìm (`?q=`) · Lọc · ⇅ · ⚙ Cột hiển thị; tab Luật giữ nguyên | `TuSinh.tsx:482-506` | Không có nút dạng xem (không truyền `onDoiXem` → thanh không vẽ cụm, không nút chết); comment ponytail cũ về "nút dạng xem không đổi gì" đã sửa |
| `/work/tu-sinh` | `BangTrangThai` → `EmptyState` (rỗng thật + rỗng do lọc) | `TuSinh.tsx:433-441` | Dòng "Bạn xem được n/N việc tự sinh…" giữ (giải thích quyền, không phải bộ đếm) — xem mục mở |
| Test | `ViecCuaToi.dom.test.tsx`: đổi dạng xem nay kiểm URL `bo_cuc` rồi vẽ lại (hành vi cũ `useState` trái chuẩn); thêm ca Lọc · Sắp xếp · Cài đặt hiển thị + lọc từ URL | `ViecCuaToi.dom.test.tsx:69-101` | — |

Không đụng: công tắc `Switch` trong `TuSinh.tsx` (`CongTacLuat`, Bộ quét — agent khác), `app/work/**` (không cần đổi: lọc/sắp chạy client), `app/actions.ts`.

## Kiểm

- `npx tsc --noEmit`: không lỗi ở `components/work` / `app/work` (lỗi còn lại thuộc test file màn khác: `bang-sales`, `BangNhomLoi`, `BHChoKichHoatList` — không trong phạm vi).
- `npx eslint components/work/v2/`: sạch.
- `npx vitest run components/work/v2`: 4 file, 31/31 pass.

## Còn mở / chưa kiểm

- **Chưa soát bằng mắt** (không bật dev server theo brief): cần chụp `/work`, `/work/team`, `/work/tu-sinh?tab=viec` ở 1440/900/390 sáng + tối, bấm Lọc / ⇅ / ⚙ / chuột phải thật.
- Menu chuột phải chưa có test DOM cho 2 mục Sao chép (ContextMenu Radix trong jsdom) — kiểm bằng tay.
- Dòng "Bạn xem được n/N…" ở Tự sinh: brief nói bộ đếm chỉ ở `PhanTrang`; đây là câu giải thích quyền xem → giữ, cần CEO chốt.
- Tự sinh: ô Ưu tiên / Người / Hạn nay sửa tại chỗ được (trước chỉ Trạng thái) — đúng hành vi bảng việc, nhưng là thay đổi hành vi cần CEO biết.
- Việc chưa có trang chi tiết → menu thiếu "Mở chi tiết" so với Ticket.
