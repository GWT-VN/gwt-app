// Cắt trang trong bộ nhớ (sắp: `soSanh` ở gói bang/) cho danh sách khu Sales gộp nhiều nguồn (đơn, giá, CTKM) — khuôn F phân trang 50 dòng.
export const MOI_TRANG = 50

/** Trang `trang` (từ 1) của `ds` đã sắp. */
export function catTrang<T>(ds: T[], trang = 1) {
  const soTrang = Math.max(1, Math.ceil(ds.length / MOI_TRANG))
  const t = Math.min(Math.max(1, trang), soTrang)
  return { rows: ds.slice((t - 1) * MOI_TRANG, t * MOI_TRANG), tong: ds.length, soTrang }
}
