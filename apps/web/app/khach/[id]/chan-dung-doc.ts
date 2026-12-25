import 'server-only'
import type { ChanDungThem, LoiCD, SalesCD } from '@/components/khach/chan-dung'
import { dataClient } from '@/lib/nen-tang/db'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { boLoiDuUpf10 } from '@/lib/loi/loiUpf10'

/**
 * Dữ liệu THÊM cho tab Insight (nghiên cứu chân dung khách mục 5: hai nguồn có sẵn chưa nối) — chỉ đọc:
 * - Lõi lọc: `v_core_forecast` theo `customer_id` (cùng view + cùng quyền `cs.may.thay_loi` với màn /loi). Tab Máy dùng lại.
 * - Mua hàng: bảng khách Sales `customers` theo `customer_code` — chỉ số đếm / ngày, không đọc dòng đơn.
 * Mỗi nguồn hỏng / thiếu quyền → `null` (ô hiện câu trống), không hỏng cả hồ sơ.
 */
export async function chanDungThem(customerId: string, maSales: string | null, taoLuc: string | null): Promise<ChanDungThem> {
  const db = dataClient()
  const [loi, sales] = await Promise.all([
    doQuyen('cs.may.thay_loi')
      .then(() => boLoiDuUpf10(db))
      .then((bo) =>
        bo.reduce(
          (q, g) => q.or(g),
          db
            .from('v_core_forecast')
            .select('serial, product_name, internal_code, filter_code, filter_name, han_som, han_muon, tinh_trang, lan_thay_gan_nhat, chu_ky_raw')
            .eq('customer_id', customerId),
        ),
      )
      .then(({ data, error }) => (error ? null : ((data ?? []) as LoiCD[])))
      .catch(() => null),
    maSales
      ? Promise.resolve(
          db
            .from('customers')
            .select('total_orders, total_gift_orders, first_order_date, last_order_date')
            .eq('customer_code', maSales)
            .maybeSingle(),
        )
          .then(({ data, error }): SalesCD | null => {
            const c = data as { total_orders: number | null; total_gift_orders: number | null; first_order_date: string | null; last_order_date: string | null } | null
            return error || !c ? null : { soDon: c.total_orders, soDonQua: c.total_gift_orders, donDau: c.first_order_date, donCuoi: c.last_order_date }
          })
          .catch(() => null)
      : null,
  ])
  return { loi, sales, taoLuc }
}
