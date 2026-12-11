import type { SalesCD } from './chan-dung'

/**
 * Tab Đơn hàng của trang khách — kiểu dữ liệu + gom đơn (thuần, không gọi DB; đọc DB ở `app/khach/[id]/don-hang-doc.ts`).
 * Khoá nối: khách CS `customer_code` = mã khách Sales. Dòng đơn lấy từ `customer_purchases` (mirror Sheet, có mã khách, KHÔNG có
 * tiền) + `sales_orders` (đơn tạo trên app, có mã khách); tiền + tình trạng lấy theo `order_code` ở `sales_order_lines` (Sheet).
 */
export type DonKhach = {
  ma: string
  ngay: string | null
  /** `source_tab`: DON_POE · DON_POU · DON_OTHERS · DON_TANG. */
  nguon: string | null
  /** Đơn tặng (DON_TANG) — không có tiền, không tính vào "Số đơn" (như `customers.total_orders`). */
  qua: boolean
  /** Sản phẩm chính = dòng đầu không phải quà (đơn toàn quà → dòng đầu). */
  sp: string | null
  soDong: number
  /** Tổng sau VAT; null = không có số tiền (đơn tặng / chưa lên Sheet mà header trống). */
  tong: number | null
  trangThai: string | null
}

/** Trạng thái nguồn đơn: `chua-ma` khách chưa nối mã Sales · `khong-quyen` người xem không có vai Sales · `loi` đọc hỏng. */
export type DsDonKhach = { kieu: 'chua-ma' } | { kieu: 'khong-quyen' } | { kieu: 'loi' } | { kieu: 'co'; ds: DonKhach[] }

export type DongMua = { order_code: string; order_date: string | null; source_tab: string | null; is_gift: boolean; product_name: string | null }
export type DongTien = { order_code: string; amount_vat: number | string | null; fulfillment_status: string | null }
export type DauDonApp = { order_code: string; order_date: string | null; source_tab: string | null; status: string | null; total_vat: number | null }

/**
 * Gom dòng → mỗi đơn một bản ghi, mới → cũ (ngày trống cuối, cùng ngày thì mã lớn trước).
 * - `mua` (customer_purchases) là nền; đơn app chưa lên Sheet (`app` không có trong `mua`) thêm từ header + `dongApp`.
 * - Tiền / tình trạng: Sheet (`tien`) là nguồn chuẩn khi có (như `danhSachDon` khu Sales); không có → header đơn app.
 */
export function gomDon(mua: DongMua[], tien: DongTien[], app: DauDonApp[] = [], dongApp: DongMua[] = []): DonKhach[] {
  const dong = new Map<string, { dau: DongMua | DauDonApp; ds: DongMua[] }>()
  for (const r of mua) {
    const g = dong.get(r.order_code)
    if (g) g.ds.push(r)
    else dong.set(r.order_code, { dau: r, ds: [r] })
  }
  for (const h of app) if (!dong.has(h.order_code)) dong.set(h.order_code, { dau: h, ds: dongApp.filter((d) => d.order_code === h.order_code) })

  const sheet = new Map<string, { tong: number; tt: string | null }>()
  for (const t of tien) {
    const s = sheet.get(t.order_code) ?? { tong: 0, tt: null }
    s.tong += Number(t.amount_vat) || 0
    s.tt ??= t.fulfillment_status || null
    sheet.set(t.order_code, s)
  }
  const theoApp = new Map(app.map((h) => [h.order_code, h]))

  return [...dong.entries()]
    .map(([ma, { dau, ds }]): DonKhach => {
      const qua = dau.source_tab === 'DON_TANG' || (ds.length > 0 && ds.every((d) => d.is_gift))
      const s = sheet.get(ma)
      const h = theoApp.get(ma)
      return {
        ma,
        ngay: dau.order_date ?? h?.order_date ?? null,
        nguon: dau.source_tab ?? h?.source_tab ?? null,
        qua,
        sp: (ds.find((d) => !d.is_gift) ?? ds[0])?.product_name ?? null,
        soDong: ds.length,
        tong: qua ? null : s ? s.tong : (h?.total_vat ?? null),
        trangThai: s?.tt ?? h?.status ?? null,
      }
    })
    .sort((a, b) => (b.ngay ?? '').localeCompare(a.ngay ?? '') || b.ma.localeCompare(a.ma))
}

/** Tóm tắt đầu thẻ — cùng nghĩa ô "Mua hàng" ở Insight (`customers`): Số đơn KHÔNG tính đơn tặng; đầu / cuối tính mọi đơn. */
export function tomTatDon(ds: DonKhach[]): SalesCD {
  const ngay = ds.map((d) => d.ngay).filter((x): x is string => !!x).sort()
  return {
    soDon: ds.filter((d) => !d.qua).length,
    soDonQua: ds.filter((d) => d.qua).length,
    donDau: ngay[0] ?? null,
    donCuoi: ngay.at(-1) ?? null,
  }
}
