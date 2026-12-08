'use server'

// Đọc HỒ SƠ KHÁCH từ client (Xem nhanh /ticket: các tab của ticket lấy nội dung từ hồ sơ khách — CEO 07/12). Cùng đường đọc
// với trang khách (lib/khach/ho-so.ts). Thiếu quyền / không có khách / lỗi → null: tab ticket hiện bản riêng của ticket.
import type { HoSoNguon } from '@/components/khach/ho-so-nguon'
import { docHoSo } from '@/lib/khach/ho-so'

export async function docHoSoKhach(id: string): Promise<HoSoNguon | null> {
  if (typeof id !== 'string' || !id || id.length > 64) return null
  try {
    return await docHoSo(id)
  } catch {
    return null
  }
}
