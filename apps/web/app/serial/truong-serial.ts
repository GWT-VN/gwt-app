// Trường lọc + tab của Kho serial (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File THƯỜNG:
// page (server) + actions lọc ở DB, BangSerial (client) dựng nút Lọc + tab.
import type { KieuTruong } from '@/bang/locTruong'

/** `tt` = trạng thái (serial_registry.trang_thai) — cùng tham số URL với hàng chip "Tất cả | trạng thái…" cũ. */
export const TRUONG_SERIAL: { id: string; ten: string; kieu: KieuTruong; cot: string }[] = [
  { id: 'tt', ten: 'Trạng thái', kieu: 'chon', cot: 'trang_thai' },
  // Cùng tham số `sp` với bảng "Đã lắp" (TRUONG_MAY).
  { id: 'sp', ten: 'Máy', kieu: 'chon', cot: 'internal_code' },
]

/** ⇅ — id cột bảng (BangSerial) → cột serial_registry (whitelist của searchSerialsTrang). */
export const SAP_SERIAL: Record<string, string> = { serial: 'serial', internal_code: 'internal_code' }

/** Tham số URL thuộc "bộ lọc" của tab: tìm + lọc + sắp. */
// + bh · lap = lọc của tab "Đã lắp" (bảng Máy đã lắp dời sang, 17/12) → rời tab đó thì bỏ luôn.
export const KHOA_LOC_SERIAL = ['q', ...TRUONG_SERIAL.map((x) => x.id), 'bh', 'lap', 'cot', 'chieu']

/**
 * Tab cố định (CEO 14/12 "khá nhiều tab"): Tất cả · Tồn kho · Đã lắp · Khác. Đo prod 14/12: 2.593 serial chỉ nằm ở 3 trạng
 * thái — 8/10 tab theo trạng thái cũ trống. Trạng thái lẻ (trưng bày, quay phim…) gom vào "Khác"; chọn riêng qua Lọc.
 */
const CHINH = ['ton_kho', 'da_lap']
export const tabSerial = (ds: { code: string; nhan: string }[]) => [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  ...CHINH.map((c) => ({ v: c, ten: ds.find((t) => t.code === c)?.nhan ?? c, loc: new URLSearchParams({ tt: c }).toString() })),
  { v: 'khac', ten: 'Khác', loc: new URLSearchParams({ tt: `khong-la~${CHINH.join(',')}` }).toString() },
]
