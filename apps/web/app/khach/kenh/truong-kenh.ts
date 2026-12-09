// Tab + trường lọc của "Soát kênh khách" (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File THƯỜNG:
// page (server) lọc/sắp ở DB (./loc-kenh.ts), BangSoatKenh (client) dựng nút Lọc + ⇅.
import type { KieuTruong } from '@/bang/locTruong'

/** Lọc ▸ trường: `kenh` = kênh đang gắn (channel_id, giá trị = id dim_channel), `tinh` = tỉnh/TP (province, danh mục TINH_VN). */
export const TRUONG_KENH: { id: string; ten: string; kieu: KieuTruong; cot: string }[] = [
  { id: 'kenh', ten: 'Kênh', kieu: 'chon', cot: 'channel_id' },
  { id: 'tinh', ten: 'Tỉnh', kieu: 'chon', cot: 'province' },
]

/** Cột sắp được (id cột bảng → cột cs_customers). */
export const SAP_KENH: Record<string, string> = { ten: 'full_name', ma_kh: 'ma_kh', tinh: 'province' }

/** Tham số URL thuộc "bộ lọc" của tab: tìm + nhóm kênh + lọc + sắp. */
export const KHOA_LOC_KENH = ['q', 'nhom', ...TRUONG_KENH.map((x) => x.id), 'cot', 'chieu']

/**
 * Tab cố định = ba nhóm CEO chốt 31/08 ("113 máy điền, 74 người điền và 240 trống thành 3 tab"). KHÔNG có "Tất cả":
 * ba nhóm là ba mức tin cậy phải soát riêng, và URL không `nhom` = "Máy điền" (mặc định cũ của trang).
 */
export const TAB_KENH = [
  { v: 'may', ten: 'Máy điền', loc: '' },
  { v: 'nguoi', ten: 'Người điền', loc: 'nhom=nguoi' },
  { v: 'trong', ten: 'Còn trống', loc: 'nhom=trong' },
]
