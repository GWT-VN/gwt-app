'use server'

import { coTheVaoSales } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { hoSoSales, type HoSoKhachSales } from './ho-so-sales'

/** Hồ sơ khách Sales cho panel Xem nhanh của danh sách (không có / thiếu quyền → null). */
export async function docHoSoSales(code: string): Promise<HoSoKhachSales | null> {
  if (typeof code !== 'string' || !code || code.length > 64) return null
  try {
    await requireNhanSu()
    if (!(await coTheVaoSales())) return null
    return await hoSoSales(code)
  } catch {
    return null
  }
}
