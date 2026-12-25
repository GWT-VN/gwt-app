/** Thuế ở Masterdata ghi theo PHẦN TRĂM (`product_price.vat_pct` = 8, `catalog_item."Mức VAT"` = '8%'); app tính bằng PHÂN SỐ 0,08. */
export const vatPhanSo = (v: unknown): number | null => (v == null || v === '' ? null : Number(v) / 100)

/** "Mức VAT" của danh mục → cặp ô thuế của app. Trống → null (form tự lấy 8%). */
export function vatMd(muc: string | null | undefined): { vat_pct: number | null; vat_loai: 'VAT' | 'KCT' | 'KAD' | null } {
  const m = (muc ?? '').trim()
  if (m === 'KCT') return { vat_pct: 0, vat_loai: 'KCT' }
  if (m === 'Không áp dụng') return { vat_pct: 0, vat_loai: 'KAD' }
  const pt = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(m)
  return pt ? { vat_pct: vatPhanSo(pt[1].replace(',', '.')), vat_loai: 'VAT' } : { vat_pct: null, vat_loai: null }
}
