// Tab + trường lọc của màn "Data cần dọn" /can-don (khuôn bảng 08/12 — docs/rework/2026-12-08-khuon-bang-panel.md). File
// THƯỜNG: page (server) lọc/sắp trong bộ nhớ (≤ 300 ticket · vài chục bộ) bằng cùng định nghĩa, bảng (client) dựng Lọc + ⇅.
import type { KieuTruong } from '@/bang/locTruong'

/** Lọc ▸ trường tab Ticket: `thieu` = thiếu khách / thiếu máy (ticket thiếu cả hai khớp cả hai), `created_at` = ngày tạo. */
export const TRUONG_TICKET_THIEU: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'thieu', ten: 'Thiếu', kieu: 'chon' },
  { id: 'created_at', ten: 'Ngày tạo', kieu: 'ngay' },
]
/** Lọc ▸ trường tab Bộ: `combo` = mã combo, `so_con` = số thiết bị đã có (0–2/3). */
export const TRUONG_BO_THIEU: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'combo', ten: 'Combo', kieu: 'chon' },
  { id: 'so_con', ten: 'Đã có', kieu: 'chon' },
]

/** Tham số URL thuộc "bộ lọc" của tab: tìm + hàng cần dọn đang xem (`hang`) + lọc hai tab + sắp. */
export const KHOA_LOC_CAN_DON = ['q', 'hang', ...[...TRUONG_TICKET_THIEU, ...TRUONG_BO_THIEU].map((x) => x.id), 'cot', 'chieu']

/** Tab cố định = hai danh sách cũ (ticket thiếu máy/khách · bộ combo thiếu con) — hai loại bản ghi, không "Tất cả". */
export const TAB_CAN_DON = [
  { v: 'ticket', ten: 'Ticket thiếu máy / khách', loc: '' },
  { v: 'bo', ten: 'Bộ chưa đủ 3 thiết bị', loc: 'hang=bo' },
]
