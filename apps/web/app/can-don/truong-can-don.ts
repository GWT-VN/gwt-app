// Tab của màn "Data cần dọn" /can-don (khuôn bảng 08/12 — docs/rework/2026-12-08-khuon-bang-panel.md). File THƯỜNG.

/** Tham số URL thuộc "bộ lọc" của tab: tìm + hàng cần dọn đang xem (`hang`). */
export const KHOA_LOC_CAN_DON = ['q', 'hang']

/** Tab cố định = hai danh sách cũ (ticket thiếu máy/khách · bộ combo thiếu con) — hai loại bản ghi, không "Tất cả". */
export const TAB_CAN_DON = [
  { v: 'ticket', ten: 'Ticket thiếu máy / khách', loc: '' },
  { v: 'bo', ten: 'Bộ chưa đủ 3 thiết bị', loc: 'hang=bo' },
]
