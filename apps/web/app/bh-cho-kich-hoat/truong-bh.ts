// Tab + trường lọc của BH chờ kích hoạt (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File THƯỜNG
// (server + client): page lọc/sắp trong bộ nhớ (≤ 500 dòng) bằng cùng định nghĩa, bảng (client) dựng nút Lọc + ⇅.
import type { KieuTruong } from '@/bang/locTruong'

/**
 * Lọc ▸ trường — CÙNG id ở hai tab (bảng chờ kích hoạt · bảng chờ serial) để đổi tab không đẻ tham số lạ:
 * `may` = mã máy ngắn (tab chờ) / mã máy (tab chờ serial), `ngay` = ngày lắp hoặc ngày đặt hàng.
 */
export const TRUONG_BH: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'may', ten: 'Máy', kieu: 'chon' },
  { id: 'ngay', ten: 'Ngày lắp / đặt', kieu: 'ngay' },
]
export const TRUONG_BH_SERIAL: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'may', ten: 'Máy', kieu: 'chon' },
  { id: 'ngay', ten: 'Ngày lắp', kieu: 'ngay' },
]

/** Tham số URL thuộc "bộ lọc" của tab: tìm + nguồn (view v_bh_cho_kich_hoat; `cho_serial` = máy kích hoạt bằng mã tạm) + lọc + sắp. */
export const KHOA_LOC_BH = ['q', 'nguon', ...TRUONG_BH.map((x) => x.id), 'cot', 'chieu']

/** Tab cố định = hàng nút nguồn cũ (cùng tham số `nguon`, link cũ giữ nguyên nghĩa). */
export const TAB_BH = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  { v: 'da-lap', ten: 'Đã lắp — bấm là xong', loc: 'nguon=da_lap_chua_kich_hoat' },
  { v: 'don-ban', ten: 'Đơn bán — cần điền serial', loc: 'nguon=don_sales_chua_gan_may' },
  // 18/11: đã kích hoạt BH khi chưa có serial (mã tạm TAM…) — còn phải bổ sung serial thật.
  { v: 'cho-serial', ten: 'Đã kích hoạt — chờ bổ sung serial', loc: 'nguon=cho_serial' },
]
