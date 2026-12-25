import 'server-only'
import { thongBaoLoiDb } from '@/lib/loi/kiemDauVao'
import { mdClient } from '@/lib/nen-tang/db'

/**
 * Đơn, khách, giá, khuyến mãi ở Masterdata: mọi lần ghi đi qua hàm `sales.*` — cả đơn / cả chương trình trong một giao dịch.
 * Lỗi hàm tự báo (P0001) là câu tiếng Việt cho người dùng.
 */
export async function goiSales<T = unknown>(ham: string, p: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await mdClient().schema('sales').rpc(ham, p)
  if (error) throw new Error(thongBaoLoiDb(error, `sales.${ham}`))
  return data as T
}

/** Tới ngày v2 chạy thật (`CSKH_MA_TICKET=TK`), đơn và khách tạo ở đây là dữ liệu THỬ: mã riêng, không sửa được đơn của app cũ. */
const thu = () => process.env.CSKH_MA_TICKET !== 'TK'
export const dauMaDon = () => (thu() ? 'THU-' : '')
export const dauMaKhach = () => (thu() ? 'KAT' : 'KA')
