// Trường lọc + tab của danh sách "Gộp khách trùng" (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File
// THƯỜNG: page (server) lọc + sắp trong bộ nhớ (vài chục cặp, tải trọn), BangGopKhach (client) dựng nút Lọc + ⇅ + tab.
import type { KieuTruong } from '@/bang/locTruong'

/** Độ chắc của cặp (lib/nghiTrung): `cao` = trùng tên y hệt, `vua` = tên này là phần đầu tên kia. */
export const DO_CHAC_GOP = [
  { giaTri: 'cao', nhan: 'Trùng tên' },
  { giaTri: 'vua', nhan: 'Nghi ngờ' },
]

/** `do_chac` — cùng id với cột Mức (chip lọc hiện ở nhãn cột). */
export const TRUONG_GOP: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'do_chac', ten: 'Mức', kieu: 'chon' },
]

/** Tham số URL thuộc "bộ lọc" của tab. `giu`/`gop`/`chon` là của trang so sánh, không thuộc tab. */
export const KHOA_LOC_GOP = ['q', ...TRUONG_GOP.map((x) => x.id), 'cot', 'chieu']

export const TAB_GOP = [{ v: 'tat-ca', ten: 'Tất cả', loc: '' }]

/** Đường tới trang so sánh của một cặp. */
export const hrefGop = (giu: string, gop: string) =>
  `/khach/gop?giu=${encodeURIComponent(giu)}&gop=${encodeURIComponent(gop)}`
