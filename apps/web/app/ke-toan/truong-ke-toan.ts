// Trường lọc + tab của các bảng khu Kế toán (khuôn như app/kho/truong-kho.ts). File THƯỜNG: server lọc và client dựng nút Lọc cùng đọc.
import type { KieuTruong } from '@/bang/locTruong'

type Truong = { id: string; ten: string; kieu: KieuTruong }

// ---- Kỳ hoá đơn /ke-toan (mỗi tháng một dòng → lọc, sắp trong bộ nhớ)
export const TRANG_THAI_KY = [{ giaTri: 'dang_xu_ly', nhan: 'Đang xử lý' }, { giaTri: 'da_gui', nhan: 'Đã gửi' }]
export const TRUONG_KY: Truong[] = [{ id: 'tt', ten: 'Trạng thái', kieu: 'chon' }]
export const KHOA_LOC_KY = ['tt', 'cot', 'chieu']
export const TAB_KY = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  { v: 'dang-xu-ly', ten: 'Đang xử lý', loc: 'tt=dang_xu_ly' },
  { v: 'da-gui', ten: 'Đã gửi', loc: 'tt=da_gui' },
]

/** '2026-09' → 'Tháng 9/2026'. */
export const tenKy = (ky: string) => `Tháng ${Number(ky.slice(5))}/${ky.slice(0, 4)}`

// ---- Dòng hoá đơn của một kỳ /ke-toan/hoa-don/[ky]
/** Máy gán mã chắc tới đâu, hay đã có người xem. "Cần xem" + "Chưa có mã" = đúng các dòng `can_xem` của DB. */
export const MUC_CHAC = [
  { giaTri: 'chua_ma', nhan: 'Chưa có mã', mau: 'danger' },
  { giaTri: 'can_xem', nhan: 'Cần xem', mau: 'warning' },
  { giaTri: 'kha', nhan: 'Khá chắc', mau: 'secondary' },
  { giaTri: 'chac', nhan: 'Chắc', mau: 'success' },
  { giaTri: 'da_xem', nhan: 'Đã xem', mau: 'info' },
  { giaTri: 'khong_con', nhan: 'Không còn trong tệp', mau: 'secondary' },
] as const
export type MucChac = (typeof MUC_CHAC)[number]['giaTri']
export const mucChac = (d: { missing_in_last_upload: boolean; code: string | null; edited_at: string | null; engine_conf: string | null }): MucChac =>
  d.missing_in_last_upload ? 'khong_con' : !d.code ? 'chua_ma' : d.edited_at ? 'da_xem' : d.engine_conf === 'cao' ? 'chac' : d.engine_conf === 'trung binh' ? 'kha' : 'can_xem'
export const TRUONG_DONG: Truong[] = [{ id: 'muc', ten: 'Mức chắc', kieu: 'chon' }, { id: 'ben', ten: 'Bên bán', kieu: 'chon' }]
export const KHOA_LOC_DONG = ['q', 'muc', 'ben', 'cot', 'chieu']
export const TAB_DONG = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  { v: 'can-xem', ten: 'Cần xem', loc: 'muc=chua_ma,can_xem' },
]
