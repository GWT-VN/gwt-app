import 'server-only'
import { dataClient } from '@/lib/nen-tang/db'

/**
 * Mã Sales nào ĐÃ NHẬN MÁY (đơn có máy đã giao) — view `v_khach_da_nhan_may`, cùng luật với lượt tự chuyển khách sang CSKH.
 * Có mã ở đây mà chưa có máy nào trong hệ thống → nhãn "Chờ kích hoạt" (CEO 23/12). Lỗi đọc không được làm hỏng màn khách.
 */
export async function maDaNhanMay(ma: (string | null | undefined)[]): Promise<Set<string>> {
  const ds = [...new Set(ma.filter((x): x is string => !!x))]
  if (!ds.length) return new Set()
  const { data, error } = await dataClient().from('v_khach_da_nhan_may').select('customer_code').in('customer_code', ds)
  if (error) console.error('v_khach_da_nhan_may:', error.message)
  return new Set(((data ?? []) as { customer_code: string }[]).map((r) => r.customer_code))
}
