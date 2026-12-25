import 'server-only'
import { gomDon, type DauDonApp, type DongMua, type DongTien, type DsDonKhach } from '@/components/khach/don-hang'
import { chiTietDon, type DonChiTiet } from '@/app/sales/actions'
import { bangCskh, cotCskh } from '@/lib/cskh/bang'
import { dataClient } from '@/lib/nen-tang/db'
import { coTheVaoSales } from '@/lib/nen-tang/gac-cong'

/**
 * Tab Đơn hàng — chỉ đọc, cùng cổng khu Sales (`coTheVaoSales`: admin / sales / sales_manager).
 * Khoá nối = mã khách Sales (`customer_code`): `customer_purchases` + `sales_orders` theo mã khách; tiền theo `order_code`
 * ở `sales_order_lines` (dòng Sheet KHÔNG có mã khách nên không lọc thẳng theo khách được).
 */
export async function donHangCuaKhach(maSales: string | null): Promise<DsDonKhach> {
  if (!maSales) return { kieu: 'chua-ma' }
  if (!(await coTheVaoSales().catch(() => false))) return { kieu: 'khong-quyen' }
  try {
    const db = dataClient()
    const [mua, app] = await Promise.all([
      db.from('customer_purchases').select('order_code, order_date, source_tab, is_gift, product_name').eq('customer_code', maSales).order('id'),
      db.from('sales_orders').select('order_id, order_code, order_date, source_tab, status, total_vat').eq('customer_code', maSales),
    ])
    if (mua.error || app.error) return { kieu: 'loi' }
    const dongMua = (mua.data ?? []) as DongMua[]
    const dau = (app.data ?? []) as (DauDonApp & { order_id: string })[]
    const co = new Set(dongMua.map((r) => r.order_code))
    const chiApp = dau.filter((h) => !co.has(h.order_code))
    const ma = [...new Set([...co, ...dau.map((h) => h.order_code)])]
    const [tien, items] = await Promise.all([
      ma.length ? db.from('sales_order_lines').select('order_code, amount_vat, fulfillment_status').in('order_code', ma) : { data: [], error: null },
      chiApp.length
        ? db.from('sales_order_items').select('order_id, product_name, is_gift').in('order_id', chiApp.map((h) => h.order_id)).order('line_no')
        : { data: [], error: null },
    ])
    if (tien.error || items.error) return { kieu: 'loi' }
    const maTheoId = new Map(chiApp.map((h) => [h.order_id, h]))
    const dongApp = ((items.data ?? []) as { order_id: string; product_name: string | null; is_gift: boolean | null }[]).map((it) => {
      const h = maTheoId.get(it.order_id)!
      return { order_code: h.order_code, order_date: h.order_date, source_tab: h.source_tab, is_gift: !!it.is_gift, product_name: it.product_name }
    })
    return { kieu: 'co', ds: gomDon(dongMua, (tien.data ?? []) as DongTien[], dau, dongApp) }
  } catch {
    return { kieu: 'loi' }
  }
}

/**
 * Chi tiết đơn đang mở (`?don=`) — chỉ khi mã thuộc danh sách đơn của chính khách này (không mở đơn khách khác qua URL).
 * Dùng lại `chiTietDon` của khu Sales (đơn app → dòng Sheet → đơn tặng). Người tạo: email → tên nhân sự.
 */
export async function chiTietDonCuaKhach(ma: string | undefined, ds: DsDonKhach): Promise<DonChiTiet | null> {
  if (!ma || ds.kieu !== 'co' || !ds.ds.some((d) => d.ma === ma)) return null
  const don = await chiTietDon(ma).catch(() => null)
  if (!don?.created_by) return don
  const { data } = await bangCskh('staff').select(cotCskh('staff', 'ten')).eq('email', don.created_by).maybeSingle()
  const ten = (data as unknown as { ten?: string | null } | null)?.ten
  return ten ? { ...don, created_by: ten } : don
}
