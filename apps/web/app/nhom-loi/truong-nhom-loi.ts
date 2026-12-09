// Trường lọc + tab của danh sách Nhóm lỗi (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File THƯỜNG:
// page (server) lọc + sắp trong bộ nhớ (vài chục nhóm, tải trọn), BangNhomLoi (client) dựng nút Lọc + ⇅ + tab.
import type { KieuTruong } from '@/bang/locTruong'

/** Mức độ của nhóm — thứ tự nặng → nhẹ như nhãn MucDoBadge. */
export const MUC_DO_LOI = [
  { giaTri: 'an_toan', nhan: 'An toàn' },
  { giaTri: 'nghiem_trong', nhan: 'Nghiêm trọng' },
  { giaTri: 'thuong', nhan: 'Thường' },
  { giaTri: 'nhe', nhan: 'Nhẹ' },
  { giaTri: 'khong_loi', nhan: 'Không phải lỗi' },
]

/** `muc_do` — cùng id với cột Mức (chip lọc hiện ở nhãn cột). */
export const TRUONG_NHOM_LOI: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'muc_do', ten: 'Mức', kieu: 'chon' },
]

/** Tham số URL thuộc "bộ lọc" của tab. `nguong` (ngưỡng gợi ý gom nhóm) là của khối gợi ý, không thuộc tab. */
export const KHOA_LOC_NHOM_LOI = ['q', 'bh', ...TRUONG_NHOM_LOI.map((x) => x.id), 'cot', 'chieu']

/** Tab cố định = hai nút cũ "Tất cả nhóm" / "Chỉ nhóm báo hãng" (cùng tham số `bh=1`). */
export const TAB_NHOM_LOI = [
  { v: 'tat-ca', ten: 'Tất cả nhóm', loc: '' },
  { v: 'bao-hang', ten: 'Chỉ nhóm báo hãng', loc: 'bh=1' },
]
