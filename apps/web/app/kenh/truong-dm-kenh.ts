// Trường lọc + tab của danh mục Kênh / đối tác (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File
// THƯỜNG: page (server) lọc + sắp trong bộ nhớ (vài chục kênh, tải trọn), DanhMucKenh (client) dựng nút Lọc + ⇅ + tab.
import type { KieuTruong } from '@/bang/locTruong'

/** `l1` = nhóm kênh (channel_l1) — cùng id với cột "Nhóm kênh" (chip lọc hiện ở nhãn cột). Giá trị lấy từ DB. */
export const TRUONG_DM_KENH: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'l1', ten: 'Nhóm kênh', kieu: 'chon' },
]

/** Tham số URL thuộc "bộ lọc" của tab: tìm + lọc + sắp. */
export const KHOA_LOC_DM_KENH = ['q', ...TRUONG_DM_KENH.map((x) => x.id), 'cot', 'chieu']

export const TAB_DM_KENH = [{ v: 'tat-ca', ten: 'Tất cả', loc: '' }]
