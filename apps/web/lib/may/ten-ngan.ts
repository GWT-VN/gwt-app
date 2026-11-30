// Chữ NGẮN hiển thị trong ô bảng cho máy / loại lỗi (CEO 26/11 + 30/11) — dùng chung mọi bảng có cột máy hoặc loại lỗi.
// Tên đủ luôn để ở title / tooltip; danh mục, danh sách lọc, trang chi tiết, xuất Excel giữ tên đủ.

/**
 * Mã máy ngắn (CEO 26/11 "chỉ cần mã máy ngắn gọn" · 30/11 "CTS20 là đủ hiểu") — CTS20, GN610… DB không có cột này (đo
 * prod 26/11: internal_code = GPUN-4000XEN-G, serial_registry.model = mã kho) — mã thương mại nằm ngay sau "GE " trong tên.
 * ponytail: suy từ tên; catalog có cột mã ngắn thì đọc cột đó.
 */
export const maMayNgan = (t: { product_name: string | null; internal_code: string | null }) =>
  t.product_name?.match(/\bGE\s+([A-Z0-9][\w-]*)/)?.[1] ?? t.internal_code ?? t.product_name ?? '—'

/**
 * Tiền tố "<mã máy | nhóm máy>: " đầu tên loại lỗi (danh mục: "CTS20: rò nước…", "Máy để bàn: bốc khói", "POE: …").
 * Mã máy = chữ HOA/số/gạch (CTS20, CTD50, GTUN-8600HP-G, POE); nhóm máy = bắt đầu "Máy " / "Thiết bị " / "Bộ " (≤ 24 ký tự).
 * Không khớp tiền tố kiểu "Chất lượng nước: …" (dấu hai chấm trong câu, không phải máy).
 */
const TIEN_TO_MAY = /^(?:[A-Z0-9][A-Z0-9-]*[A-Z0-9]|(?:Máy|Thiết bị|Bộ)\s[^:]{1,24}):\s+/u

/**
 * Tên loại lỗi trong ô bảng / thẻ khi cột Máy đã hiện mẫu máy (CEO 30/11 "Bỏ tiền tố CTS20: luôn"): bỏ tiền tố máy, viết
 * hoa chữ đầu — "CTS20: rò nước dưới đáy máy" → "Rò nước dưới đáy máy". Không có tiền tố → giữ nguyên.
 */
export function tenLoiNgan(ten: string): string {
  const bo = ten.replace(TIEN_TO_MAY, '')
  return bo === ten ? ten : bo.charAt(0).toLocaleUpperCase('vi') + bo.slice(1)
}
