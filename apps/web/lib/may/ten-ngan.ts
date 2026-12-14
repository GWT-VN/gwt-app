// Chữ NGẮN hiển thị trong ô bảng cho máy / loại lỗi (CEO 26/11 + 30/11) — dùng chung mọi bảng có cột máy hoặc loại lỗi.
// Tên đủ luôn để ở title / tooltip; danh mục, danh sách lọc, trang chi tiết, xuất Excel giữ tên đủ.

/**
 * Mã máy ngắn (CEO 26/11 "chỉ cần mã máy ngắn gọn" · 30/11 "CTS20 là đủ hiểu") — CTS20, GN610… DB không có cột này (đo
 * prod 26/11: internal_code = GPUN-4000XEN-G, serial_registry.model = mã kho) — mã thương mại nằm ngay sau "GE " trong tên.
 * ponytail: suy từ tên; catalog có cột mã ngắn thì đọc cột đó.
 */
export const maMayNgan = (t: { product_name: string | null; internal_code: string | null }) =>
  t.product_name?.match(/\bGE\s+([A-Z0-9][\w-]*)/)?.[1] ?? t.internal_code ?? t.product_name ?? ''

/**
 * Tiền tố "<mã máy | nhóm máy>: " đầu tên loại lỗi. Đo `loi_danh_muc` 30/11: tiền tố thật chỉ có CTS10, CTS20, CTD50,
 * GTUN-8600HP-G, POE, "Máy để bàn" (+ "Chất lượng nước" — KHÔNG phải máy).
 * - Mã mẫu máy = ≥ 2 chữ HOA, gạch tuỳ chọn, ≥ 2 số, đuôi chữ/số/gạch (CTS20, USH10, GTUN-8600HP-G) → mã lỗi "E4",
 *   chỉ tiêu "TDS", linh kiện "Bộ nguồn" không khớp.
 * - Nhóm máy đã biết: POE, Máy để bàn.
 * ponytail: nhóm viết tay; danh mục thêm nhóm mới → thêm ở đây (hoặc so với `loi_danh_muc.ma_may` khi dòng ticket mang cột đó).
 */
const TIEN_TO_MAY = /^(?:[A-Z]{2,}-?\d{2,}[A-Z0-9-]*|POE|Máy để bàn):\s+/u

/**
 * Tên loại lỗi trong ô bảng / thẻ khi cột Máy đã hiện mẫu máy (CEO 30/11 "Bỏ tiền tố CTS20: luôn"): bỏ tiền tố máy, viết
 * hoa chữ đầu — "CTS20: rò nước dưới đáy máy" → "Rò nước dưới đáy máy". Không có tiền tố → giữ nguyên.
 */
export function tenLoiNgan(ten: string): string {
  const bo = ten.replace(TIEN_TO_MAY, '')
  return bo === ten ? ten : bo.charAt(0).toLocaleUpperCase('vi') + bo.slice(1)
}

/**
 * Mã lõi ngắn (CEO 08/12 thẻ lõi: "chỉ cần mã lõi PCF… là đủ"): chữ ngay sau "GE" trong tên lõi — "Bộ lọc GE PCF cho máy
 * CTS20" → "PCF", "Lõi lọc … GE GTEC-15A01" → "GTEC-15A01" (cùng quy tắc `maMayNgan`); không khớp → mã lõi.
 */
export const maLoiNgan = (l: { filter_name: string | null; filter_code: string }) =>
  l.filter_name?.match(/\bGE\s+([A-Z0-9][\w-]*)/)?.[1] ?? l.filter_code

/**
 * Cột "Máy" của Kho serial (CEO 14/12 "Serial lại ko có mã máy"): máy → mã máy ngắn (CTS20); lõi / linh kiện → máy đi kèm
 * (catalog "Máy liên quan": GN610, GTEF-15A01-G; thiếu thì đọc "… cho máy X" trong tên). Không ra máy đi kèm → mã ngắn.
 */
export const mayCuaSerial = (s: {
  ten_noi_bo: string | null; internal_code: string | null; danh_muc: string | null; may_lien_quan: string | null
}) =>
  (s.danh_muc !== 'Machines' && (s.may_lien_quan?.trim() || s.ten_noi_bo?.match(/cho máy\s+(\S+)/)?.[1])) ||
  maMayNgan({ product_name: s.ten_noi_bo, internal_code: s.internal_code })
