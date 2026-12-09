# Đồng bộ ô tick / công tắc + Nhân viên · Phân quyền (09/12, nhóm 4)

Luật gốc: ô sửa tại chỗ trong dòng / ListView / panel Xem nhanh chờ [Huỷ] [Lưu] (`KhungLuuDong`); ⇅ Sắp xếp như Khách hàng (URL `?cot=&chieu=`, nhãn nói nghĩa).

## Kết quả

| Màn | Đã sửa gì | File:dòng | Còn lại / vì sao |
|---|---|---|---|
| DS InlineEdit | Thêm `OSuaTick` (Checkbox DS) + `OSuaCongTac` (Switch DS), dùng chung `useLacQuan` + `NeoO`: trong `KhungLuuDong` = nháp, Lưu ghi lần lượt theo thứ tự bấm; ngoài = lưu ngay + toast Hoàn tác; lỗi → về cũ + Thử lại | `apps/web/components/ui/inline-edit.tsx:1186-1222` | `luu-dong.tsx` không cần đổi |
| DS test | 4 ca: ngoài dòng lưu ngay · trong dòng nháp → Lưu ghi theo thứ tự, không mở dòng, toast không Hoàn tác · Huỷ / bấm lại về gốc = bỏ nháp · lỗi về cũ | `apps/web/components/ui/o-sua-tick.dom.test.tsx` (mới) | — |
| Trang DS `/ds` | Mục "Tick / công tắc" trong `#inline-edit` (ngoài dòng + một dòng demo có Huỷ/Lưu) | `apps/web/app/ds/_khoi/khoi-inline-edit.tsx` (BienThe trước "Lưu lỗi") | Không đụng `ds/nguon/**`, `ds/tokens.css` |
| `/nhan-vien` | Ô tick vai trò → `OSuaTick` (`aria-label` "Sửa <vai trò> <email>"); ghi vai trò qua `datVaiTro`: tính trên bản MỚI NHẤT (ref `vuaGhi` + `dsMoi`) để hai ô cùng dòng ghi lần lượt không ghi đè nhau; bỏ state `ghiDe`/`tick` cũ | `apps/web/components/BangNhanVien.tsx:100-108, 249-268` | Ô bị loại trừ (vd NV CS khi tick Trưởng CS) chỉ tự bỏ tick sau khi Lưu + trang tải lại (`revalidatePath`) — lúc nháp hai ô cùng hiện tick. Ghi chú dưới bảng đã nói "ô vừa bấm là ô thắng" |
| `/nhan-vien` ⇅ | Cột Tên / Email `kieu: 'sap'` (nghĩa "Tên từ A đến Z"…); page sắp trong bộ nhớ qua `sapXepHopLe` + `soSanh`, mặc định Tên A→Z | `BangNhanVien.tsx:113-120`, `apps/web/app/nhan-vien/page.tsx:28-29, 51-56, 66` | Mặc định cũ là "đang hoạt động trước rồi tên" — nay theo chuẩn Khách (Tên A→Z thuần); tab Đang hoạt động / Đã khoá vẫn tách được. Trạng thái + vai trò là nhãn → không sắp |
| `/nhan-vien/phan-quyen` ⇅ | Việc / Người / Số lần ("Nhiều lần trước") / Gần nhất ("Mới nhất trước") sắp được; mặc định Số lần giảm (như `docLech`) | `apps/web/components/BangLechQuyen.tsx:27-46, 58-66`, `apps/web/app/nhan-vien/phan-quyen/page.tsx:26-30, 40-45, 83` | — |
| Test cũ | `BangNhanVien.dom.test.tsx`: ca "tick lưu ngay" mã hoá hành vi cũ → sửa thành tick nháp + Lưu (có ca 2 ô cùng dòng), thêm ca ⇅; `BangLechQuyen.dom.test.tsx`: thêm ca ⇅ | 2 file test | — |

## API ô công tắc (để thay công tắc ở TuSinh)

```tsx
import { OSuaCongTac, OSuaTick } from '@/components/ui/inline-edit'

<OSuaCongTac
  ma="VIEC-12"            // mã bản ghi — vào aria-label "Sửa <truong> <ma>" + câu toast
  truong="tự sinh"        // tên trường
  value={dangBat}         // boolean từ server
  onLuu={async (bat) => { const r = await action(id, bat); if (!r.ok) throw new Error(r.error) }}
  disabled={!coQuyen}     // tuỳ chọn
/>
```

- `onLuu(bat: boolean, hoanTac?: boolean)`: ném lỗi → ô về giá trị cũ + toast lỗi có Thử lại; ném `DOMException('', 'AbortError')` → về cũ, im.
- Trong `TableRow` / `ListView` / panel Xem nhanh: bấm = nháp, dòng hiện [Huỷ] [Lưu]. Ngoài (trang chi tiết…): lưu ngay, toast "<ma>: <truong> → bật/tắt" có Hoàn tác.
- `onLuu` nào tính giá trị từ ô khác cùng dòng phải đọc bản mới nhất (ref), không đọc closure lúc bấm — xem `datVaiTro` ở BangNhanVien.
- Không bọc thêm `<Switch>` trần / tự chặn nổi bọt: ô đã chặn click + Enter/Space lên dòng.

## Kiểm

- `npx tsc --noEmit`: file của nhóm 4 sạch; còn 3 lỗi ở file nhóm khác (`app/sales/bang-sales.dom.test.tsx`, `components/BangNhomLoi.dom.test.tsx`, `components/BHChoKichHoatList.dom.test.tsx` — thiếu prop `sapXep`/`truong` do agent khác đang sửa).
- `npx eslint` 9 file đã sửa: sạch.
- `npx vitest run components/ui/o-sua-tick.dom.test.tsx components/BangNhanVien.dom.test.tsx components/BangLechQuyen.dom.test.tsx components/ui/inline-edit.dom.test.tsx`: 4 file, 34/34 pass.
- Chưa soát bằng trình duyệt (luật brief: không bật dev server) — cần nhìn tận mắt: căn tâm ô tick trong dòng, cụm [Huỷ][Lưu] khi tick vai trò, ⇅ ở hai màn.

## Cần sửa thêm (ngoài phạm vi)

- `soSanh` đang import chéo từ `app/sales/_trang.ts` — nên dời vào `bang/` (sắp trong bộ nhớ dùng ở Sales + Nhân viên + Phân quyền).
- Công tắc ở `components/work/**` (TuSinh) chưa thay — điều phối tự làm theo API trên.
