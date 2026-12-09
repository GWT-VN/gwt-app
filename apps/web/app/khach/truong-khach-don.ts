// Tab + trường lọc của "Khách cần dọn dữ liệu" (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File
// THƯỜNG: page (server) lọc ở DB bằng cùng định nghĩa (./loc-khach-don.ts), BangKhachDon (client) dựng nút Lọc + tab.
import type { KieuTruong } from '@/bang/locTruong'

/** Giá trị của trường `thieu` — hai lý do một khách nằm trong danh sách. */
export const THIEU_KHACH_DON = [
  { giaTri: 'sdt', nhan: 'SĐT (thiếu / sai)' },
  { giaTri: 'dia_chi', nhan: 'Địa chỉ' },
]

/** Lọc ▸ trường: `thieu` (SĐT / địa chỉ), `tinh` = tỉnh/TP (cột `province`, danh mục TINH_VN như ô sửa tỉnh). */
export const TRUONG_KHACH_DON: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'thieu', ten: 'Thiếu', kieu: 'chon' },
  { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'chon' },
]

/** Tham số URL thuộc "bộ lọc" của tab: tìm + lọc + sắp. */
export const KHOA_LOC_KHACH_DON = ['q', ...TRUONG_KHACH_DON.map((x) => x.id), 'cot', 'chieu']

export const TAB_KHACH_DON = [{ v: 'tat-ca', ten: 'Tất cả', loc: '' }]
