'use server'

// Đọc HỒ SƠ KHÁCH từ client (Xem nhanh /ticket: các tab của ticket lấy nội dung từ hồ sơ khách — CEO 07/12). Cùng đường đọc
// với trang khách (lib/khach/ho-so.ts). Thiếu quyền / không có khách / lỗi → null: tab ticket hiện bản riêng của ticket.
import type { HoSoNguon } from '@/components/khach/ho-so-nguon'
import { docHoSo } from '@/lib/khach/ho-so'
import { hoSoDayDu, type HoSoDayDu } from './[id]/ho-so-day-du'
import { requireStaff } from '@/lib/nen-tang/phien'

export async function docHoSoKhach(id: string): Promise<HoSoNguon | null> {
  if (typeof id !== 'string' || !id || id.length > 64) return null
  try {
    return await docHoSo(id)
  } catch {
    return null
  }
}

/** Hồ sơ ĐỦ (như trang khách: + đơn hàng, insight, dòng lỗi, quyền) cho panel Xem nhanh khách — CEO 08/12. */
export async function docHoSoDayDu(id: string): Promise<HoSoDayDu | null> {
  if (typeof id !== 'string' || !id || id.length > 64) return null
  try {
    await requireStaff()
    return await hoSoDayDu(id)
  } catch {
    return null
  }
}
